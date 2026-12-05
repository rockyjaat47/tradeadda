// Small UI helpers
TA.ui = {
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  toast(msg, type = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    document.getElementById('toasts').appendChild(el);
    setTimeout(() => el.remove(), 2800);
  },
  modal(html, onMount) {
    const m = document.getElementById('modal');
    document.getElementById('modalBody').innerHTML = html;
    m.classList.add('open');
    if (onMount) onMount(document.getElementById('modalBody'));
  },
  closeModal() { document.getElementById('modal').classList.remove('open'); },
  confirm(title, text, onYes) {
    TA.ui.modal(`<h3>${TA.ui.esc(title)}</h3><p class="help">${TA.ui.esc(text)}</p>
      <div class="btn-row" style="justify-content:flex-end;margin-top:16px">
        <button class="btn btn-grey" data-x>Cancel</button><button class="btn btn-primary" data-y>Confirm</button></div>`,
      (b) => {
        b.querySelector('[data-x]').onclick = TA.ui.closeModal;
        b.querySelector('[data-y]').onclick = () => { TA.ui.closeModal(); onYes(); };
      });
  },
  select(name, options, value, attrs = '') {
    return `<select class="input" name="${name}" ${attrs}>${options.map(o =>
      `<option ${o === value ? 'selected' : ''}>${TA.ui.esc(o)}</option>`).join('')}</select>`;
  },
  fmtDate(ts) {
    if (!ts) return '-';
    return new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },
  inr(n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }); },

  // Simple client-side paginated table
  table({ columns, rows, perPage = 10, empty = 'No data available' }) {
    const id = 'tbl' + Math.random().toString(36).slice(2, 7);
    const state = { page: 0, perPage };
    const render = () => {
      const root = document.getElementById(id);
      if (!root) return;
      const total = rows.length;
      const start = state.page * state.perPage;
      const slice = rows.slice(start, start + state.perPage);
      root.innerHTML = `<table><thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr></thead><tbody>
        ${slice.length ? slice.map(r => `<tr>${columns.map(c => `<td>${c.render ? c.render(r) : TA.ui.esc(r[c.key])}</td>`).join('')}</tr>`).join('')
          : `<tr><td class="empty" colspan="${columns.length}">${empty}</td></tr>`}
      </tbody></table>
      <div class="pager">Items per page:
        <select class="input" data-pp>${[10, 25, 50].map(n => `<option ${n === state.perPage ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <span>${total ? start + 1 : 0}-${Math.min(start + state.perPage, total)} of ${total}</span>
        <button data-p="first" ${state.page === 0 ? 'disabled' : ''}>⏮</button>
        <button data-p="prev" ${state.page === 0 ? 'disabled' : ''}>‹</button>
        <button data-p="next" ${start + state.perPage >= total ? 'disabled' : ''}>›</button>
        <button data-p="last" ${start + state.perPage >= total ? 'disabled' : ''}>⏭</button>
      </div>`;
      root.querySelector('[data-pp]').onchange = (e) => { state.perPage = +e.target.value; state.page = 0; render(); };
      root.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
        const last = Math.max(0, Math.ceil(total / state.perPage) - 1);
        state.page = { first: 0, prev: state.page - 1, next: state.page + 1, last }[b.dataset.p];
        render();
      });
    };
    setTimeout(render);
    return `<div class="table-wrap" id="${id}"></div>`;
  },

  disclaimer() {
    return `<div class="card disclaimer"><h3 style="text-align:center;margin-bottom:8px">Disclaimer</h3>
      ${TA.DISCLAIMER.map(p => `<p>${p}</p>`).join('')}
      <h4 style="margin-top:14px">Note</h4>${TA.NOTE.map(p => `<p>${p}</p>`).join('')}</div>`;
  }
};
