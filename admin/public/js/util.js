// Formatting helpers for the admin pages.
export const ROLE_LABEL = { household: 'Household', landlord: 'Landlord', tenant: 'Tenant', admin: 'Admin' };

export function peso(n) {
  const cents = Math.round(Number(n || 0) * 100);
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}₱${Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${String(abs % 100).padStart(2, '0')}`;
}

export function num(n, d = 2) {
  const v = Math.round(Number(n || 0) * 10 ** d) / 10 ** d;
  return v.toLocaleString('en-US', { maximumFractionDigits: d });
}

export function toDate(ts) {
  if (!ts) return null;
  if (ts instanceof Date) return ts;
  if (ts.toDate) return ts.toDate();
  if (ts.seconds) return new Date(ts.seconds * 1000);
  return null;
}

export function dateStr(ts) {
  const d = toDate(ts);
  return d ? d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
}

export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Bills that represent what was actually logged at a meter (not room shares). */
export const isMeterTotal = (b) => b.kind === 'household' || b.kind === 'main';

/** Owner uid from a bill document reference: users/{uid}/bills/{id}. */
export const ownerOf = (snap) => snap.ref.parent.parent.id;

const T_ICO = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
  err: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>',
};

/** Small message in the corner. tone: 'ok' (default) or 'err'. Old 'teal'/'red' still work. */
export function toast(msg, tone = 'ok') {
  const kind = tone === 'red' || tone === 'err' ? 'err' : 'ok';
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  el.innerHTML = `<span class="t-ico">${T_ICO[kind]}</span><span></span>`;
  el.lastChild.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), kind === 'err' ? 5000 : 3200);
}

/**
 * Styled replacement for window.confirm(). Resolves true when the admin
 * presses the confirm button, false on Cancel, Escape or clicking outside.
 */
export function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'w3-modal';
    wrap.style.display = 'block';
    wrap.innerHTML = `
      <div class="w3-modal-content w3-round-large" style="max-width:460px" role="alertdialog" aria-modal="true" aria-labelledby="cdTitle">
        <div class="dialog-body">
          <div class="d-ico ${danger ? 'danger' : ''}">${T_ICO.err}</div>
          <div><h3 id="cdTitle"></h3><p></p></div>
        </div>
        <div class="dialog-actions">
          <button class="w3-button w3-border w3-round" data-a="no">Cancel</button>
          <button class="w3-button w3-round ${danger ? 'w3-red' : 'w3-teal'}" data-a="yes"></button>
        </div>
      </div>`;
    wrap.querySelector('h3').textContent = title;
    wrap.querySelector('p').textContent = message;
    wrap.querySelector('[data-a="yes"]').textContent = confirmText;
    const done = (v) => { document.removeEventListener('keydown', onKey); wrap.remove(); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return done(false);
      const b = e.target.closest('button[data-a]');
      if (b) done(b.dataset.a === 'yes');
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(wrap);
    wrap.querySelector('[data-a="yes"]').focus();
  });
}

export function showError(err) {
  console.error(err);
  const msg = err?.code === 'permission-denied'
    ? 'Permission denied. Check that the Firestore security rules are deployed and that this account has role "admin".'
    : err?.message || String(err);
  toast(msg, 'red');
}

export const $ = (id) => document.getElementById(id);

export function dateTimeStr(ts) {
  const d = toDate(ts);
  return d ? d.toLocaleString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
}

/**
 * Simple pager for tables. Call pager.slice(list) to get the current page and
 * pager.render(list.length) to draw the Prev/Next buttons into the element.
 */
export function createPager(elementId, pageSize, onChange) {
  const state = { page: 1 };
  const el = document.getElementById(elementId);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-page]');
    if (!b || b.disabled) return;
    state.page = Number(b.dataset.page);
    onChange();
  });
  return {
    reset() { state.page = 1; },
    slice(list) {
      const pages = Math.max(1, Math.ceil(list.length / pageSize));
      if (state.page > pages) state.page = pages;
      return list.slice((state.page - 1) * pageSize, state.page * pageSize);
    },
    render(total) {
      const pages = Math.max(1, Math.ceil(total / pageSize));
      const from = total ? (state.page - 1) * pageSize + 1 : 0;
      const to = Math.min(total, state.page * pageSize);
      el.innerHTML = `
        <span class="w3-small muted" style="margin-right:8px">${from}–${to} of ${total}</span>
        <button class="w3-button w3-small w3-border w3-round" data-page="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''}>‹ Prev</button>
        <span class="w3-small" style="margin:0 6px">Page ${state.page} of ${pages}</span>
        <button class="w3-button w3-small w3-border w3-round" data-page="${state.page + 1}" ${state.page >= pages ? 'disabled' : ''}>Next ›</button>`;
    },
  };
}
