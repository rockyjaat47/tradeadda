// Admin panel. Every query here is also protected server-side by RLS (supabase/schema.sql):
// a non-admin who opens these pages gets no data and cannot write anything.
TA.pages = TA.pages || {};
TA.admin = {};

const A = TA.admin;
const esc = (s) => TA.ui.esc(s);
const DAY = 864e5;

A.q = async (promise) => {
  const { data, error, count } = await promise;
  if (error) { TA.ui.toast(error.message, 'error'); throw error; }
  return count !== undefined && count !== null ? { data, count } : data;
};
A.mount = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; return el; };
A.tabs = (active) => `<div class="admin-tabs">${[
  ['/admin', '📊 Dashboard'], ['/admin/users', '👥 Users'], ['/admin/subscriptions', '💳 Approvals'],
  ['/admin/content', '🛠 Site content'], ['/admin/announcements', '📢 Announcements'], ['/admin/logs', '📜 Activity log']
].map(([p, l]) => `<a href="#${p}" class="${p === active ? 'active' : ''}">${l}</a>`).join('')}</div>`;
A.planActive = (p) => p.plan_end && new Date(p.plan_end) > new Date();
A.planTag = (p) => A.planActive(p) ? `<span class="tag tag-green">${esc(p.plan || 'Active')}</span>` : '<span class="tag tag-grey">None</span>';

// ---------------- Dashboard ----------------
TA.pages.adminDashboard = function () {
  const html = `${A.tabs('/admin')}
  <div class="stats" id="stats">${'<div class="stat card skeleton"></div>'.repeat(6)}</div>
  <div class="grid grid-2">
    <div class="card"><div class="card-title">⏳ Pending approvals</div><div id="dashPending" class="help">Loading…</div></div>
    <div class="card"><div class="card-title">🆕 Recent signups</div><div id="dashUsers" class="help">Loading…</div></div>
  </div>`;
  setTimeout(async () => {
    const sb = TA.auth.sb;
    const since = new Date(Date.now() - 7 * DAY).toISOString();
    const now = new Date().toISOString();
    const [total, newUsers, active, blocked, pending, revenue, recent, pend] = await Promise.all([
      A.q(sb.from('profiles').select('id', { count: 'exact', head: true })),
      A.q(sb.from('profiles').select('id', { count: 'exact', head: true }).gte('created_at', since)),
      A.q(sb.from('profiles').select('id', { count: 'exact', head: true }).gt('plan_end', now)),
      A.q(sb.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'blocked')),
      A.q(sb.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      A.q(sb.from('subscriptions').select('amount,created_at').eq('status', 'active')),
      A.q(sb.from('profiles').select('id,full_name,email,created_at').order('created_at', { ascending: false }).limit(6)),
      A.q(sb.from('subscriptions').select('id,plan_name,amount,created_at,profiles(email)').eq('status', 'pending').order('created_at').limit(6))
    ]);
    const rev = (revenue || []).reduce((s, r) => s + +r.amount, 0);
    const rev30 = (revenue || []).filter(r => new Date(r.created_at) > Date.now() - 30 * DAY).reduce((s, r) => s + +r.amount, 0);
    const stat = (label, val, hint, href) => `<a class="stat card" href="${href}"><div class="help">${label}</div><div class="stat-val">${val}</div><div class="help">${hint}</div></a>`;
    A.mount('stats', [
      stat('Total users', total.count, `+${newUsers.count} this week`, '#/admin/users'),
      stat('Active plans', active.count, 'Users with a valid plan', '#/admin/users?filter=active'),
      stat('Pending approvals', pending.count, 'Payments to verify', '#/admin/subscriptions'),
      stat('Revenue (all time)', TA.ui.inr(rev), 'Approved payments incl. GST', '#/admin/subscriptions?status=active'),
      stat('Revenue (30 days)', TA.ui.inr(rev30), 'Approved in last 30 days', '#/admin/subscriptions?status=active'),
      stat('Blocked users', blocked.count, 'Cannot log in', '#/admin/users?filter=blocked')
    ].join(''));
    A.mount('dashPending', pend.length ? `<table><tbody>${pend.map(s => `<tr><td>${esc(s.profiles?.email)}<br/><small class="help">${esc(s.plan_name)}</small></td>
      <td>${TA.ui.inr(s.amount)}</td><td><a class="btn btn-soft btn-sm" href="#/admin/subscriptions">Review</a></td></tr>`).join('')}</tbody></table>` : 'Nothing pending 🎉');
    A.mount('dashUsers', `<table><tbody>${recent.map(u => `<tr><td><a class="link" href="#/admin/user?id=${u.id}">${esc(u.full_name || '—')}</a><br/><small class="help">${esc(u.email)}</small></td>
      <td class="help">${TA.ui.fmtDate(u.created_at)}</td></tr>`).join('')}</tbody></table>`);
  });
  return html;
};

