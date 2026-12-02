import { esc, toDateStr } from '../util.js';
import { PRIORITIES } from '../models.js';

export const badge = (text, color) => `<span class="badge" style="--c:${color}">${esc(text)}</span>`;
export const priorityBadge = (p) => badge(PRIORITIES[p]?.title ?? '', PRIORITIES[p]?.color ?? 'var(--gray)');

export const empty = (emoji, title, desc = '') =>
  `<div class="empty"><div class="e">${emoji}</div><b>${esc(title)}</b>${desc ? `<p>${esc(desc)}</p>` : ''}</div>`;

export const msToDateStr = (ms) => toDateStr(new Date(ms));
