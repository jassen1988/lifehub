// تبويب «المالية»: المصروفات اليومية، التقارير الشهرية، قائمة الاحتياجات
import { state, incomeInMonth, sumIncome, expensesInMonth, sumBase, hasExpenseForNeed, spendToday, monthCompare, categoryTotals, lastMonths, earliestExpenseMonth } from '../store.js';
import { NEED_CATS, PRIORITIES, expenseCat, INCOME_SOURCES, incomeSource } from '../models.js';
import { ui, icon, iconBox } from '../ui.js';
import { esc, todayStr, monthKey, addMonthsKey, fmtDayShort, fmtMonth, fmtMonthShort, money, num } from '../util.js';
import { priorityBadge, empty } from './common.js';

export function renderFinance() {
  const seg = (v, l) => `<button class="${ui.financeSeg === v ? 'on' : ''}" data-act="fin-seg" data-v="${v}">${l}</button>`;
  const body = { reports: renderReports, needs: renderNeeds, income: renderIncome }[ui.financeSeg]?.() ?? renderExpenses();
  return `
  <div class="page-head"><h1>المالية</h1></div>
  <div class="seg wide">${seg('expenses', 'المصروفات')}${seg('income', 'الدخل')}${seg('reports', 'التقارير')}${seg('needs', 'الاحتياجات')}</div>
  ${body}`;
}

const catBadge = (key) => {
  const c = expenseCat(key);
  return `<span class="badge cat-badge" style="--c:${c.color}">${icon(c.icon)}${esc(c.title)}</span>`;
};

function expenseRow(e, base) {
  const cat = expenseCat(e.category);
  return `
    <div class="row" data-act="edit-expense" data-id="${e.id}">
      ${iconBox(cat.icon, cat.color, 'md')}
      <div class="grow"><div class="title">${esc(e.title)}</div><div class="sub meta">${catBadge(e.category)}<span>${fmtDayShort(e.date)}</span></div></div>
      <div class="end"><b>${money(e.amount, e.currency)}</b>${e.currency !== base ? `<div class="sub">≈ ${money(e.amount * e.rateToBase, base)}</div>` : ''}</div>
    </div>`;
}

const sortedExpenses = (list) => [...list].sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.createdAt - a.createdAt);

function budgetCard(spent, budget, base) {
  const ratio = budget > 0 ? spent / budget : 0;
  const c = ratio >= 1 ? 'var(--red)' : ratio >= 0.8 ? 'var(--orange)' : 'var(--green)';
  if (budget <= 0) {
    return `<div class="card budget">
      <div class="between"><div class="hrow">${iconBox('wallet', 'var(--blue)', 'sm')}<b>ميزانية الشهر</b></div></div>
      <p class="footnote">لم تُحدَّد ميزانية بعد — اضبطها من تبويب البيانات.</p>
      <b>المصروف حتى الآن: ${money(spent, base)}</b></div>`;
  }
  const pct = Math.min(ratio, 9.99) * 100;
  return `<div class="card budget" style="--c:${c}">
    <div class="between">
      <div class="hrow">${iconBox('wallet', c, 'sm')}<b>ميزانية الشهر</b></div>
      <div class="pct"><b>${num(pct)}٪</b><small>مستهلك</small></div>
    </div>
    <div class="progress lg" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(pct, 100))}"><i style="width:${Math.min(ratio, 1) * 100}%"></i></div>
    <div class="between">
      <div><small class="muted">المصروف</small><div><b>${money(spent, base)}</b></div></div>
      <div class="end"><small class="muted">${budget >= spent ? 'المتبقي' : 'تجاوز بـ'}</small>
        <div><b style="color:${budget >= spent ? 'inherit' : 'var(--red)'}">${money(Math.abs(budget - spent), base)}</b></div></div>
    </div></div>`;
}

