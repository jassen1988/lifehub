// أدوات عامة: التواريخ (محلية، نصية YYYY-MM-DD)، العملات، الهروب من HTML

export const LOCALE = 'ar-LY-u-nu-latn'; // عربي بأرقام لاتينية
const pad = (n) => String(n).padStart(2, '0');

export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => toDateStr(new Date());
export const parseDateStr = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDaysStr = (s, n) => {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};
/** إزاحة بالأشهر مع تقليم اليوم لآخر الشهر (31 يناير + شهر = 28 فبراير) */
export const addMonthsStr = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1);
  const dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  t.setDate(Math.min(d, dim));
  return toDateStr(t);
};

export const monthKey = (s) => s.slice(0, 7);
export const addMonthsKey = (key, n) => {
  const [y, m] = key.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;
};

const fmt = (opts) => new Intl.DateTimeFormat(LOCALE, opts);
const F_LONG = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const F_SHORT = fmt({ day: 'numeric', month: 'short' });
const F_MONTH = fmt({ month: 'long', year: 'numeric' });
const F_MONTH_SHORT = fmt({ month: 'short' });
export const fmtDayLong = (s) => F_LONG.format(parseDateStr(s));
export const fmtDayShort = (s) => F_SHORT.format(parseDateStr(s));
export const fmtMonth = (key) => F_MONTH.format(parseDateStr(key + '-01'));
export const fmtMonthShort = (key) => F_MONTH_SHORT.format(parseDateStr(key + '-01'));

/** قيمة حقل datetime-local من ميلي ثانية محلية */
export const msToLocalInput = (ms) => {
  const d = new Date(ms);
  return `${toDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const localInputToMs = (v) => (v ? new Date(v).getTime() : null);

export function money(v, code) {
  try {
    return new Intl.NumberFormat(LOCALE, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(v);
  } catch {
    return `${v} ${code}`;
  }
}
export const num = (v, max = 0) =>
  new Intl.NumberFormat(LOCALE, { maximumFractionDigits: max }).format(v);

/** يقبل الأرقام العربية الهندية والفارسية والفاصلة العربية */
export function parseAmount(text) {
  const map = {};
  [...'٠١٢٣٤٥٦٧٨٩'].forEach((c, i) => (map[c] = String(i)));
  [...'۰۱۲۳۴۵۶۷۸۹'].forEach((c, i) => (map[c] = String(i)));
  const s = [...String(text ?? '')]
    .map((c) => map[c] ?? c)
    .join('')
    .replace(/٫/g, '.')
    .replace(/٬/g, '')
    .replace(/,/g, '.')
    .trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