// ---------------- Users ----------------
TA.pages.adminUsers = function (params) {
  const html = `${A.tabs('/admin/users')}
  <div class="card btn-row">
    <input class="input" id="uSearch" placeholder="Search name, email or phone" style="flex:2;min-width:200px"/>
    <select class="input" id="uFilter" style="flex:1;min-width:150px">
      <option value="">All users</option><option value="active">Active plan</option><option value="noplan">No plan</option>
      <option value="admin">Admins</option><option value="blocked">Blocked</option></select>
    <button class="btn btn-outline" id="uExport">Export CSV</button>
  </div>
  <div id="usersTable" class="help">Loading…</div>`;
  setTimeout(async () => {
    const users = await A.q(TA.auth.sb.from('profiles').select('*').order('created_at', { ascending: false }));
    const s = document.getElementById('uSearch'), f = document.getElementById('uFilter');
    f.value = params.get('filter') || '';
    const filtered = () => {
      const t = s.value.trim().toLowerCase();
      return users.filter(u => (!t || [u.full_name, u.email, u.phone].some(v => (v || '').toLowerCase().includes(t))) &&
        ({ '': true, active: A.planActive(u), noplan: !A.planActive(u), admin: u.role === 'admin', blocked: u.status === 'blocked' }[f.value]));
    };
    const render = () => A.mount('usersTable', TA.ui.table({
      perPage: 25,
      columns: [
        { label: 'Name', render: u => `<a class="link" href="#/admin/user?id=${u.id}"><b>${esc(u.full_name || '—')}</b></a>` },
        { label: 'Email', render: u => esc(u.email) },
        { label: 'Phone', render: u => esc(u.phone || '-') },
        { label: 'Role', render: u => u.role === 'admin' ? '<span class="tag tag-warn">ADMIN</span>' : 'User' },
        { label: 'Status', render: u => TA.statusTag(u.status) },
        { label: 'Plan', render: A.planTag },
        { label: 'Plan ends', render: u => TA.ui.fmtDate(u.plan_end) },
        { label: 'Joined', render: u => TA.ui.fmtDate(u.created_at) },
        { label: 'Last login', render: u => TA.ui.fmtDate(u.last_login) },
        { label: '', render: u => `<a class="btn btn-soft btn-sm" href="#/admin/user?id=${u.id}">Manage</a>` }
      ], rows: filtered(), empty: 'No users found'
    }));
    s.oninput = render; f.onchange = render; render();
    document.getElementById('uExport').onclick = () => {
      const rows = [['Name', 'Email', 'Phone', 'Role', 'Status', 'Plan', 'Plan ends', 'Joined', 'Last login'],
        ...filtered().map(u => [u.full_name, u.email, u.phone, u.role, u.status, u.plan, u.plan_end, u.created_at, u.last_login])];
      const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = `tradeadda-users-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    };
  });
  return html;
};

// ---------------- Single user ----------------
TA.pages.adminUser = function (params) {
  const id = params.get('id');
  const html = `${A.tabs('/admin/users')}<div id="userBox" class="help">Loading…</div>`;
  setTimeout(async () => {
    const sb = TA.auth.sb;
    const [u, st, subs] = await Promise.all([
      A.q(sb.from('profiles').select('*').eq('id', id).single()),
      A.q(sb.from('user_state').select('data,updated_at').eq('user_id', id).maybeSingle()),
      A.q(sb.from('subscriptions').select('*').eq('user_id', id).order('created_at', { ascending: false }))
    ]);
    const data = st?.data || {};
    const ent = u.entitlements || {};
    const self = u.id === TA.auth.user().id;
    const planOpts = [...TA.PLANS.map(p => p.name), 'Custom'];
    A.mount('userBox', `
      <div class="card btn-row"><a href="#/admin/users" class="link">← All users</a><span class="spacer"></span>
        <b>${esc(u.full_name || u.email)}</b> ${TA.statusTag(u.status)} ${u.role === 'admin' ? '<span class="tag tag-warn">ADMIN</span>' : ''}</div>
      <div class="grid grid-2">
        <div class="card"><div class="card-title">Profile</div>
          <form id="auForm" class="grid grid-2">
            <div class="field"><label>Full name</label><input class="input" name="full_name" value="${esc(u.full_name)}"/></div>
            <div class="field"><label>Phone</label><input class="input" name="phone" value="${esc(u.phone)}"/></div>
            <div class="field"><label>Email</label><input class="input" disabled value="${esc(u.email)}"/></div>
            <div class="field"><label>Role</label><select class="input" name="role" ${self ? 'disabled' : ''}>
              <option value="user" ${u.role === 'user' ? 'selected' : ''}>User</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option></select></div>
            <div class="field"><label>Status</label><select class="input" name="status" ${self ? 'disabled' : ''}>
              <option value="active" ${u.status === 'active' ? 'selected' : ''}>Active</option><option value="blocked" ${u.status === 'blocked' ? 'selected' : ''}>Blocked</option></select></div>
            <div class="field"><label>Joined / last login</label><input class="input" disabled value="${TA.ui.fmtDate(u.created_at)} / ${TA.ui.fmtDate(u.last_login)}"/></div>
            <div class="btn-row"><button class="btn btn-primary">Save</button>
              <button type="button" class="btn btn-outline" id="auReset">Send password reset</button></div>
          </form>
          ${self ? '<p class="help">You cannot change your own role or status.</p>' : ''}
        </div>
        <div class="card"><div class="card-title">Plan</div>
          <p>Current: ${A.planTag(u)} ${u.plan_end ? `<span class="help">ends ${TA.ui.fmtDate(u.plan_end)}</span>` : ''}</p>
          <form id="apForm" class="grid grid-2">
            <div class="field"><label>Plan</label><select class="input" name="plan">${planOpts.map(p => `<option ${p === u.plan ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
            <div class="field"><label>Custom plan name</label><input class="input" name="custom" placeholder="Only for Custom"/></div>
            <div class="field"><label>Valid till</label><input class="input" type="date" name="end" value="${(A.planActive(u) ? new Date(u.plan_end) : new Date()).toISOString().slice(0, 10)}"/></div>
            <div class="field"><label>Quick extend</label><div class="btn-row">${[7, 30, 90, 365].map(d => `<button type="button" class="btn btn-soft btn-sm" data-ext="${d}">+${d}d</button>`).join('')}</div></div>
            <div class="btn-row"><button class="btn btn-primary">Save plan</button><button type="button" class="btn btn-ghost" id="apRevoke">Revoke plan</button></div>
          </form>
        </div>
      </div>
      <div class="card"><div class="card-title">Purchases</div><div id="auSubs"></div></div>
      <div class="grid grid-2">
        <div class="card"><div class="card-title">Brokers (${(data.brokers || []).length})</div>
          ${(data.brokers || []).length ? `<table><thead><tr><th>Broker</th><th>Login ID</th><th>Name tag</th><th>Static IP</th><th></th></tr></thead><tbody>
          ${data.brokers.map(b => `<tr><td>${esc(b.broker)}</td><td>${esc(b.loginId)}</td><td>${esc(b.nameTag)}</td><td>${esc(b.staticIp || '-')}</td>
            <td><button class="btn btn-ghost btn-sm" data-rmb="${esc(b.id)}">Remove</button></td></tr>`).join('')}</tbody></table>` : '<p class="help">No brokers added</p>'}
        </div>
        <div class="card"><div class="card-title">Ditto &amp; Static IP</div>
          <form id="adForm" class="grid grid-2">
            <div class="field"><label>Max allowed child</label><input class="input" type="number" min="0" name="maxChild" value="${ent.ditto_max_child ?? 0}"/></div>
            <div class="field"><label>Max multiplier</label><input class="input" type="number" min="1" name="maxMultiplier" value="${ent.ditto_max_multiplier ?? 4}"/></div>
            <div><button class="btn btn-primary btn-sm">Save Ditto limits</button></div>
          </form>
          <p class="help">Child accounts attached: ${(data.ditto?.children || []).length}</p>
          <div class="card-title" style="margin-top:12px">Static IPs</div>
          ${(ent.ips || []).map(i => `<div class="inline" style="justify-content:space-between"><code>${esc(i.ip)}</code><span class="help">till ${TA.ui.fmtDate(i.end)}</span></div>`).join('') || '<p class="help">None</p>'}
          <button class="btn btn-soft btn-sm" id="adIp" style="margin-top:8px">+ Allot static IP (30 days)</button>
          <div class="card-title" style="margin-top:16px">Danger zone</div>
          <button class="btn btn-danger btn-sm" id="adWipe">Reset user's app data</button>
          <p class="help">Clears brokers, settings, Ditto and demo trades. To delete the login itself, use Supabase → Authentication → Users.</p>
        </div>
      </div>`);

    A.mount('auSubs', TA.ui.table({ columns: A.subColumns(false), rows: subs, empty: 'No purchases' }));

    const saveState = async (next, action) => {
      await A.q(sb.from('user_state').upsert({ user_id: id, data: next, updated_at: new Date().toISOString() }));
      await TA.auth.log(action, u.email, null);
      TA.ui.toast('Saved', 'success'); TA.router();
    };

    const f = document.getElementById('auForm');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const upd = { full_name: f.full_name.value.trim(), phone: f.phone.value.trim() };
      if (!self) { upd.role = f.role.value; upd.status = f.status.value; }
      await A.q(sb.from('profiles').update(upd).eq('id', id));
      await TA.auth.log('update_user', u.email, upd);
      TA.ui.toast('User updated', 'success'); TA.router();
    };
    document.getElementById('auReset').onclick = async () => {
      try { await TA.auth.sendReset(u.email); await TA.auth.log('send_password_reset', u.email); TA.ui.toast('Reset email sent', 'success'); }
      catch (err) { TA.ui.toast(err.message, 'error'); }
    };

    const pf = document.getElementById('apForm');
    pf.querySelectorAll('[data-ext]').forEach(b => b.onclick = () => {
      const from = Math.max(Date.now(), new Date(pf.end.value).getTime() || 0);
      pf.end.value = new Date(from + +b.dataset.ext * DAY).toISOString().slice(0, 10);
    });
    pf.onsubmit = async (e) => {
      e.preventDefault();
      const plan = pf.plan.value === 'Custom' ? (pf.custom.value.trim() || 'Custom') : pf.plan.value;
      const end = new Date(pf.end.value + 'T23:59:59');
      if (isNaN(end)) return TA.ui.toast('Pick a valid date', 'error');
      await A.q(sb.from('profiles').update({ plan, plan_end: end.toISOString() }).eq('id', id));
      await TA.auth.log('set_plan', u.email, { plan, plan_end: end });
      TA.ui.toast('Plan saved', 'success'); TA.router();
    };
    document.getElementById('apRevoke').onclick = () => TA.ui.confirm('Revoke plan', `${u.email} will lose access to the trade window immediately.`, async () => {
      await A.q(sb.from('profiles').update({ plan_end: new Date().toISOString() }).eq('id', id));
      await TA.auth.log('revoke_plan', u.email); TA.ui.toast('Plan revoked'); TA.router();
    });

    const saveEnt = async (next, action) => {
      await A.q(sb.from('profiles').update({ entitlements: next }).eq('id', id));
      await TA.auth.log(action, u.email, next);
      TA.ui.toast('Saved', 'success'); TA.router();
    };
    document.getElementById('adForm').onsubmit = (e) => {
      e.preventDefault();
      saveEnt({ ...ent, ditto_max_child: +e.target.maxChild.value || 0, ditto_max_multiplier: +e.target.maxMultiplier.value || 1, ditto_end: null }, 'set_ditto_limits');
    };
    document.getElementById('adIp').onclick = () => saveEnt({ ...ent, ips: [...(ent.ips || []), { ip: TA.randomIpv6(), type: 'IPv6', status: 'Active', end: Date.now() + 30 * DAY }] }, 'allot_static_ip');
    document.getElementById('adWipe').onclick = () => TA.ui.confirm('Reset app data', `All brokers, settings, Ditto and demo trades of ${u.email} will be erased. This cannot be undone.`, () => saveState({}, 'reset_user_data'));
    document.getElementById('userBox').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rmb]');
      if (b) TA.ui.confirm('Remove broker', 'Remove this broker from the user account?', () => saveState({ ...data, brokers: data.brokers.filter(x => x.id !== b.dataset.rmb) }, 'remove_user_broker'));
    });
    A.bindSubActions(document.getElementById('auSubs'));
  });
  return html;
};