/** سطر مقارنة سريعة بالشهر السابق (مبلغ + نسبة) */
function compareLine(c, base) {
  const label = c.partial ? 'مقارنة بالشهر السابق حتى نفس اليوم' : 'مقارنة بالشهر السابق';
  if (!c.hasPrev) return `<div class="compare muted">${icon('info')}<span>لا إنفاق في الشهر السابق للمقارنة</span></div>`;
  const up = c.diff > 0;
  const none = Math.abs(c.diff) < 0.005;
  const col = none ? 'var(--sub)' : up ? 'var(--red)' : 'var(--green)';
  return `<div class="compare" style="--c:${col}">
    <span class="ico-line" style="color:${col}">${icon(none ? 'info' : up ? 'arrow-up-right' : 'arrow-down-right')}<b>${none ? 'بلا فرق' : `${money(Math.abs(c.diff), base)} (${num(Math.abs(c.pct))}٪) ${up ? 'أعلى' : 'أقل'}`}</b></span>
    <small class="muted">${label}</small></div>`;
}

function renderExpenses() {
  const base = state.settings.baseCurrency;
  const key = monthKey(todayStr());
  const list = sortedExpenses(expensesInMonth(key));
  return `
  ${budgetCard(sumBase(list), state.settings.monthlyBudget, base)}
  <div class="card mini">
    <div class="between"><span class="ico-line">${icon('clock')}مصروف اليوم</span><b>${money(spendToday(), base)}</b></div>
    ${compareLine(monthCompare(key), base)}
  </div>
  <h3 class="section-title">مصروفات هذا الشهر</h3>
  ${list.length ? `<div class="list">${list.map((e) => expenseRow(e, base)).join('')}</div>` : empty('credit-card', 'لا مصروفات بعد', 'اضغط + لتسجيل أول مصروف', 'var(--blue)')}`;
}

// ---------- الدخل (بالدينار الليبي LYD فقط) ----------
const monthNav = (key) => {
  const earliest = earliestExpenseMonth();
  const earliestInc = state.income.map((x) => x.date).filter(Boolean).sort()[0];
  const lo = [earliest, earliestInc && monthKey(earliestInc)].filter(Boolean).sort()[0];
  const isCurrent = key >= monthKey(todayStr());
  return `<div class="month-nav">
      <button class="icon-btn" data-act="month-prev" ${lo && key > lo ? '' : 'disabled'} aria-label="الشهر السابق">${icon('chev-r')}</button>
      <div class="mid"><b>${fmtMonth(key)}</b>${isCurrent ? '' : '<button class="link" data-act="month-now">العودة للشهر الحالي</button>'}</div>
      <button class="icon-btn" data-act="month-next" ${isCurrent ? 'disabled' : ''} aria-label="الشهر التالي">${icon('chev-l')}</button>
    </div>`;
};

function incomeRow(x) {
  const src = INCOME_SOURCES[incomeSource(x.source)];
  return `
    <div class="row" data-act="edit-income" data-id="${x.id}">
      ${iconBox(src.icon, src.color, 'md')}
      <div class="grow"><div class="title">${esc(x.note || incomeSource(x.source))}</div>
        <div class="sub meta"><span class="badge" style="--c:${src.color}">${esc(incomeSource(x.source))}</span><span>${fmtDayShort(x.date)}</span></div></div>
      <div class="end"><b class="pos">+ ${money(x.amount, 'LYD')}</b></div>
    </div>`;
}

