import { esc, toDateStr } from '../util.js';
import { PRIORITIES, CONTEXTS } from '../models.js';
import { iconBox, icon } from '../ui.js';

export const badge = (text, color) => `<span class="badge" style="--c:${color}">${esc(text)}</span>`;
export const priorityBadge = (p) => badge(PRIORITIES[p]?.title ?? '', PRIORITIES[p]?.color ?? 'var(--gray)');

export const empty = (iconName, title, desc = '', color = 'var(--blue)') =>
  `<div class="empty"><div class="e">${iconBox(iconName, color, 'lg')}</div><b>${esc(title)}</b>${desc ? `<p>${esc(desc)}</p>` : ''}</div>`;

export const ctxBadge = (key) => {
  const c = CONTEXTS[key];
  return c ? `<span class="badge ctx" style="--c:${c.color}">${icon(c.icon)}${esc(c.title)}</span>` : '';
};

export const msToDateStr = (ms) => toDateStr(new Date(ms));
