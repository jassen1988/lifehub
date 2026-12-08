// تبويب «الرئيسية»: ملخص المهام + حلقة التقدم + المثبّتة + مهام اليوم + أهم الاحتياجات
import { state, todayTasks, remainingToday, urgentNeeds, upcomingGroups, undatedTasks, overdueTasks, pinnedItems, isPinnedOpen, backupStatus } from '../store.js';
import { PRIORITIES, NEED_CATS, IDEA_KINDS, ideaKind, ideaLabel } from '../models.js';
import { ui, icon, iconBox } from '../ui.js';
import { esc, todayStr, addDaysStr, fmtDayLong, fmtDayShort, num } from '../util.js';
import { priorityBadge, empty, ctxBadge, ring, pinButton } from './common.js';

export function taskRow(t, { today = todayStr(), move = false, showDue = false, pin = false } = {}) {
  const overdue = t.dueDate && t.dueDate < today && !t.isDone;
  const color = PRIORITIES[t.priority].color;
  const meta = [
    overdue ? `<span class="red">متأخرة منذ ${fmtDayShort(t.dueDate)}</span>` : '',
    showDue && t.dueDate && !overdue ? `<span>${icon('calendar')}${fmtDayShort(t.dueDate)}</span>` : '',
    t.recurrence ? `<span title="متكررة">${icon('repeat')}</span>` : '',
    t.context && !t.isDone ? ctxBadge(t.context) : '',
  ]
    .filter(Boolean)
    .join('');
  return `
  <div class="row ${t.isDone ? 'done' : ''} ${t.pinned && !t.isDone ? 'pinned' : ''}" data-act="edit-task" data-id="${t.id}">
    <button class="check ${t.isDone ? 'on' : ''}" style="--c:${color}" data-act="toggle-task" data-id="${t.id}" aria-label="${t.isDone ? 'إلغاء الإنجاز' : 'إنجاز'}">${t.isDone ? icon('check') : ''}</button>
    <div class="grow">
      <div class="title">${t.pinned && !t.isDone ? `<span class="pin-mark">${icon('pin')}</span>` : ''}${esc(t.title)}</div>
      ${meta ? `<div class="sub meta">${meta}</div>` : ''}
    </div>
    ${pin && !t.isDone ? pinButton('task', t) : ''}
    ${move ? `<button class="pill" data-act="to-today" data-id="${t.id}">لليوم</button>` : ''}
    ${!t.isDone ? priorityBadge(t.priority) : ''}
  </div>`;
}

/** صف مختصر لفكرة/حدث/مشروع (في قسم المثبّتة) */
export function ideaRow(i) {
  const k = IDEA_KINDS[ideaKind(i)];
  return `
  <div class="row pinned" data-act="edit-idea" data-id="${i.id}">
    ${iconBox(k.icon, k.color, 'sm')}
    <div class="grow"><div class="title"><span class="pin-mark">${icon('pin')}</span>${esc(i.title)}</div>
      <div class="sub meta"><span>${esc(ideaLabel(i))}</span>${i.date ? `<span>${icon('calendar')}${fmtDayShort(i.date)}</span>` : ''}</div></div>
  </div>`;
}

export const backupNudge = () => {
  const b = backupStatus();
  if (!b.due || b.snoozed) return '';
  const why = b.reason === 'edits' ? `لديك ${num(b.edits)} تعديلًا جديدًا منذ آخر نسخة احتياطية` : b.last ? `مرّت ${num(b.days)} يومًا على آخر نسخة احتياطية` : 'لم تأخذ نسخة احتياطية بعد';
  return `<div class="card nudge">
    <div class="hrow">${iconBox('shield', 'var(--orange)', 'sm')}<div class="grow"><b>${why}</b><div class="sub">بياناتك على هذا الجهاز فقط — احفظ نسخة في «الملفات».</div></div></div>
    <div class="btns"><button class="btn-s" data-act="export-json">${icon('upload')}نسخة الآن</button><button class="btn-s alt" data-act="snooze-backup">لاحقًا</button></div>
  </div>`;
};

