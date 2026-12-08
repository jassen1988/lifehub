// عناصر واجهة مشتركة: الأيقونات، التوست، الأوراق السفلية، مساعدات النماذج
import { esc, monthKey, todayStr } from './util.js';

export const ui = {
  tab: 'today',
  screen: null, // 'upcoming'
  financeSeg: 'expenses',
  taskFilter: 'all', // all | task | idea | event | project | goal
  ideaStatus: null,
  ideaTag: null,
  reportMonth: monthKey(todayStr()), // شهر التقارير في المالية
  incomeSource: null, // تصفية سجل الدخل حسب المصدر
  loanDir: 'all', // تصفية الديون: all | لي | عليّ
  doneOpen: false, // قسم «ما أنجزتُه اليوم» مطوي افتراضيًا
  reportCat: null, // تصفية سجل الشهر حسب التصنيف
};

const ICONS = {
  // التبويبات والتنقل
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1"/>',
  pie: '<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  'calendar-plus': '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
  'chev-r': '<path d="M9 5l7 7-7 7"/>',
  'chev-l': '<path d="M15 5l-7 7 7 7"/>',
  // أفعال
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/><path d="M9 7V4h6v3"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  'corner-down-left': '<path d="M20 4v7a4 4 0 0 1-4 4H4"/><path d="M9 10l-5 5 5 5"/>',
  'arrow-up-right': '<path d="M7 17L17 7M8 7h9v9"/>',
  'arrow-down-right': '<path d="M7 7l10 10M17 8v9H8"/>',
  // أمان وتنبيه
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  back: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="M14 9l4 6M18 9l-4 6"/>',
  faceid: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 10v1M15 10v1M12 10v3h-1M9 16c1.5 1.3 4.5 1.3 6 0"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  bell: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  // فئات
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.1a2 2 0 0 0 2-1.5L21 8H6"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><path d="M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  basket: '<path d="M15 11l-1 9M19 11l-4-7M2 11h20"/><path d="M3.5 11l1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4M4.5 15.5h15"/><path d="M5 11l4-7M9 11l1 9"/>',
  sofa: '<path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3"/><path d="M2 16a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M4 18v2M20 18v2M12 4v9"/>',
  hammer: '<path d="M15 12l-8.373 8.373a1 1 0 1 1-3-3L12 9M18 15l4-4"/><path d="M21.5 11.5l-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  briefcase: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect x="2" y="6" width="20" height="14" rx="2"/>',
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  // حالات فارغة
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  sparkles: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  'credit-card': '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6 15h4"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  'chev-d': '<path d="M5 9l7 7 7-7"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  loan: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
};

/** أيقونة داخل حاوية دائرية بخلفية شفافة بلون خفيف */
export const iconBox = (name, color = 'var(--blue)', size = 'md') =>
  `<span class="ibox ${size}" style="--c:${color}">${icon(name)}</span>`;

export const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

// ---------- Toast ----------
let toastTimer = null;
export function toast(msg, ms = 3200, action = null) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('has-action', !!action);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-act';
    b.innerHTML = `${icon('undo')}${esc(action.label)}`;
    b.addEventListener('click', async () => {
      el.classList.remove('show');
      clearTimeout(toastTimer);
      await action.fn();
    });
    el.append(b);
  }
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** شريط تراجع سريع (٦ ثوانٍ) يستعيد الحالة السابقة */
export const undoToast = (msg, fn) => toast(msg, 6000, { label: 'تراجع', fn });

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

/** منتقي بالشرائح: يخزّن القيمة في input مخفي باسم name. entries: [key,label,icon?,color?] */
export const picker = (name, entries, value) =>
  `<div class="catpick"><input type="hidden" name="${name}" value="${esc(value ?? '')}">${entries
    .map(
      ([k, l, ic, col]) =>
        `<button type="button" class="chip ${String(k) === String(value) ? 'on' : ''}" data-v="${esc(k)}"${col ? ` style="--c:${col}"` : ''}>${ic ? icon(ic) : ''}${esc(l)}</button>`
    )
    .join('')}</div>`;

// تفويض واحد لكل المنتقيات داخل الأوراق
if (typeof document !== 'undefined')
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.catpick button');
    if (!b) return;
    const w = b.closest('.catpick');
    const input = w.querySelector('input[type=hidden]');
    input.value = b.dataset.v;
    w.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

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