// ---------------- Approvals ----------------
A.subColumns = (withUser = true) => [
  { label: 'Date', render: s => TA.ui.fmtDate(s.created_at) },
  ...(withUser ? [{ label: 'User', render: s => `<a class="link" href="#/admin/user?id=${s.user_id}">${esc(s.profiles?.full_name || s.profiles?.email || '—')}</a><br/><small class="help">${esc(s.profiles?.email || '')}</small>` }] : []),
  { label: 'Type', render: s => ({ plan: 'Plan', ditto: 'Ditto', static_ip: 'Static IP' }[s.kind]) },
  { label: 'Item', render: s => esc(s.plan_name) + (s.promo_code ? ` <span class="tag tag-grey">${esc(s.promo_code)}</span>` : '') },
  { label: 'Amount', render: s => TA.ui.inr(s.amount) },
  { label: 'UTR / Ref', render: s => esc(s.payment_ref || '-') },
  { label: 'Status', render: s => TA.statusTag(s.status === 'active' && s.ends_at && new Date(s.ends_at) < new Date() ? 'expired' : s.status) },
  { label: 'Valid till', render: s => TA.ui.fmtDate(s.ends_at) },
  { label: 'Action', render: s => s.status === 'pending'
    ? `<button class="btn btn-primary btn-sm" data-approve="${s.id}">Approve</button> <button class="btn btn-ghost btn-sm" data-reject="${s.id}">Reject</button>`
    : (s.status === 'active' ? `<button class="btn btn-ghost btn-sm" data-cancel="${s.id}">Cancel</button>` : '') }
];

