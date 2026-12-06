import { state, todayTasks, remainingToday, spendToday, urgentNeeds, upcomingGroups, undatedTasks, inContext, overdueTasks } from '../store.js';
import { PRIORITIES, NEED_CATS, CONTEXTS } from '../models.js';
import { ui, icon, iconBox } from '../ui.js';
import { esc, todayStr, addDaysStr, fmtDayLong, fmtDayShort, money, num } from '../util.js';
import { priorityBadge, empty, ctxBadge } from './common.js';

export function taskRow(t, { today = todayStr(), move = false } = {}) {
  const overdue = t.dueDate && t.dueDate < today && !t.isDone;
  const color = PRIORITIES[t.priority].color;
  return `
  <div class="row ${t.isDone ? 'done' : ''}" data-act="edit-task" data-id="${t.id}">
    <button class="check ${t.isDone ? 'on' : ''}" style="--c:${color}" data-act="toggle-task" data-id="${t.id}" aria-label="${t.isDone ? 'إلغاء الإنجاز' : 'إنجاز'}">${t.isDone ? icon('check') : ''}</button>
    <div class="grow">
      <div class="title">${esc(t.title)}</div>
      ${overdue ? `<div class="sub red">متأخرة منذ ${fmtDayShort(t.dueDate)}</div>` : ''}
      ${t.context && !t.isDone ? `<div class="sub">${ctxBadge(t.context)}</div>` : ''}
    </div>
    ${t.recurrence ? `<span class="muted" title="متكررة">${icon('repeat')}</span>` : ''}
    ${move ? `<button class="pill" data-act="to-today" data-id="${t.id}">لليوم</button>` : ''}
    ${!t.isDone ? priorityBadge(t.priority) : ''}
  </div>`;
}

export function contextChips() {
  const chip = (v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="task-ctx" data-v="${v}">${label}</button>`;
  return `<div class="chips">${chip('', 'الكل', !ui.taskContext)}${Object.entries(CONTEXTS)
    .map(([k, c]) => chip(k, `${icon(c.icon)}${c.title}`, ui.taskContext === k))
    .join('')}</div>`;
}

function ring(done, total) {
  const R = 26;
  const C = 2 * Math.PI * R;
  const ratio = total ? done / total : 0;
  return `<div class="ring" role="img" aria-label="أُنجز ${done} من ${total}">
    <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="ring-bg"/>
      <circle cx="32" cy="32" r="${R}" class="ring-fg" stroke-dasharray="${(ratio * C).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 32 32)"/></svg>
    <span>${num(Math.round(ratio * 100))}٪</span></div>`;
}

export function renderToday() {
  if (ui.screen === 'upcoming') return renderUpcoming();

  const today = todayStr();
  const all = todayTasks();
  const tasks = inContext(all, ui.taskContext);
  const doneCount = all.filter((t) => t.isDone).length;
  const lateCount = inContext(overdueTasks(), ui.taskContext).length;
  const needs = urgentNeeds(3);
  const base = state.settings.baseCurrency;

  return `
  <div class="page-head">
    <h1>اليوم</h1>
    <button class="pill-btn" data-act="open-upcoming">${icon('calendar')}<span>القادمة</span></button>
  </div>

  <div class="card summary">
    <div class="date">${fmtDayLong(today)}</div>
    <div class="stats">
      ${ring(doneCount, all.length)}
      <div><small>المتبقي من المهام</small><b>${num(remainingToday())}</b><span class="of">من ${num(all.length)}</span></div>
      <div class="vr"></div>
      <div><small>مصروف اليوم</small><b>${money(spendToday(), base)}</b></div>
    </div>
  </div>

  ${contextChips()}
  ${lateCount ? `<button class="btn-s wide" data-act="move-overdue">${icon('corner-down-left')}نقل ${num(lateCount)} مهام متأخرة إلى اليوم</button>` : ''}

  <h3 class="section-title">مهام اليوم</h3>
  ${tasks.length ? `<div class="list">${tasks.map((t) => taskRow(t, { today })).join('')}</div>` : empty('check-circle', 'لا مهام لليوم', ui.taskContext ? 'لا مهام في هذا السياق' : 'اضغط + لإضافة مهمة جديدة', 'var(--green)')}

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
  const groups = upcomingGroups().map((g) => ({ ...g, tasks: inContext(g.tasks, ui.taskContext) })).filter((g) => g.tasks.length);
  const undated = inContext(undatedTasks(), ui.taskContext);

  const head = `
  <div class="page-head">
    <button class="back" data-act="close-screen">${icon('chev-r')}<span>اليوم</span></button>
    <h1>القادمة</h1>
  </div>`;

  if (!groups.length && !undated.length) {
    return head + contextChips() + empty('calendar-plus', 'لا مهام قادمة', 'المهام ذات التواريخ المستقبلية ستظهر هنا');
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

  return head + contextChips() + days + und;
}
