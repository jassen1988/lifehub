// التذكيرات.
// ملاحظة جوهرية: iOS لا يدعم جدولة إشعارات محلية من الويب بينما التطبيق مغلق
// (لا Notification Triggers، والإشعار الخلفي يتطلب خادم Web Push).
// لذلك: (1) نطلق التذكير أثناء فتح التطبيق، و(2) نتيح تصدير التذكير إلى تقويم iPhone
// (ملف .ics مع تنبيه) وهذا يعمل في الخلفية بشكل موثوق.
import { state, save } from './store.js';
import { toast } from './ui.js';
import { toDateStr, parseDateStr, addDaysStr } from './util.js';

const pad = (n) => String(n).padStart(2, '0');

export const supported = () => 'Notification' in window;
export const permission = () => (supported() ? Notification.permission : 'unsupported');
export const isStandalone = () =>
  window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

export async function requestPermission() {
  if (!supported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

async function showSystemNotification(title, body, tag) {
  try {
    if (!supported() || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg) return false;
    await reg.showNotification(title, { body, tag, lang: 'ar', dir: 'rtl', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
    return true;
  } catch {
    return false;
  }
}

/** يطلق تذكيرات المهام المستحقة التي لم تُطلق بعد */
export function checkDue() {
  const now = Date.now();
  for (const t of state.tasks) {
    if (t.isDone || !t.reminderAt || t.reminderAt > now || t.firedFor === t.reminderAt) continue;
    t.firedFor = t.reminderAt;
    save('task', t);
    showSystemNotification('تذكير بمهمة', t.title, t.id);
    if (document.visibilityState === 'visible') toast(`⏰ ${t.title}`, 6000);
  }
}

export function startScheduler() {
  checkDue();
  setInterval(checkDue, 20000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkDue();
  });
}

// ---------- تصدير إلى التقويم (.ics) ----------
const icsEsc = (s) =>
  String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsLocal = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
};
const icsDay = (s) => s.replace(/-/g, '');
const RRULE = ['', 'FREQ=DAILY', 'FREQ=WEEKLY', 'FREQ=MONTHLY'];

/** يبني حدث تقويم لمهمة (بتنبيه). يرجع null إن لم يكن للمهمة تذكير ولا تاريخ */
export function taskToICS(t) {
  if (!t.reminderAt && !t.dueDate) return null;
  const stamp = icsLocal(Date.now());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LifeHub//AR//', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT'];
  lines.push(`UID:${t.id}@lifehub.local`, `DTSTAMP:${stamp}`);
  if (t.reminderAt) {
    lines.push(`DTSTART:${icsLocal(t.reminderAt)}`, `DTEND:${icsLocal(t.reminderAt + 15 * 60000)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${icsDay(t.dueDate)}`, `DTEND;VALUE=DATE:${icsDay(addDaysStr(t.dueDate, 1))}`);
  }
  lines.push(`SUMMARY:${icsEsc(t.title)}`);
  if (t.notes) lines.push(`DESCRIPTION:${icsEsc(t.notes)}`);
  if (RRULE[t.recurrence]) lines.push(`RRULE:${RRULE[t.recurrence]}`);
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(t.title)}`, t.reminderAt ? 'TRIGGER:PT0S' : 'TRIGGER:PT9H', 'END:VALARM');
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}

// مرجع للاستخدام في الاختبارات
export const _internals = { icsLocal, toDateStr, parseDateStr };