A.approve = async (sub) => {
  const sb = TA.auth.sb;
  const prof = await A.q(sb.from('profiles').select('*').eq('id', sub.user_id).single());
  const now = Date.now();
  let start = now;
  if (sub.kind === 'plan' && A.planActive(prof)) start = new Date(prof.plan_end).getTime(); // stack on top of current plan
  const end = start + sub.months * 30 * DAY;

  if (sub.kind === 'plan') {
    await A.q(sb.from('profiles').update({ plan: sub.plan_name, plan_end: new Date(end).toISOString() }).eq('id', sub.user_id));
  } else {
    const ent = { ...(prof.entitlements || {}) };
    if (sub.kind === 'ditto') Object.assign(ent, { ditto_max_child: sub.quantity, ditto_max_multiplier: ent.ditto_max_multiplier || 4, ditto_end: end });
    if (sub.kind === 'static_ip') ent.ips = [...(ent.ips || []), { ip: TA.randomIpv6(), type: 'IPv6', status: 'Active', end }];
    await A.q(sb.from('profiles').update({ entitlements: ent }).eq('id', sub.user_id));
  }
  await A.q(sb.from('subscriptions').update({ status: 'active', starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString() }).eq('id', sub.id));
  await TA.auth.log('approve_purchase', prof.email, { id: sub.id, item: sub.plan_name, amount: sub.amount });
};