export function renderToday() {
  if (ui.screen === 'upcoming') return renderUpcoming();

  const today = todayStr();
  const all = todayTasks();
  const doneCount = all.filter((t) => t.isDone).length;
  const lateCount = overdueTasks().length;
  const pins = pinnedItems();
  const list = all.filter((t) => !isPinnedOpen(t)); // المثبّتة تظهر في قسمها
  const needs = urgentNeeds(3);

  return `
  <div class="page-head">
    <h1>الرئيسية</h1>
    <button class="pill-btn" data-act="open-upcoming">${icon('calendar')}<span>القادمة</span></button>
  </div>

  <div class="card summary">
    <div class="date">${fmtDayLong(today)}</div>
    <div class="stats">
      ${ring(doneCount, all.length)}
      <div><small>المتبقي من مهام اليوم</small><b>${num(remainingToday())}</b><span class="of">من ${num(all.length)}</span></div>
      <div class="vr"></div>
      <div><small>المنجز</small><b>${num(doneCount)}</b></div>
    </div>
  </div>

  ${backupNudge()}
  ${lateCount ? `<button class="btn-s wide" data-act="move-overdue">${icon('corner-down-left')}نقل ${num(lateCount)} مهام متأخرة إلى اليوم</button>` : ''}

  ${
    pins.length
      ? `<h3 class="section-title icon-title">${iconBox('pin', 'var(--red)', 'xs')}عاجلة ومثبّتة</h3>
    <div class="list">${pins.map((p) => (p.type === 'task' ? taskRow(p.obj, { today, showDue: true }) : ideaRow(p.obj))).join('')}</div>`
      : ''
  }

  <h3 class="section-title">مهام اليوم</h3>
  ${
    list.length
      ? `<div class="list">${list.map((t) => taskRow(t, { today })).join('')}</div>`
      : empty('check-circle', 'لا مهام لليوم', 'اضغط + لإضافة مهمة جديدة', 'var(--green)')
  }

  <h3 class="section-title">أهم احتياجات المنزل</h3>
  ${
    needs.length
      ? `<div class="list">${needs
          .map(
            (n) => `
    <div class="row" data-act="open-needs">
      ${iconBox(NEED_CATS[n.category]?.icon || 'cart', NEED_CATS[n.category]?.color || 'var(--blue)', 'sm')}
      <div class="grow title">${esc(n.title)}</div>
      ${priorityBadge(n.urgency)}
    </div>`
          )
          .join('')}</div>`
      : empty('sparkles', 'لا احتياجات عاجلة', '', 'var(--orange)')
  }`;
}

function renderUpcoming() {
  const today = todayStr();
  const tomorrow = addDaysStr(today, 1);
  const groups = upcomingGroups();
  const undated = undatedTasks();

  const head = `
  <div class="page-head">
    <button class="back" data-act="close-screen">${icon('chev-r')}<span>الرئيسية</span></button>
    <h1>القادمة</h1>
  </div>`;

  if (!groups.length && !undated.length) {
    return head + empty('calendar-plus', 'لا مهام قادمة', 'المهام ذات التواريخ المستقبلية ستظهر هنا');
  }

  const days = groups
    .map(
      (g) => `
    <h3 class="section-title">${g.day === tomorrow ? 'غدًا — ' : ''}${fmtDayLong(g.day)}</h3>
    <div class="list">${g.tasks.map((t) => taskRow(t, { today })).join('')}</div>`
    )
    .join('');

  const und = undated.length
    ? `<h3 class="section-title">بدون تاريخ</h3>
       <button class="btn-s wide" data-act="move-undated">${icon('corner-down-left')}نقل كل المهام بلا تاريخ إلى اليوم</button>
       <div class="list">${undated.map((t) => taskRow(t, { today, move: true })).join('')}</div>
       <p class="footnote">اضغط «لليوم» لنقل المهمة إلى اليوم.</p>`
    : '';

  return head + days + und;
}
