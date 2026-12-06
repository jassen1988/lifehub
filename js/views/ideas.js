import { state, allTags } from '../store.js';
import { IDEA_STATUS } from '../models.js';
import { ui, icon } from '../ui.js';
import { esc, fmtDayShort } from '../util.js';
import { badge, empty, msToDateStr } from './common.js';

export function renderIdeas() {
  const tags = allTags();
  const list = state.ideas
    .filter((i) => (!ui.ideaStatus || i.status === ui.ideaStatus) && (!ui.ideaTag || i.tags.includes(ui.ideaTag)))
    .sort((a, b) => b.createdAt - a.createdAt);

  const chip = (act, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}">${esc(label)}</button>`;

  const statusChips = [
    chip('idea-status', '', 'الكل', !ui.ideaStatus),
    ...Object.entries(IDEA_STATUS).map(([k, s]) => chip('idea-status', k, s.title, ui.ideaStatus === k)),
  ].join('');
  const tagChips = tags.length
    ? `<div class="chips">${tags.map((t) => chip('idea-tag', t, '#' + t, ui.ideaTag === t)).join('')}</div>`
    : '';

  const cards = list
    .map(
      (i) => `
    <div class="card idea" data-act="edit-idea" data-id="${i.id}">
      <div class="top"><h3>${esc(i.title)}</h3>${badge(IDEA_STATUS[i.status]?.title || '', IDEA_STATUS[i.status]?.color || 'var(--gray)')}</div>
      ${i.notes ? `<p class="notes">${esc(i.notes)}</p>` : ''}
      ${i.tags.length ? `<div class="tags">${i.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}</div>` : ''}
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
    </div>`
    )
    .join('');

  return `
  <div class="page-head"><h1>خزنة الأفكار</h1></div>
  <div class="chips">${statusChips}</div>
  ${tagChips}
  ${list.length ? cards : empty('bulb', 'لا أفكار هنا', 'سجّل فكرتك قبل أن تضيع', 'var(--orange)')}`;
}