function renderIncome() {
  const key = ui.reportMonth;
  const all = incomeInMonth(key);
  const sources = Object.keys(INCOME_SOURCES);
  if (ui.incomeSource && !sources.includes(ui.incomeSource)) ui.incomeSource = null;
  const inc = sumIncome(all);
  const exp = sumBase(expensesInMonth(key));
  const lyd = state.settings.baseCurrency === 'LYD';
  const net = inc - exp;
  const list = [...(ui.incomeSource ? all.filter((x) => incomeSource(x.source) === ui.incomeSource) : all)].sort(
    (a, b) => String(b.date).localeCompare(String(a.date)) || b.id.localeCompare(a.id)
  );
  const chip = (v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="income-source" data-v="${esc(v)}">${label}</button>`;
  return `
  <div class="card">
    ${monthNav(key)}
    <div class="inc-sum">
      <div><small class="muted">إجمالي الدخل</small><b class="pos">${money(inc, 'LYD')}</b></div>
      <div><small class="muted">إجمالي المصروفات</small><b>${money(exp, state.settings.baseCurrency)}</b></div>
      <div><small class="muted">الصافي الشهري</small><b style="color:${!lyd ? 'inherit' : net >= 0 ? 'var(--green)' : 'var(--red)'}">${lyd ? `${net < 0 ? '−' : ''}${money(Math.abs(net), 'LYD')}` : '—'}</b></div>
    </div>
    ${lyd ? '' : '<p class="footnote">الصافي يُحسب عندما تكون العملة الأساسية للمصروفات LYD (من تبويب البيانات).</p>'}
  </div>
  <h3 class="section-title">سجل الدخل <small>د.ل. فقط</small></h3>
  ${
    all.length
      ? `<div class="chips">${chip('', `الكل <small>${num(all.length)}</small>`, !ui.incomeSource)}${sources
          .filter((s) => all.some((x) => incomeSource(x.source) === s))
          .map((s) => chip(s, `${esc(s)} <small>${num(all.filter((x) => incomeSource(x.source) === s).length)}</small>`, ui.incomeSource === s))
          .join('')}</div>
        <div class="list">${list.map(incomeRow).join('')}</div>`
      : empty('wallet', 'لا دخل مسجّل لهذا الشهر', 'اضغط + لتسجيل راتب أو دخل آخر', 'var(--green)')
  }`;
}

// ---------- التقارير الشهرية ----------
function donut(items, total) {
  const R = 42;
  const C = 2 * Math.PI * R;
  let off = 0;
  const segs = items
    .map((it) => {
      const len = (it.total / total) * C;
      const s = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${expenseCat(it.category).color}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`;
      off += len;
      return s;
    })
    .join('');
  return `<svg viewBox="0 0 120 120" class="donut" role="img" aria-label="توزيع المصروفات">${segs}<text x="60" y="64" text-anchor="middle" class="donut-t">${num(total)}</text></svg>`;
}

