import { state, expensesInMonth, sumBase } from '../store.js';
import { EXPENSE_CATS, NEED_CATS, PRIORITIES } from '../models.js';
import { ui } from '../ui.js';
import { esc, todayStr, monthKey, fmtDayShort, money, num } from '../util.js';
import { priorityBadge, empty } from './common.js';

export function renderFinance() {
  const seg = (v, l) => `<button class="${ui.financeSeg === v ? 'on' : ''}" data-act="fin-seg" data-v="${v}">${l}</button>`;
  return `
  <div class="page-head"><h1>المالية والاحتياجات</h1></div>
  <div class="seg wide">${seg('expenses', 'المصروفات')}${seg('needs', 'قائمة الاحتياجات')}</div>
  ${ui.financeSeg === 'expenses' ? renderExpenses() : renderNeeds()}`;
}

function budgetCard(spent, budget, base) {
  const ratio = budget > 0 ? spent / budget : 0;
  const tint = ratio >= 1 ? 'var(--red)' : ratio >= 0.8 ? 'var(--orange)' : 'var(--green)';
  if (budget <= 0) {
    return `<div class="card">
      <div class="between"><b>ميزانية الشهر</b></div>
      <p class="footnote">لم تُحدَّد ميزانية بعد — اضبطها من تبويب التحليلات.</p>
      <b>المصروف حتى الآن: ${money(spent, base)}</b></div>`;
  }
  return `<div class="card">
    <div class="between"><b>ميزانية الشهر</b><b style="color:${tint}">${num(Math.min(ratio, 9.99) * 100)}٪</b></div>
    <div class="progress"><i style="width:${Math.min(ratio, 1) * 100}%;background:${tint}"></i></div>
    <div class="between">
      <div><small class="muted">المصروف</small><div><b>${money(spent, base)}</b></div></div>
      <div class="end"><small class="muted">${budget >= spent ? 'المتبقي' : 'تجاوز بـ'}</small>
        <div><b style="color:${budget >= spent ? 'inherit' : 'var(--red)'}">${money(Math.abs(budget - spent), base)}</b></div></div>
    </div></div>`;
}

function renderExpenses() {
  const base = state.settings.baseCurrency;
  const list = expensesInMonth(monthKey(todayStr())).sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.createdAt - a.createdAt);
  const rows = list
    .map((e) => {
      const cat = EXPENSE_CATS[e.category] || EXPENSE_CATS.home;
      return `
    <div class="row" data-act="edit-expense" data-id="${e.id}">
      <span class="cat" style="background:${cat.color}">${cat.emoji}</span>
      <div class="grow"><div class="title">${esc(e.title)}</div><div class="sub">${cat.title} • ${fmtDayShort(e.date)}</div></div>
      <div class="end"><b>${money(e.amount, e.currency)}</b>${e.currency !== base ? `<div class="sub">≈ ${money(e.amount * e.rateToBase, base)}</div>` : ''}</div>
    </div>`;
    })
    .join('');
  return `
  ${budgetCard(sumBase(list), state.settings.monthlyBudget, base)}
  <h3 class="section-title">مصروفات هذا الشهر</h3>
  ${list.length ? `<div class="list">${rows}</div>` : empty('💳', 'لا مصروفات بعد', 'اضغط + لتسجيل أول مصروف')}`;
}

function renderNeeds() {
  if (!state.needs.length) return empty('🛒', 'القائمة فارغة', 'أضف ما تحتاجه عبر زر +');
  return Object.entries(NEED_CATS)
    .map(([key, cat]) => {
      const items = state.needs
        .filter((n) => n.category === key)
        .sort((a, b) => Number(a.isBought) - Number(b.isBought) || b.urgency - a.urgency || a.createdAt - b.createdAt);
      if (!items.length) return '';
      return `
      <h3 class="section-title">${cat.emoji} ${cat.title}</h3>
      <div class="list">${items
        .map(
          (n) => `
        <div class="row ${n.isBought ? 'done' : ''}" data-act="edit-need" data-id="${n.id}">
          <button class="check ${n.isBought ? 'on' : ''}" style="--c:${PRIORITIES[n.urgency].color}" data-act="toggle-need" data-id="${n.id}" aria-label="${n.isBought ? 'إلغاء الشراء' : 'تم الشراء'}">${n.isBought ? '✓' : ''}</button>
          <div class="grow title">${esc(n.title)}</div>
          ${!n.isBought ? priorityBadge(n.urgency) : ''}
        </div>`
        )
        .join('')}</div>`;
    })
    .join('');
}
