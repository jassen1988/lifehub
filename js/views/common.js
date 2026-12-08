import { esc, toDateStr, num } from '../util.js';
import { PRIORITIES, CONTEXTS } from '../models.js';
import { iconBox, icon } from '../ui.js';

export const badge = (text, color) => `<span class="badge" style="--c:${color}">${esc(text)}</span>`;
export const priorityBadge = (p) => badge(PRIORITIES[p]?.title ?? '', PRIORITIES[p]?.color ?? 'var(--gray)');

export const empty = (iconName, title, desc = '', color = 'var(--blue)') =>
  `<div class="empty"><div class="e">${iconBox(iconName, color, 'lg')}</div><b>${esc(title)}</b>${desc ? `<p>${esc(desc)}</p>` : ''}</div>`;

/** السياق وصف/وسم تعريفي فقط (ليس فلتر) */
export const ctxBadge = (key) => {
  const c = CONTEXTS[key];
  return c ? `<span class="badge ctx" style="--c:${c.color}">${icon(c.icon)}${esc(c.title)}</span>` : '';
};

export const pinButton = (kind, obj) =>
  `<button class="pin-btn ${obj.pinned ? 'on' : ''}" data-act="toggle-pin" data-kind="${kind}" data-id="${obj.id}" aria-label="${obj.pinned ? 'إلغاء التثبيت' : 'تثبيت كعاجل'}" aria-pressed="${!!obj.pinned}">${icon('pin')}</button>`;

/** زر «تركيز نشط» (مهمة واحدة فقط) */
export const focusButton = (t) =>
  `<button class="focus-btn ${t.focused ? 'on' : ''}" data-act="toggle-focus" data-id="${t.id}" aria-label="${t.focused ? 'إلغاء التركيز' : 'تركيز نشط على هذه المهمة'}" aria-pressed="${!!t.focused}">${icon('target')}</button>`;

/** حلقة تقدم SVG (أبيض على أزرق داكن عند وضعها داخل .summary) */
export function ring(done, total, label = 'أُنجز') {
  const R = 26;
  const C = 2 * Math.PI * R;
  const ratio = total ? done / total : 0;
  return `<div class="ring" role="img" aria-label="${label} ${done} من ${total}">
    <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="ring-bg"/>
      <circle cx="32" cy="32" r="${R}" class="ring-fg" stroke-dasharray="${(ratio * C).toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 32 32)"/></svg>
    <span>${num(Math.round(ratio * 100))}٪</span></div>`;
}

export const msToDateStr = (ms) => toDateStr(new Date(ms));
