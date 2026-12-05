TA.pages = TA.pages || {};

TA.authShell = (title, sub, body, foot = '') => `
  <div class="auth-wrap">
    <div class="auth-card">
      <a href="#/login" class="auth-logo"><span class="logo-mark"><svg viewBox="0 0 40 24" width="34" height="22"><polyline points="1,14 9,14 13,4 19,20 24,9 28,14 39,14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <span class="logo-text">Trade<b>Adda</b></span></a>
      <h2>${title}</h2><p class="help auth-sub">${sub}</p>
      ${TA.auth.configured ? body : TA.setupNotice()}
      ${foot ? `<div class="auth-foot">${foot}</div>` : ''}
    </div>
    <div class="auth-side">
      <h2>One click. Every trade.</h2>
      <ul class="arrow-list"><li>Single-click option buying &amp; selling</li><li>Predefined SL, target &amp; trailing SL</li>
        <li>Ditto copy trading across accounts</li><li>Works on mobile, tablet &amp; desktop</li></ul>
    </div>
  </div>`;

TA.setupNotice = () => `<div class="card" style="background:var(--danger-soft);box-shadow:none">
  <b>Backend not connected yet.</b>
  <p class="help">Add your Supabase Project URL and anon key in <code>js/config.js</code> and run <code>supabase/schema.sql</code>. See README for steps.</p></div>`;

const busy = (btn, on, text) => { btn.disabled = on; if (text) btn.textContent = text; };
const pwField = (name, label, ph = '••••••••', auto = 'current-password') => `<div class="field"><label>${label}</label>
  <div class="pw-wrap"><input class="input" type="password" name="${name}" placeholder="${ph}" autocomplete="${auto}" required minlength="8"/>
  <button type="button" class="pw-eye" tabindex="-1" aria-label="Show password">👁</button></div></div>`;
const bindEyes = (root) => root.querySelectorAll('.pw-eye').forEach(b => b.onclick = () => {
  const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password';
});

TA.pages.login = function () {
  const html = TA.authShell('Welcome back', 'Log in to your TradeAdda account', `
    <form id="loginForm" class="grid">
      <div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="email" placeholder="you@example.com" required/></div>
      ${pwField('password', 'Password')}
      <div class="inline" style="justify-content:space-between"><span></span><a href="#/forgot-password" class="link">Forgot password?</a></div>
      <button class="btn btn-primary btn-block">Log in</button>
    </form>`, `New to TradeAdda? <a href="#/signup" class="link">Create an account</a>`);
  setTimeout(() => {
    const f = document.getElementById('loginForm'); if (!f) return;
    bindEyes(f);
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector('button.btn');
      busy(btn, true, 'Logging in…');
      try {
        const p = await TA.auth.signIn(f.email.value.trim(), f.password.value);
        TA.ui.toast(`Welcome ${p?.full_name || ''}`.trim(), 'success');
        TA.applyTheme(TA.store.getFav().theme);
        const back = sessionStorage.getItem('ta:after-login');
        sessionStorage.removeItem('ta:after-login');
        location.hash = back || (TA.auth.isAdmin() ? '#/admin' : '#/favourite-setting');
      } catch (err) {
        TA.ui.toast(err.message === 'Email not confirmed' ? 'Please confirm your email first (check inbox/spam).' : err.message, 'error');
        busy(btn, false, 'Log in');
      }
    };
  });
  return html;
};

TA.pages.signup = function () {
  const html = TA.authShell('Create your account', 'Start trading smarter with TradeAdda', `
    <form id="signupForm" class="grid">
      <div class="field"><label>Full name</label><input class="input" name="full_name" autocomplete="name" placeholder="Your name" required/></div>
      <div class="field"><label>Mobile number</label><input class="input" name="phone" type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" title="10-digit Indian mobile number" autocomplete="tel" placeholder="9876543210" required/></div>
      <div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="email" placeholder="you@example.com" required/></div>
      ${pwField('password', 'Password', 'At least 8 characters', 'new-password')}
      ${pwField('confirm', 'Confirm password', 'Re-enter password', 'new-password')}
      <label class="inline help" style="margin:0"><input type="checkbox" class="checkbox" name="terms" required/> I understand TradeAdda is not a SEBI registered advisor and I trade at my own risk.</label>
      <button class="btn btn-primary btn-block">Create account</button>
    </form>`, `Already have an account? <a href="#/login" class="link">Log in</a>`);
  setTimeout(() => {
    const f = document.getElementById('signupForm'); if (!f) return;
    bindEyes(f);
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.password.value !== f.confirm.value) return TA.ui.toast('Passwords do not match', 'error');
      const btn = f.querySelector('button.btn');
      busy(btn, true, 'Creating account…');
      try {
        const res = await TA.auth.signUp({ email: f.email.value.trim(), password: f.password.value, full_name: f.full_name.value.trim(), phone: f.phone.value.trim() });
        if (res.session) { TA.ui.toast('Account created', 'success'); location.hash = '#/favourite-setting'; return; }
        document.querySelector('.auth-card').innerHTML = `<div style="text-align:center"><div style="font-size:48px">📧</div>
          <h2>Check your email</h2><p class="help">We sent a confirmation link to <b>${TA.ui.esc(f.email.value)}</b>. Open it on this device to activate your account, then log in.</p>
          <a class="btn btn-primary" href="#/login" style="margin-top:12px">Go to login</a></div>`;
      } catch (err) {
        TA.ui.toast(err.message, 'error');
        busy(btn, false, 'Create account');
      }
    };
  });
  return html;
};

