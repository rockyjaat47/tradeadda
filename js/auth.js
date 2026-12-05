// Auth, profile, remote settings and per-user data sync (Supabase)
TA.auth = (function () {
  const cfg = TA.CONFIG || {};
  const configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
  const sb = configured
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
    : null;

  const state = { session: null, profile: null, announcements: [] };
  let pushTimer = null;

  const baseUrl = () => location.origin + location.pathname;

  async function loadProfile() {
    if (!state.session) { state.profile = null; return null; }
    const { data, error } = await sb.from('profiles').select('*').eq('id', state.session.user.id).single();
    if (error) { console.error(error); state.profile = null; return null; }
    state.profile = data;
    return data;
  }

  // ---- Remote site settings (plans, promos, brokers ...) editable in admin ----
  const SETTING_KEYS = { plans: 'PLANS', promos: 'PROMOS', brokers: 'BROKERS', ditto_brokers: 'DITTO_BROKERS', static_ip_plans: 'STATIC_IP_PLANS', ditto_plan: 'DITTO_PLAN', broker_model: 'BROKER_MODEL', payment: 'PAYMENT' };
  TA.SETTING_KEYS = SETTING_KEYS;
  TA.DEFAULTS = JSON.parse(JSON.stringify(Object.fromEntries(Object.values(SETTING_KEYS).map(k => [k, TA[k]]))));

  async function loadSettings() {
    if (!sb) return;
    const [{ data: rows }, { data: anns }] = await Promise.all([
      sb.from('app_settings').select('key,value'),
      sb.from('announcements').select('*').eq('active', true).order('created_at', { ascending: false })
    ]);
    (rows || []).forEach(r => { if (SETTING_KEYS[r.key]) TA[SETTING_KEYS[r.key]] = r.value; });
    state.announcements = anns || [];
  }

  // ---- Per-user data: localStorage cache  <->  user_state.data ----
  async function pullUserData() {
    if (!state.session) return;
    const { data } = await sb.from('user_state').select('data').eq('user_id', state.session.user.id).maybeSingle();
    TA.store.setNamespace(state.session.user.id);
    const remote = data?.data || {};
    if (Object.keys(remote).length) TA.store.importAll(remote);
    else pushNow(); // first login: upload whatever defaults exist
  }

  async function pushNow() {
    if (!state.session || state.profile?.status === 'blocked') return;
    const payload = { user_id: state.session.user.id, data: TA.store.exportAll(), updated_at: new Date().toISOString() };
    const { error } = await sb.from('user_state').upsert(payload);
    if (error) console.warn('Sync failed', error.message);
  }
  const schedulePush = () => { clearTimeout(pushTimer); pushTimer = setTimeout(pushNow, 800); };

  async function init() {
    if (!sb) return;
    const params = new URLSearchParams(location.search);
    const { data } = await sb.auth.getSession();
    state.session = data.session;
    await loadSettings();
    if (state.session) {
      await loadProfile();
      if (state.profile?.status === 'blocked') { await signOut(); TA.ui.toast('Your account is blocked. Contact support.', 'error'); return; }
      await pullUserData();
    }
    // Clean ?code=… from the address bar after Supabase has used it
    if (params.has('code') || params.has('recovery') || params.has('error_description')) {
      if (params.get('error_description')) setTimeout(() => TA.ui.toast(params.get('error_description'), 'error'), 300);
      const goReset = params.has('recovery') && state.session;
      history.replaceState(null, '', location.pathname + (goReset ? '#/reset-password' : location.hash || ''));
    }
    sb.auth.onAuthStateChange((event, session) => {
      state.session = session;
      if (event === 'PASSWORD_RECOVERY') location.hash = '#/reset-password';
    });
  }

  async function signIn(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    state.session = data.session;
    await loadProfile();
    if (state.profile?.status === 'blocked') { await signOut(); throw new Error('Your account is blocked. Contact support.'); }
    await sb.from('profiles').update({ last_login: new Date().toISOString() }).eq('id', data.user.id);
    await pullUserData();
    return state.profile;
  }

  async function signUp({ email, password, full_name, phone }) {
    const { data, error } = await sb.auth.signUp({
      email, password, options: { data: { full_name, phone }, emailRedirectTo: baseUrl() }
    });
    if (error) throw error;
    // If email confirmation is disabled, Supabase returns a session immediately
    if (data.session) { state.session = data.session; await loadProfile(); await pullUserData(); }
    return data;
  }

  async function signOut() {
    clearTimeout(pushTimer);
    if (state.session) await pushNow();
    await sb.auth.signOut();
    state.session = null; state.profile = null;
    TA.store.setNamespace('guest');
  }

  async function sendReset(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: baseUrl() + '?recovery=1' });
    if (error) throw error;
  }

  async function updatePassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
  }

  async function updateProfile(fields) {
    const { data, error } = await sb.from('profiles').update(fields).eq('id', state.session.user.id).select().single();
    if (error) throw error;
    state.profile = data;
    return data;
  }

  async function log(action, target, details) {
    if (!isAdmin()) return;
    await sb.from('admin_logs').insert({ admin_id: state.profile.id, admin_email: state.profile.email, action, target, details });
  }

  // Paid limits live in profiles.entitlements (only admins can change them).
  // In demo mode (no backend) they fall back to the local store.
  TA.getIps = () => configured && state.profile ? (state.profile.entitlements?.ips || []) : TA.store.getIps();
  TA.dittoLimits = () => {
    if (configured && state.profile) {
      const e = state.profile.entitlements || {};
      const live = !e.ditto_end || e.ditto_end > Date.now();
      return { maxChild: live ? (e.ditto_max_child || 0) : 0, maxMultiplier: e.ditto_max_multiplier || 4 };
    }
    const d = TA.store.getDitto(); return { maxChild: d.maxChild, maxMultiplier: d.maxMultiplier };
  };

  const isAdmin = () => state.profile?.role === 'admin' && state.profile?.status === 'active';
  const hasActivePlan = () => isAdmin() || (state.profile?.plan_end && new Date(state.profile.plan_end) > new Date());

  return {
    sb, state, configured, init, signIn, signUp, signOut, sendReset, updatePassword, updateProfile,
    loadProfile, loadSettings, pushNow, schedulePush, log, isAdmin, hasActivePlan,
    user: () => state.session?.user || null,
    profile: () => state.profile
  };
})();