A.bindSubActions = (root) => root?.addEventListener('click', async (e) => {
  const sb = TA.auth.sb;
  const ap = e.target.closest('[data-approve]'), rj = e.target.closest('[data-reject]'), cn = e.target.closest('[data-cancel]');
  const id = (ap || rj || cn)?.dataset.approve || (ap || rj || cn)?.dataset.reject || (ap || rj || cn)?.dataset.cancel;
  if (!id) return;
  const sub = await A.q(sb.from('subscriptions').select('*').eq('id', id).single());
  if (ap) TA.ui.confirm('Approve purchase', `Confirm you received ${TA.ui.inr(sub.amount)} (UTR: ${sub.payment_ref || 'none'}) for ${sub.plan_name}.`, async () => {
    await A.approve(sub); TA.ui.toast('Approved & activated', 'success'); TA.router();
  });
  if (rj) TA.ui.modal(`<h3>Reject purchase</h3><div class="field"><label>Reason (visible in logs)</label><input class="input" id="rjNote" placeholder="e.g. Payment not received"/></div>
    <div class="btn-row" style="justify-content:flex-end"><button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-danger" data-y>Reject</button></div>`, (m) => {
    m.querySelector('[data-x]').onclick = TA.ui.closeModal;
    m.querySelector('[data-y]').onclick = async () => {
      const note = m.querySelector('#rjNote').value.trim();
      await A.q(sb.from('subscriptions').update({ status: 'rejected', note }).eq('id', id));
      await TA.auth.log('reject_purchase', sub.user_id, { id, note });
      TA.ui.closeModal(); TA.ui.toast('Rejected'); TA.router();
    };
  });
  if (cn) TA.ui.confirm('Cancel purchase', 'Marks it expired. For a plan, the user loses access now.', async () => {
    await A.q(sb.from('subscriptions').update({ status: 'expired', ends_at: new Date().toISOString() }).eq('id', id));
    if (sub.kind === 'plan') await A.q(sb.from('profiles').update({ plan_end: new Date().toISOString() }).eq('id', sub.user_id));
    await TA.auth.log('cancel_purchase', sub.user_id, { id });
    TA.ui.toast('Cancelled'); TA.router();
  });
});

