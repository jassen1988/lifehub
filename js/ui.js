// عناصر واجهة مشتركة: الأيقونات، التوست، الأوراق السفلية، مساعدات النماذج
import { esc, monthKey, todayStr } from './util.js';

export const ui = {
  tab: 'today',
  screen: null, // 'upcoming'
  financeSeg: 'expenses',
  ideaStatus: null,
  ideaTag: null,
  insightsMonth: monthKey(todayStr()),
};

const ICONS = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1"/>',
  pie: '<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  'chev-r': '<path d="M9 5l7 7-7 7"/>',
  'chev-l': '<path d="M15 5l-7 7 7 7"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  back: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="M14 9l4 6M18 9l-4 6"/>',
  faceid: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1M15 10v1M12 10v3h-1M9 16c1.5 1.3 4.5 1.3 6 0"/>',
};

export const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

// ---------- Toast ----------
let toastTimer = null;
export function toast(msg, ms = 3200) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------- الأوراق السفلية ----------
let current = null;

export function closeSheet() {
  if (!current) return;
  const { el, backdrop } = current;
  current = null;
  el._cleanup?.();
  el.classList.remove('open');
  backdrop.classList.remove('open');
  document.body.classList.remove('sheet-open');
  setTimeout(() => {
    el.remove();
    backdrop.remove();
  }, 260);
}

/**
 * opts: { title, body, saveLabel, hideSave, onSave(el) -> false لإبقائها مفتوحة, onMount(el) }
 */
export function openSheet({ title, body, saveLabel = 'حفظ', hideSave = false, onSave, onMount }) {
  closeSheet();
  const root = document.getElementById('sheet-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const el = document.createElement('div');
  el.className = 'sheet';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `
    <div class="sheet-grab"></div>
    <header class="sheet-head">
      <button type="button" class="link" data-sheet="cancel">إلغاء</button>
      <h2>${esc(title)}</h2>
      ${hideSave ? '<span class="w"></span>' : `<button type="button" class="link strong" data-sheet="save">${esc(saveLabel)}</button>`}
    </header>
    <div class="sheet-body">${body}</div>`;
  root.append(backdrop, el);
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => {
    backdrop.classList.add('open');
    el.classList.add('open');
  });

  const doSave = async () => {
    if (!onSave) return closeSheet();
    const r = await onSave(el);
    if (r !== false) closeSheet();
  };
  // لوحة المفاتيح في iOS: نرفع الورقة فوقها ونقصّ ارتفاعها بحسب visualViewport
  const vv = window.visualViewport;
  const adjust = () => {
    if (!vv) return;
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    el.style.bottom = kb + 'px';
    el.style.maxHeight = Math.min(vv.height * 0.94, window.innerHeight * 0.92) + 'px';
  };
  if (vv) {
    vv.addEventListener('resize', adjust);
    vv.addEventListener('scroll', adjust);
    el._cleanup = () => {
      vv.removeEventListener('resize', adjust);
      vv.removeEventListener('scroll', adjust);
    };
  }
  el.addEventListener('focusin', (e) => {
    if (e.target.matches('input, textarea, select')) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350);
  });

  backdrop.addEventListener('click', closeSheet);
  el.querySelector('[data-sheet=cancel]').addEventListener('click', closeSheet);
  el.querySelector('[data-sheet=save]')?.addEventListener('click', doSave);
  el.querySelector('form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    doSave();
  });
  current = { el, backdrop };
  onMount?.(el);
  return el;
}

// ---------- مساعدات النماذج ----------
export const field = (label, inner) => `<label class="field"><span>${label}</span>${inner}</label>`;

export const select = (name, options, value) =>
  `<select name="${name}">${options
    .map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`)
    .join('')}</select>`;

export const toggle = (name, label, checked) =>
  `<label class="field toggle"><span>${label}</span><input type="checkbox" class="switch" name="${name}"${checked ? ' checked' : ''}></label>`;

export const formWrap = (inner) => `<form class="form" novalidate autocomplete="off">${inner}<button type="submit" class="sr-only" tabindex="-1">حفظ</button></form>`;

export const section = (inner, footer = '') =>
  `<div class="group">${inner}</div>${footer ? `<p class="footnote">${footer}</p>` : ''}`;

/** يُظهر العناصر ذات data-when="name" فقط حين يكون مربع name مفعّلًا */
export function bindConditional(root) {
  const form = root.querySelector('form') || root;
  const apply = () => {
    root.querySelectorAll('[data-when]').forEach((el) => {
      const box = form.elements[el.dataset.when];
      el.hidden = !(box && box.checked);
    });
  };
  form.addEventListener('change', apply);
  apply();
  return apply;
}
