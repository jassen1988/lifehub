import { state, categoryTotals, lastMonths, expensesInMonth, sumBase, earliestExpenseMonth } from '../store.js';
import { EXPENSE_CATS, CURRENCIES } from '../models.js';
import { ui, icon } from '../ui.js';
import { esc, todayStr, monthKey, addMonthsKey, fmtMonth, fmtMonthShort, money, num } from '../util.js';
import * as lock from '../lock.js';
import * as notify from '../notify.js';
import { empty } from './common.js';

function donut(items, total) {
  const R = 42;
  const C = 2 * Math.PI * R;
  let off = 0;
  const segs = items
    .map((it) => {
      const len = (it.total / total) * C;
      const s = `<circle r="${R}" cx="60" cy="60" fill="none" stroke="${EXPENSE_CATS[it.category]?.color || '#888'}" stroke-width="16" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 60 60)"/>`;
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
      const on = m.key === selected;
      return `<rect x="${x}" y="${100 - h}" width="32" height="${Math.max(h, 2)}" rx="5" class="bar ${on ? 'on' : ''}"/>
      <text x="${x + 16}" y="118" text-anchor="middle" class="bar-l">${fmtMonthShort(m.key)}</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 300 126" class="bars" role="img" aria-label="مصروفات آخر 6 أشهر">${cols}</svg>`;
}

function monthSection() {
  const base = state.settings.baseCurrency;
  const budget = state.settings.monthlyBudget;
  const key = ui.insightsMonth;
  const current = monthKey(todayStr());
  const total = sumBase(expensesInMonth(key));
  const prevTotal = sumBase(expensesInMonth(addMonthsKey(key, -1)));
  const earliest = earliestExpenseMonth();
  const canBack = !!earliest && key > earliest;
  const isCurrent = key >= current;

  let extra = '';
  if (budget > 0) {
    const r = (total / budget) * 100;
    extra += `<div class="between row-s"><span>من الميزانية</span><b style="color:${r >= 100 ? 'var(--red)' : r >= 80 ? 'var(--orange)' : 'var(--green)'}">${num(r)}٪</b></div>`;
  }
  if (prevTotal > 0) {
    const ch = ((total - prevTotal) / prevTotal) * 100;
    extra += `<div class="between row-s"><span>مقارنة بالشهر السابق</span><b style="color:${ch > 0 ? 'var(--red)' : ch < 0 ? 'var(--green)' : 'inherit'}">${ch >= 0 ? '↗' : '↙'} ${num(Math.abs(ch))}٪</b></div>`;
  }

  const items = categoryTotals(key);
  const legend = items
    .map((it) => {
      const c = EXPENSE_CATS[it.category] || {};
      return `<div class="between row-s"><span style="color:${c.color}">${c.emoji} ${c.title}</span>
        <span>${money(it.total, base)} <small class="muted">${num((it.total / total) * 100)}٪</small></span></div>`;
    })
    .join('');

  return `
  <h3 class="section-title">متابعة شهرية</h3>
  <div class="card">
    <div class="month-nav">
      <button class="icon-btn" data-act="month-prev" ${canBack ? '' : 'disabled'} aria-label="الشهر السابق">${icon('chev-r')}</button>
      <div class="mid"><b>${fmtMonth(key)}</b>${isCurrent ? '' : '<button class="link" data-act="month-now">العودة للشهر الحالي</button>'}</div>
      <button class="icon-btn" data-act="month-next" ${isCurrent ? 'disabled' : ''} aria-label="الشهر التالي">${icon('chev-l')}</button>
    </div>
    <div class="between row-s"><span>إجمالي الشهر</span><b>${money(total, base)}</b></div>
    ${extra}
    ${bars(lastMonths(6), key)}
  </div>

  <h3 class="section-title">توزيع المصروفات حسب التصنيف</h3>
  <div class="card">${items.length ? `${donut(items, total)}${legend}` : empty('📊', 'لا بيانات كافية بعد')}</div>`;
}

function settingsSection() {
  const s = state.settings;
  const rates = CURRENCIES.filter((c) => c.code !== s.baseCurrency)
    .map(
      (c) => `
      <label class="field"><span>١ ${c.code} =</span>
        <div class="inline"><input type="text" inputmode="decimal" data-change="rate" data-code="${c.code}" value="${s.rates[c.code] ?? ''}" placeholder="1"><small class="muted">${s.baseCurrency}</small></div>
      </label>`
    )
    .join('');

  return `
  <h3 class="section-title">الميزانية والعملات</h3>
  <div class="group">
    <label class="field"><span>الميزانية الشهرية</span>
      <input type="text" inputmode="decimal" data-change="budget" value="${s.monthlyBudget || ''}" placeholder="0"></label>
    <label class="field"><span>العملة الأساسية</span>
      <select data-change="base">${CURRENCIES.map((c) => `<option value="${c.code}"${c.code === s.baseCurrency ? ' selected' : ''}>${c.name} (${c.code})</option>`).join('')}</select></label>
    ${rates}
  </div>
  <p class="footnote">أسعار التحويل تُحفظ مع كل مصروف وقت تسجيله، فلا تتغير الأرقام القديمة عند تعديلها لاحقًا. غيّر العملة الأساسية في بداية استخدامك فقط، فالمصروفات القديمة لا يُعاد حسابها.</p>`;
}

function securitySection() {
  const on = lock.isEnabled();
  return `
  <h3 class="section-title">الأمان</h3>
  <div class="group">
    <label class="field toggle"><span>${icon('lock')} قفل بالرقم السري</span>
      <input type="checkbox" class="switch" data-change="lock" ${on ? 'checked' : ''}></label>
    ${
      on && ui.bioSupported
        ? `<label class="field toggle"><span>${icon('faceid')} فتح بـ Face ID</span>
        <input type="checkbox" class="switch" data-change="biometric" ${lock.hasBiometric() ? 'checked' : ''}></label>`
        : ''
    }
  </div>
  <p class="footnote">القفل يمنع فتح الواجهة فقط ولا يشفّر بياناتك داخل الجهاز. يُطلب عند فتح التطبيق وعند العودة إليه بعد ١٥ ثانية في الخلفية.</p>`;
}

function notifySection() {
  const p = notify.permission();
  const label = { granted: 'مفعّلة ✓', denied: 'مرفوضة (فعّلها من إعدادات iOS ▸ LifeHub)', default: 'غير مفعّلة', unsupported: 'غير متاحة' }[p];
  const hint = notify.isStandalone()
    ? ''
    : '<p class="footnote warn">الإشعارات تعمل فقط بعد تثبيت التطبيق على الشاشة الرئيسية (مشاركة ▸ إضافة إلى الشاشة الرئيسية) وفتحه من هناك.</p>';
  return `
  <h3 class="section-title">التنبيهات</h3>
  <div class="group">
    <div class="field"><span>إشعارات المتصفح</span><b>${label}</b></div>
    ${p === 'default' ? '<button class="btn" data-act="enable-notif">تفعيل الإشعارات</button>' : ''}
  </div>
  ${hint}
  <p class="footnote">يعرض iOS إشعارات التذكير أثناء فتح التطبيق. لتنبيه مضمون والتطبيق مغلق، افتح أي مهمة ▸ «أضف إلى تقويم iPhone».</p>`;
}

function backupSection() {
  return `
  <h3 class="section-title">النسخ الاحتياطي</h3>
  <div class="group">
    <button class="btn" data-act="export-json">⬆︎ تصدير نسخة كاملة (JSON)</button>
    <button class="btn" data-act="export-csv">⬆︎ تصدير المصروفات (CSV)</button>
    <label class="btn file">⬇︎ استيراد نسخة (JSON)<input type="file" accept="application/json,.json" data-change="import" hidden></label>
  </div>
  <p class="footnote">بياناتك محفوظة على هذا الجهاز فقط. خذ نسخة دورية: مسح بيانات Safari أو حذف التطبيق يمسحها.</p>
  <div class="group"><button class="btn danger" data-act="wipe">حذف كل البيانات</button></div>
  <p class="footnote center">التخزين الدائم: ${ui.persisted ? 'مفعّل ✓' : 'غير مضمون'} · LifeHub PWA 1.0</p>`;
}

export function renderInsights() {
  return `<div class="page-head"><h1>التحليلات والإعدادات</h1></div>
  ${monthSection()}${settingsSection()}${securitySection()}${notifySection()}${backupSection()}`;
}

export { esc };
