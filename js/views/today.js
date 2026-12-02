import { state, todayTasks, remainingToday, spendToday, urgentNeeds, upcomingGroups, undatedTasks } from '../store.js';
import { PRIORITIES, NEED_CATS } from '../models.js';
import { ui, icon } from '../ui.js';
import { esc, todayStr, addDaysStr, fmtDayLong, fmtDayShort, money, num } from '../util.js';
import { priorityBadge, empty } from './common.js';

export function taskRow(t, { today = todayStr(), move = false } = {}) {
  const overdue = t.dueDate && t.dueDate < today && !t.isDone;
  const color = PRIORITIES[t.priority].color;
  return `
  <div class="row ${t.isDone ? 'done' : ''}" data-act="edit-task" data-id="${t.id}">
    <button class="check ${t.isDone ? 'on' : ''}" style="--c:${color}" data-act="toggle-task" data-id="${t.id}" aria-label="${t.isDone ? 'إلغاء الإنجاز' : 'إنجاز'}">${t.isDone ? icon('check') : ''}</button>
    <div class="grow">
      <div class="title">${esc(t.title)}</div>
      ${overdue ? `<div class="sub red">متأخرة منذ ${fmtDayShort(t.dueDate)}</div>` : ''}
    </div>
    ${t.recurrence ? `<span class="muted" title="متكررة">${icon('repeat')}</span>` : ''}
    ${move ? `<button class="pill" data-act="to-today" data-id="${t.id}">لليوم</button>` : ''}
    ${!t.isDone ? priorityBadge(t.priority) : ''}
  </div>`;
}

export function renderToday() {
  if (ui.screen === 'upcoming') return renderUpcoming();

  const today = todayStr();
  const tasks = todayTasks();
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
      <div><small>المتبقي من المهام</small><b>${num(remainingToday())}</b></div>
      <div class="vr"></div>
      <div><small>مصروف اليوم</small><b>${money(spendToday(), base)}</b></div>
    </div>
  </div>

  <h3 class="section-title">مهام اليوم</h3>
  ${tasks.length ? `<div class="list">${tasks.map((t) => taskRow(t, { today })).join('')}</div>` : empty('✅', 'لا مهام لليوم', 'اضغط + لإضافة مهمة جديدة')}

  <h3 class="section-title">أهم احتياجات المنزل</h3>
  ${
    needs.length
      ? `<div class="list">${needs
          .map(
            (n) => `
    <div class="row" data-act="open-needs">
      <span class="emoji">${NEED_CATS[n.category]?.emoji || '🛒'}</span>
      <div class="grow title">${esc(n.title)}</div>
      ${priorityBadge(n.urgency)}
    </div>`
          )
          .join('')}</div>`
      : empty('🎉', 'لا احتياجات عاجلة')
  }`;
}

function renderUpcoming() {
  const today = todayStr();
  const tomorrow = addDaysStr(today, 1);
  const groups = upcomingGroups();
  const undated = undatedTasks();

  const head = `
  <div class="page-head">
    <button class="back" data-act="close-screen">${icon('chev-r')}<span>اليوم</span></button>
    <h1>القادمة</h1>
  </div>`;

  if (!groups.length && !undated.length) {
    return head + empty('📅', 'لا مهام قادمة', 'المهام ذات التواريخ المستقبلية ستظهر هنا');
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
       <div class="list">${undated.map((t) => taskRow(t, { today, move: true })).join('')}</div>
       <p class="footnote">اضغط «لليوم» لنقل المهمة إلى اليوم.</p>`
    : '';

  return head + days + und;
}