TA.pages.forgot = function () {
  const html = TA.authShell('Forgot password', 'We will email you a link to reset it', `
    <form id="forgotForm" class="grid">
      <div class="field"><label>Email</label><input class="input" type="email" name="email" autocomplete="email" required/></div>
      <button class="btn btn-primary btn-block">Send reset link</button>
    </form>`, `<a href="#/login" class="link">← Back to login</a>`);
  setTimeout(() => {
    const f = document.getElementById('forgotForm'); if (!f) return;
    f.onsubmit = async (e) => {
      e.preventDefault();
      const btn = f.querySelector('button'); busy(btn, true, 'Sending…');
      try { await TA.auth.sendReset(f.email.value.trim()); TA.ui.toast('If that email exists, a reset link is on its way.', 'success'); }
      catch (err) { TA.ui.toast(err.message, 'error'); }
      busy(btn, false, 'Send reset link');
    };
  });
  return html;
};

TA.pages.resetPassword = function () {
  if (!TA.auth.user()) {
    return TA.authShell('Reset link expired', 'Open the latest reset email on this device, or request a new one.', `<a class="btn btn-primary btn-block" href="#/forgot-password">Request new link</a>`);
  }
  const html = TA.authShell('Set a new password', TA.ui.esc(TA.auth.user().email), `
    <form id="resetForm" class="grid">${pwField('password', 'New password', 'At least 8 characters', 'new-password')}${pwField('confirm', 'Confirm password', '', 'new-password')}
      <button class="btn btn-primary btn-block">Update password</button></form>`);
  setTimeout(() => {
    const f = document.getElementById('resetForm'); if (!f) return;
    bindEyes(f);
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (f.password.value !== f.confirm.value) return TA.ui.toast('Passwords do not match', 'error');
      try { await TA.auth.updatePassword(f.password.value); TA.ui.toast('Password updated', 'success'); location.hash = '#/favourite-setting'; }
      catch (err) { TA.ui.toast(err.message, 'error'); }
    };
  });
  return html;
};

TA.pages.profile = function () {
  const p = TA.auth.profile() || {};
  const html = `
  <div class="grid grid-split">
    <div class="card">
      <div class="card-title">My Profile</div>
      <form id="profForm" class="grid grid-2">
        <div class="field"><label>Full name</label><input class="input" name="full_name" value="${TA.ui.esc(p.full_name)}" required/></div>
        <div class="field"><label>Mobile number</label><input class="input" name="phone" type="tel" value="${TA.ui.esc(p.phone)}"/></div>
        <div class="field"><label>Email</label><input class="input" disabled value="${TA.ui.esc(p.email)}"/></div>
        <div class="field"><label>Member since</label><input class="input" disabled value="${TA.ui.fmtDate(p.created_at)}"/></div>
        <div><button class="btn btn-primary">Save profile</button></div>
      </form>
    </div>
    <div class="card">
      <div class="card-title">Plan</div>
      ${TA.auth.hasActivePlan() && p.plan_end
        ? `<p><span class="tag tag-green">ACTIVE</span> <b>${TA.ui.esc(p.plan || 'Plan')}</b></p><p class="help">Valid till ${TA.ui.fmtDate(p.plan_end)}</p>`
        : `<p><span class="tag tag-grey">NO ACTIVE PLAN</span></p><a class="btn btn-primary btn-sm" href="#/plans">View plans</a>`}
      <div class="card-title" style="margin-top:18px">Change password</div>
      <form id="pwForm" class="grid">${pwField('password', 'New password', 'At least 8 characters', 'new-password')}<div><button class="btn btn-outline">Update password</button></div></form>
    </div>
  </div>
  <div class="card"><div class="card-title">My purchases</div><div id="mySubs" class="help">Loading…</div></div>`;

  setTimeout(async () => {
    const f = document.getElementById('profForm');
    f.onsubmit = async (e) => {
      e.preventDefault();
      try { await TA.auth.updateProfile({ full_name: f.full_name.value.trim(), phone: f.phone.value.trim() }); TA.ui.toast('Profile saved', 'success'); TA.renderUserChip(); }
      catch (err) { TA.ui.toast(err.message, 'error'); }
    };
    const pf = document.getElementById('pwForm'); bindEyes(pf);
    pf.onsubmit = async (e) => {
      e.preventDefault();
      try { await TA.auth.updatePassword(pf.password.value); pf.reset(); TA.ui.toast('Password updated', 'success'); }
      catch (err) { TA.ui.toast(err.message, 'error'); }
    };
    const { data } = await TA.auth.sb.from('subscriptions').select('*').eq('user_id', p.id).order('created_at', { ascending: false });
    const el = document.getElementById('mySubs'); if (!el) return;
    el.outerHTML = TA.ui.table({
      columns: [
        { label: 'Date', render: s => TA.ui.fmtDate(s.created_at) },
        { label: 'Item', render: s => TA.ui.esc(s.plan_name) },
        { label: 'Amount', render: s => TA.ui.inr(s.amount) },
        { label: 'Status', render: s => TA.statusTag(s.status) },
        { label: 'Valid till', render: s => TA.ui.fmtDate(s.ends_at) }
      ], rows: data || [], empty: 'No purchases yet'
    });
  });
  return html;
};

TA.statusTag = (s) => `<span class="tag ${{ active: 'tag-green', pending: 'tag-warn', rejected: 'tag-red', expired: 'tag-grey', blocked: 'tag-red' }[s] || 'tag-grey'}">${TA.ui.esc(String(s).toUpperCase())}</span>`;