TA.pages.adminSubs = function (params) {
  const status = params.get('status') || 'pending';
  const html = `${A.tabs('/admin/subscriptions')}
  <div class="card btn-row">${['pending', 'active', 'rejected', 'expired', 'all'].map(s =>
    `<a class="btn ${s === status ? 'btn-primary' : 'btn-outline'} btn-sm" href="#/admin/subscriptions?status=${s}">${s}</a>`).join('')}</div>
  <div id="subsTable" class="help">Loading…</div>`;
  setTimeout(async () => {
    let q = TA.auth.sb.from('subscriptions').select('*, profiles(email, full_name)').order('created_at', { ascending: status === 'pending' });
    if (status !== 'all') q = q.eq('status', status);
    const rows = await A.q(q);
    A.mount('subsTable', TA.ui.table({ perPage: 25, columns: A.subColumns(true), rows, empty: status === 'pending' ? 'Nothing to approve 🎉' : 'No records' }));
    A.bindSubActions(document.getElementById('subsTable'));
  });
  return html;
};

// ---------------- Site content ----------------
const lines = (arr) => (arr || []).join('\n');
const unlines = (s) => s.split('\n').map(x => x.trim()).filter(Boolean);

A.saveSetting = async (key, value, label) => {
  await A.q(TA.auth.sb.from('app_settings').upsert({ key, value, updated_at: new Date().toISOString() }));
  TA[TA.SETTING_KEYS[key]] = value;
  await TA.auth.log('update_content', key, null);
  TA.ui.toast(`${label} saved – live for all users`, 'success');
};
A.resetSetting = (key, label) => TA.ui.confirm(`Reset ${label}`, 'Restore the original default values?', async () => {
  await A.q(TA.auth.sb.from('app_settings').delete().eq('key', key));
  TA[TA.SETTING_KEYS[key]] = JSON.parse(JSON.stringify(TA.DEFAULTS[TA.SETTING_KEYS[key]]));
  await TA.auth.log('reset_content', key, null);
  TA.ui.toast(`${label} reset`); TA.router();
});