/** أعمدة آخر 6 أشهر؛ الأقدم على اليمين (اتجاه RTL) */
function bars(months, selected) {
  const max = Math.max(...months.map((m) => m.total), 1);
  const slot = 50;
  const cols = months
    .map((m, idx) => {
      const x = slot * (months.length - 1 - idx) + 9;
      const h = Math.round((m.total / max) * 84);
      return `<rect x="${x}" y="${100 - h}" width="32" height="${Math.max(h, 2)}" rx="5" class="bar ${m.key === selected ? 'on' : ''}"/>
      <text x="${x + 16}" y="118" text-anchor="middle" class="bar-l">${fmtMonthShort(m.key)}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 300 126" class="bars" role="img" aria-label="مصروفات آخر 6 أشهر">${cols}</svg>`;
}

function renderReports() {
  const base = state.settings.baseCurrency;
  const budget = state.settings.monthlyBudget;
  const key = ui.reportMonth;
  const current = monthKey(todayStr());
  const list = expensesInMonth(key);
  const total = sumBase(list);
  const earliest = earliestExpenseMonth();
  const canBack = !!earliest && key > earliest;
  const isCurrent = key >= current;
  const items = categoryTotals(key);
  if (ui.reportCat && !items.some((i) => i.category === ui.reportCat)) ui.reportCat = null;

  let budgetBlock = '';
  if (budget > 0) {
    const r = (total / budget) * 100;
    const c = r >= 100 ? 'var(--red)' : r >= 80 ? 'var(--orange)' : 'var(--green)';
    budgetBlock = `<div class="between row-s"><span>من الميزانية (${money(budget, base)})</span><b style="color:${c}">${num(r)}٪</b></div>
      <div class="progress lg" style="--c:${c}"><i style="width:${Math.min(r, 100)}%"></i></div>`;
  } else {
    budgetBlock = '<p class="footnote">اضبط الميزانية الشهرية من تبويب البيانات لتظهر المقارنة.</p>';
  }

  const legend = items
    .map((it) => {
      const c = expenseCat(it.category);
      const pct = total ? (it.total / total) * 100 : 0;
      return `<button class="cat-row ${ui.reportCat === it.category ? 'on' : ''}" data-act="report-cat" data-v="${it.category}" style="--c:${c.color}">
        <span class="ico-line">${iconBox(c.icon, c.color, 'xs')}${esc(c.title)}</span>
        <span class="amt">${money(it.total, base)} <small class="muted">${num(pct)}٪</small></span>
        <span class="mbar"><i style="width:${pct}%"></i></span></button>`;
    })
    .join('');

  const filtered = sortedExpenses(ui.reportCat ? list.filter((e) => e.category === ui.reportCat) : list);
  const chip = (v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-act="report-cat" data-v="${v}">${label}</button>`;

  return `
  <div class="card">
    <div class="month-nav">
      <button class="icon-btn" data-act="month-prev" ${canBack ? '' : 'disabled'} aria-label="الشهر السابق">${icon('chev-r')}</button>
      <div class="mid"><b>${fmtMonth(key)}</b>${isCurrent ? '' : '<button class="link" data-act="month-now">العودة للشهر الحالي</button>'}</div>
      <button class="icon-btn" data-act="month-next" ${isCurrent ? 'disabled' : ''} aria-label="الشهر التالي">${icon('chev-l')}</button>
    </div>
    <div class="between row-s"><span>إجمالي الشهر</span><b class="big">${money(total, base)}</b></div>
    ${budgetBlock}
    ${compareLine(monthCompare(key), base)}
  </div>

  <h3 class="section-title">التوزيع حسب التصنيف</h3>
  <div class="card">${items.length ? `${donut(items, total)}<div class="cat-list">${legend}</div>` : empty('pie', 'لا مصروفات في هذا الشهر', '', 'var(--blue)')}</div>

  <h3 class="section-title">آخر ٦ أشهر</h3>
  <div class="card">${bars(lastMonths(6), key)}</div>

  <h3 class="section-title">سجل الشهر</h3>
  ${
    items.length
      ? `<div class="chips">${chip('', `الكل <small>${num(list.length)}</small>`, !ui.reportCat)}${items
          .map((it) => chip(it.category, `${esc(expenseCat(it.category).title)} <small>${num(list.filter((e) => e.category === it.category).length)}</small>`, ui.reportCat === it.category))
          .join('')}</div>
        <div class="list">${filtered.map((e) => expenseRow(e, base)).join('')}</div>`
      : empty('credit-card', 'لا سجل لهذا الشهر')
  }`;
}

// ---------- الاحتياجات ----------
function renderNeeds() {
  if (!state.needs.length) return empty('cart', 'القائمة فارغة', 'أضف ما تحتاجه عبر زر +', 'var(--orange)');
  return Object.entries(NEED_CATS)
    .map(([key, cat]) => {
      const items = state.needs
        .filter((n) => n.category === key)
        .sort((a, b) => Number(a.isBought) - Number(b.isBought) || b.urgency - a.urgency || a.createdAt - b.createdAt);
      if (!items.length) return '';
      return `
      <h3 class="section-title icon-title">${iconBox(cat.icon, cat.color, 'xs')}${cat.title}</h3>
      <div class="list">${items
        .map(
          (n) => `
        <div class="row ${n.isBought ? 'done' : ''}" data-act="edit-need" data-id="${n.id}">
          <button class="check ${n.isBought ? 'on' : ''}" style="--c:${PRIORITIES[n.urgency].color}" data-act="toggle-need" data-id="${n.id}" aria-label="${n.isBought ? 'إلغاء الشراء' : 'تم الشراء'}">${n.isBought ? icon('check') : ''}</button>
          <div class="grow title">${esc(n.title)}</div>
          ${!hasExpenseForNeed(n.id) ? `<button class="pill" data-act="need-to-expense" data-id="${n.id}">${icon('credit-card')}كمصروف</button>` : `<span class="muted" title="سُجّل كمصروف">${icon('check-circle')}</span>`}
          ${!n.isBought ? priorityBadge(n.urgency) : ''}
        </div>`
        )
        .join('')}</div>`;
    })
    .join('');
}
