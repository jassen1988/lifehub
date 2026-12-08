// تبويب «المهام»: كل المهام + الأفكار والأحداث والمشاريع والأهداف في مكان واحد
import { state, allTags, overallProgress } from '../store.js';
import { IDEA_STATUS, IDEA_KINDS, ideaKind, ideaLabel, hasSteps, stepProgress } from '../models.js';
import { ui, icon, iconBox } from '../ui.js';
import { esc, fmtDayShort, num } from '../util.js';
import { badge, empty, msToDateStr, pinButton, ring } from './common.js';
import { taskRow, focusCard } from './today.js';

const FILTERS = [
  ['all', 'الكل'],
  ['task', 'المهام'],
  ['idea', 'الأفكار'],
  ['event', 'الأحداث'],
  ['project', 'المشاريع'],
  ['goal', 'الأهداف'],
];

const byDue = (a, b) =>
  Number(!!b.pinned) - Number(!!a.pinned) ||
  (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
  b.priority - a.priority ||
  a.createdAt - b.createdAt;

/** سطر «آخر خطوة»: أين توقف العمل. اضغطه للتعديل السريع */
function lastStepLine(i, kind) {
  if (i.lastStep)
    return `<button class="laststep" data-act="edit-laststep" data-id="${i.id}" aria-label="تعديل آخر خطوة">${icon('flag')}<span class="grow"><small>آخر خطوة${i.lastStepAt ? ' · ' + fmtDayShort(msToDateStr(i.lastStepAt)) : ''}</small>${esc(i.lastStep)}</span>${icon('edit')}</button>`;
  if (kind === 'event' || i.convertedAt) return '';
  return `<button class="laststep empty" data-act="edit-laststep" data-id="${i.id}">${icon('plus')}<span>أضف «آخر خطوة»</span></button>`;
}

function ideaCard(i) {
  const kind = ideaKind(i);
  const k = IDEA_KINDS[kind];
  const sp = stepProgress(i);
  const steps = hasSteps(kind) || sp.total ? i.steps || [] : [];
  const stepsHtml = steps.length
    ? `<div class="stepbar"><div class="between"><small class="muted">التقدم</small><b>${num(sp.done)}/${num(sp.total)}</b></div>
        <div class="progress" style="--c:${k.color}"><i style="width:${sp.pct}%"></i></div></div>
       <div class="steps">${steps
         .map(
           (s) => `<button class="step ${s.done ? 'on' : ''}" data-act="toggle-step" data-id="${i.id}" data-step="${s.id}"><span class="box">${s.done ? icon('check') : ''}</span><span>${esc(s.title)}</span></button>`
         )
         .join('')}</div>`
    : '';
  return `
    <div class="card idea ${i.pinned ? 'pinned' : ''}" data-act="edit-idea" data-id="${i.id}">
      <div class="top">
        ${iconBox(k.icon, k.color, 'sm')}
        <div class="grow"><h3>${i.pinned ? `<span class="pin-mark">${icon('pin')}</span>` : ''}${esc(i.title)}</h3>
          <div class="sub meta"><span style="color:${k.color}">${esc(ideaLabel(i))}</span>${i.date ? `<span>${icon('calendar')}${fmtDayShort(i.date)}</span>` : ''}</div></div>
        ${pinButton('idea', i)}
      </div>
      ${i.notes ? `<p class="notes">${esc(i.notes)}</p>` : ''}
      ${lastStepLine(i, kind)}
      ${stepsHtml}
      <div class="tags">${badge(IDEA_STATUS[i.status]?.title || '', IDEA_STATUS[i.status]?.color || 'var(--gray)')}${(i.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>
      <div class="foot">
        ${
          i.convertedAt
            ? `<span class="ok ico-line">${icon('check-circle')}تم التحويل إلى مهمة</span>`
            : `<div class="btns">
                <button class="btn-s" data-act="convert-idea" data-id="${i.id}" data-today="1">${icon('corner-down-left')}مهمة اليوم</button>
                <button class="btn-s alt" data-act="convert-idea" data-id="${i.id}">${icon('list')}إلى المهام</button>
              </div>`
        }
        <small class="muted">${fmtDayShort(msToDateStr(i.createdAt))}</small>
      </div>
    </div>`;
}

export function renderTasks() {
  const f = ui.taskFilter;
  const isIdeaFilter = !['all', 'task'].includes(f);
  const prog = overallProgress();
  const count = (k) => (k === 'all' ? prog.total + state.ideas.length : k === 'task' ? prog.total : state.ideas.filter((i) => ideaKind(i) === k).length);
  const chips = FILTERS.map(
    ([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="task-filter" data-v="${k}">${l}<small>${num(count(k))}</small></button>`
  ).join('');

  const tags = isIdeaFilter ? allTags() : [];
  const chip = (act, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}">${esc(label)}</button>`;
  const sub = isIdeaFilter
    ? `<div class="chips">${[chip('idea-status', '', 'كل الحالات', !ui.ideaStatus), ...Object.entries(IDEA_STATUS).map(([k, s]) => chip('idea-status', k, s.title, ui.ideaStatus === k))].join('')}</div>
       ${tags.length ? `<div class="chips">${tags.map((t) => chip('idea-tag', t, '#' + t, ui.ideaTag === t)).join('')}</div>` : ''}`
    : '';

  // --- المهام
  const open = state.tasks.filter((t) => !t.isDone).sort(byDue);
  const done = state.tasks.filter((t) => t.isDone).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
  // --- الأفكار وما يشبهها
  const ideas = state.ideas
    .filter((i) => (f === 'all' || ideaKind(i) === f) && (!ui.ideaStatus || i.status === ui.ideaStatus) && (!ui.ideaTag || (i.tags || []).includes(ui.ideaTag)))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Number(!!a.convertedAt) - Number(!!b.convertedAt) || (a.kind === 'event' && b.kind === 'event' ? (a.date || '9999').localeCompare(b.date || '9999') : 0) || b.createdAt - a.createdAt);

  const parts = [];
  if (f === 'all' || f === 'task') {
    parts.push(
      open.length
        ? `<h3 class="section-title">المهام المفتوحة <small>${num(open.length)}</small></h3><div class="list">${open.map((t) => taskRow(t, { showDue: true, pin: true, focus: true })).join('')}</div>`
        : f === 'task'
          ? empty('check-circle', 'لا مهام مفتوحة', 'اضغط + لإضافة مهمة', 'var(--green)')
          : ''
    );
  }
  if (f !== 'task') {
    parts.push(
      ideas.length
        ? `<h3 class="section-title">${f === 'all' ? 'الأفكار والأحداث والمشاريع' : IDEA_KINDS[f].title + ' '}<small>${num(ideas.length)}</small></h3>${ideas.map(ideaCard).join('')}`
        : f === 'all'
          ? ''
          : empty(IDEA_KINDS[f].icon, `لا ${IDEA_KINDS[f].title === 'فكرة' ? 'أفكار' : IDEA_KINDS[f].title === 'حدث' ? 'أحداث' : IDEA_KINDS[f].title === 'مشروع' ? 'مشاريع' : 'أهداف'} هنا`, 'اضغط + للإضافة', IDEA_KINDS[f].color)
    );
  }
  if ((f === 'all' || f === 'task') && done.length) {
    parts.push(`<h3 class="section-title">المنجزة <small>${num(done.length)}</small></h3><div class="list">${done.slice(0, 20).map((t) => taskRow(t, { showDue: false })).join('')}</div>${done.length > 20 ? `<p class="footnote">يظهر آخر ٢٠ من ${num(done.length)} مهمة منجزة.</p>` : ''}`);
  }
  if (f === 'all' && !prog.total && !state.ideas.length) parts.push(empty('list', 'لا عناصر بعد', 'أضف مهمة أو فكرة بزر +'));

  return `
  <div class="page-head"><h1>المهام</h1></div>
  <div class="card summary progress-card">
    <div class="date">نسبة الإنجاز الكلية</div>
    <div class="stats">
      ${ring(prog.done, prog.total)}
      <div><small>أُنجز</small><b>${num(prog.done)}</b><span class="of">من ${num(prog.total)} مهمة</span></div>
      <div class="vr"></div>
      <div><small>متبقية</small><b>${num(prog.open)}</b></div>
    </div>
  </div>
  ${focusCard()}
  <div class="chips tabs">${chips}</div>
  ${sub}
  ${parts.join('')}`;
}