TA.pages.adminContent = function () {
  const planCard = (p, i) => `<div class="card plan-edit" data-i="${i}">
    <div class="grid grid-4">
      <div class="field"><label>ID</label><input class="input" name="id" value="${esc(p.id)}"/></div>
      <div class="field"><label>Name</label><input class="input" name="name" value="${esc(p.name)}"/></div>
      <div class="field"><label>Months</label><input class="input" type="number" min="1" name="months" value="${p.months}"/></div>
      <div class="field"><label>Price / month (₹)</label><input class="input" type="number" min="0" name="perMonth" value="${p.perMonth}"/></div>
      <div class="field"><label>Brokers allowed</label><input class="input" type="number" min="1" name="brokers" value="${p.brokers}"/></div>
      <div class="field"><label>Popular badge</label><select class="input" name="popular"><option value="">No</option><option value="1" ${p.popular ? 'selected' : ''}>Yes</option></select></div>
    </div>
    <div class="field"><label>Features (one per line)</label><textarea class="input" name="features" rows="4">${esc(lines(p.features))}</textarea></div>
    <button type="button" class="btn btn-ghost btn-sm" data-rm-plan="${i}">Remove plan</button></div>`;

  const promoRow = (p, i) => `<tr data-i="${i}"><td><input class="input" name="code" value="${esc(p.code)}"/></td>
    <td><input class="input" name="text" value="${esc(p.text)}"/></td><td><input class="input" type="number" name="price" value="${p.price}"/></td>
    <td><input class="input" type="number" step="0.05" min="0" max="1" name="used" value="${p.used ?? 0}"/></td>
    <td><input type="checkbox" class="checkbox" name="active" ${p.active !== false ? 'checked' : ''}/></td>
    <td><button type="button" class="btn btn-ghost btn-sm" data-rm-promo="${i}">✕</button></td></tr>`;

  const section = (key, title, body) => `<div class="card" id="sec-${key}"><div class="btn-row" style="margin-bottom:12px"><div class="card-title" style="margin:0">${title}</div>
    <span class="spacer"></span><button type="button" class="btn btn-outline btn-sm" data-reset="${key}">Reset default</button>
    <button type="button" class="btn btn-primary btn-sm" data-save="${key}">Save</button></div>${body}</div>`;

  const D = TA.DITTO_PLAN, P = TA.PAYMENT || {};
  const html = `${A.tabs('/admin/content')}
  <p class="help">Changes here go live for every user immediately.</p>
  ${section('plans', '🚀 TradeAdda plans', `<div id="plansList">${TA.PLANS.map(planCard).join('')}</div>
    <button type="button" class="btn btn-soft btn-sm" id="addPlan">+ Add plan</button>`)}
  ${section('promos', '🏷 Promo codes', `<div class="table-wrap" style="box-shadow:none"><table><thead><tr><th>Code</th><th>Text</th><th>Annual price ₹</th><th>Progress (0–1)</th><th>Active</th><th></th></tr></thead>
    <tbody id="promoList">${(TA.PROMOS || []).map(promoRow).join('')}</tbody></table></div>
    <button type="button" class="btn btn-soft btn-sm" id="addPromo">+ Add promo</button>`)}
  ${section('payment', '💰 Payment details', `<div class="grid grid-3">
    <div class="field"><label>UPI ID</label><input class="input" id="payUpi" value="${esc(P.upi)}" placeholder="yourname@upi"/></div>
    <div class="field"><label>Payee name</label><input class="input" id="payPayee" value="${esc(P.payee)}"/></div></div>
    <div class="field"><label>Checkout note</label><textarea class="input" id="payNote" rows="2">${esc(P.note)}</textarea></div>`)}
  ${section('ditto_plan', '⧉ Ditto plan', `<div class="grid grid-3">
    <div class="field"><label>Name</label><input class="input" id="dName" value="${esc(D.name)}"/></div>
    <div class="field"><label>Price per child / month (₹)</label><input class="input" type="number" id="dPrice" value="${D.price}"/></div>
    <div class="field"><label>Months</label><input class="input" type="number" min="1" id="dMonths" value="${D.months}"/></div></div>
    <div class="field"><label>Features (one per line)</label><textarea class="input" id="dFeat" rows="3">${esc(lines(D.features))}</textarea></div>`)}
  ${section('static_ip_plans', '🌐 Static IP plans', `<div class="field"><label>One plan per line: id | name | months | price per month | features separated by ;</label>
    <textarea class="input" id="ipPlans" rows="3">${esc(TA.STATIC_IP_PLANS.map(p => [p.id, p.name, p.months, p.price, p.features.join('; ')].join(' | ')).join('\n'))}</textarea></div>`)}
  ${section('brokers', '💼 Supported brokers', `<div class="field"><label>One broker per line</label><textarea class="input" id="brokersTxt" rows="6">${esc(lines(TA.BROKERS))}</textarea></div>`)}
  ${section('ditto_brokers', '⧉ Ditto supported brokers', `<div class="field"><label>One broker per line</label><textarea class="input" id="dBrokersTxt" rows="4">${esc(lines(TA.DITTO_BROKERS))}</textarea></div>`)}`;

  setTimeout(() => {
    const view = document.getElementById('view');
    const readPlans = () => [...document.querySelectorAll('.plan-edit')].map(c => {
      const v = (n) => c.querySelector(`[name=${n}]`).value;
      return { id: v('id').trim() || TA.store.uid().toLowerCase(), name: v('name').trim(), months: +v('months') || 1, perMonth: +v('perMonth') || 0,
        brokers: +v('brokers') || 1, popular: !!v('popular'), features: unlines(v('features')) };
    });
    const readPromos = () => [...document.querySelectorAll('#promoList tr')].map(r => ({
      code: r.querySelector('[name=code]').value.trim().toUpperCase(), text: r.querySelector('[name=text]').value.trim(),
      price: +r.querySelector('[name=price]').value || 0, used: Math.min(1, Math.max(0, +r.querySelector('[name=used]').value || 0)),
      active: r.querySelector('[name=active]').checked
    })).filter(p => p.code);

    document.getElementById('addPlan').onclick = () => {
      const list = document.getElementById('plansList');
      list.insertAdjacentHTML('beforeend', planCard({ id: '', name: 'New plan', months: 1, perMonth: 999, brokers: 1, features: [] }, list.children.length));
    };
    document.getElementById('addPromo').onclick = () => {
      const list = document.getElementById('promoList');
      list.insertAdjacentHTML('beforeend', promoRow({ code: '', text: '', price: 0, used: 0 }, list.children.length));
    };

    const readers = {
      plans: () => { const p = readPlans(); if (!p.length || p.some(x => !x.name)) throw new Error('Every plan needs a name'); return p; },
      promos: readPromos,
      payment: () => ({ upi: document.getElementById('payUpi').value.trim(), payee: document.getElementById('payPayee').value.trim(), note: document.getElementById('payNote').value.trim() }),
      ditto_plan: () => ({ name: document.getElementById('dName').value.trim(), price: +document.getElementById('dPrice').value || 0,
        months: +document.getElementById('dMonths').value || 1, features: unlines(document.getElementById('dFeat').value) }),
      static_ip_plans: () => unlines(document.getElementById('ipPlans').value).map(l => {
        const [id, name, months, price, feat = ''] = l.split('|').map(x => x.trim());
        if (!id || !name) throw new Error('Static IP line needs at least: id | name | months | price');
        return { id, name, months: +months || 1, price: +price || 0, features: feat.split(';').map(x => x.trim()).filter(Boolean) };
      }),
      brokers: () => unlines(document.getElementById('brokersTxt').value),
      ditto_brokers: () => unlines(document.getElementById('dBrokersTxt').value)
    };

    view.addEventListener('click', async (e) => {
      const sv = e.target.closest('[data-save]'), rs = e.target.closest('[data-reset]');
      const rp = e.target.closest('[data-rm-plan]'), rpr = e.target.closest('[data-rm-promo]');
      if (rp) rp.closest('.plan-edit').remove();
      if (rpr) rpr.closest('tr').remove();
      if (rs) A.resetSetting(rs.dataset.reset, rs.closest('.card').querySelector('.card-title').textContent);
      if (sv) {
        try { await A.saveSetting(sv.dataset.save, readers[sv.dataset.save](), sv.closest('.card').querySelector('.card-title').textContent); }
        catch (err) { TA.ui.toast(err.message, 'error'); }
      }
    });
  });
  return html;
};

// ---------------- Announcements ----------------
TA.pages.adminAnnouncements = function () {
  const html = `${A.tabs('/admin/announcements')}
  <div class="card"><div class="card-title">New announcement</div>
    <form id="annForm" class="grid">
      <div class="grid grid-3"><div class="field"><label>Title</label><input class="input" name="title" required/></div>
        <div class="field"><label>Type</label><select class="input" name="level"><option>info</option><option>success</option><option>warning</option><option>danger</option></select></div></div>
      <div class="field"><label>Message</label><textarea class="input" name="body" rows="2"></textarea></div>
      <div><button class="btn btn-primary">Publish to all users</button></div>
    </form></div>
  <div id="annList" class="help">Loading…</div>`;
  setTimeout(async () => {
    const sb = TA.auth.sb;
    const rows = await A.q(sb.from('announcements').select('*').order('created_at', { ascending: false }));
    A.mount('annList', TA.ui.table({
      columns: [
        { label: 'Date', render: a => TA.ui.fmtDate(a.created_at) },
        { label: 'Title', render: a => `<b>${esc(a.title)}</b><br/><small class="help">${esc(a.body || '')}</small>` },
        { label: 'Type', render: a => `<span class="tag ann-${a.level}">${a.level}</span>` },
        { label: 'Visible', render: a => `<button class="tag ${a.active ? 'tag-green' : 'tag-grey'}" style="border:0" data-toggle-ann="${a.id}" data-on="${a.active}">${a.active ? 'Shown' : 'Hidden'}</button>` },
        { label: '', render: a => `<button class="btn btn-ghost btn-sm" data-del-ann="${a.id}">Delete</button>` }
      ], rows, empty: 'No announcements'
    }));
    const f = document.getElementById('annForm');
    f.onsubmit = async (e) => {
      e.preventDefault();
      await A.q(sb.from('announcements').insert({ title: f.title.value.trim(), body: f.body.value.trim(), level: f.level.value }));
      await TA.auth.log('create_announcement', f.title.value.trim());
      await TA.auth.loadSettings(); TA.ui.toast('Published', 'success'); TA.router();
    };
    document.getElementById('annList').addEventListener('click', async (e) => {
      const t = e.target.closest('[data-toggle-ann]'), d = e.target.closest('[data-del-ann]');
      if (t) { await A.q(sb.from('announcements').update({ active: t.dataset.on !== 'true' }).eq('id', t.dataset.toggleAnn)); await TA.auth.loadSettings(); TA.router(); }
      if (d) TA.ui.confirm('Delete announcement', 'This cannot be undone.', async () => {
        await A.q(sb.from('announcements').delete().eq('id', d.dataset.delAnn));
        await TA.auth.log('delete_announcement', d.dataset.delAnn); await TA.auth.loadSettings(); TA.router();
      });
    });
  });
  return html;
};

// ---------------- Logs ----------------
TA.pages.adminLogs = function () {
  const html = `${A.tabs('/admin/logs')}<div id="logList" class="help">Loading…</div>`;
  setTimeout(async () => {
    const rows = await A.q(TA.auth.sb.from('admin_logs').select('*').order('created_at', { ascending: false }).limit(500));
    A.mount('logList', TA.ui.table({
      perPage: 25,
      columns: [
        { label: 'Time', render: l => TA.ui.fmtDate(l.created_at) },
        { label: 'Admin', render: l => esc(l.admin_email) },
        { label: 'Action', render: l => `<code>${esc(l.action)}</code>` },
        { label: 'Target', render: l => esc(l.target || '-') },
        { label: 'Details', render: l => l.details ? `<small class="help">${esc(JSON.stringify(l.details)).slice(0, 120)}</small>` : '' }
      ], rows, empty: 'No activity yet'
    }));
  });
  return html;
};
