import { state, backupStatus } from '../store.js';
import { CURRENCIES } from '../models.js';
import { ui, icon, iconBox } from '../ui.js';
import { LOCALE, esc, num } from '../util.js';
import * as lock from '../lock.js';
import * as notify from '../notify.js';
import { empty } from './common.js';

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
  const label = { granted: 'مفعّلة', denied: 'مرفوضة (فعّلها من إعدادات iOS ثم LifeHub)', default: 'غير مفعّلة', unsupported: 'غير متاحة' }[p];
  const hint = notify.isStandalone()
    ? ''
    : '<p class="footnote warn">الإشعارات تعمل فقط بعد تثبيت التطبيق على الشاشة الرئيسية (مشاركة ثم إضافة إلى الشاشة الرئيسية) وفتحه من هناك.</p>';
  return `
  <h3 class="section-title">التنبيهات</h3>
  <div class="group">
    <div class="field"><span>إشعارات المتصفح</span><b>${label}</b></div>
    ${p === 'default' ? '<button class="btn" data-act="enable-notif">تفعيل الإشعارات</button>' : ''}
  </div>
  ${hint}
  <p class="footnote">يعرض iOS إشعارات التذكير أثناء فتح التطبيق. لتنبيه مضمون والتطبيق مغلق، افتح أي مهمة ثم «أضف إلى تقويم iPhone».</p>`;
}

function backupSection() {
  const b = backupStatus();
  const last = b.last;
  const warn = b.due;
  const when = last ? new Date(last).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }) : 'لم تؤخذ نسخة بعد';
  const counts = [
    ['المهام', state.tasks.length],
    ['الأفكار', state.ideas.length],
    ['المصروفات', state.expenses.length],
    ['الدخل', state.income.length],
    ['الاحتياجات', state.needs.length],
  ]
    .map(([l, n]) => `<div><b>${num(n)}</b><small>${l}</small></div>`)
    .join('');
  const why = b.reason === 'edits' ? `${num(b.edits)} تعديلًا جديدًا منذ آخر نسخة` : last ? `مرّت ${num(b.days)} يومًا على آخر نسخة` : 'لا توجد نسخة احتياطية بعد';
  return `
  <h3 class="section-title">النسخ الاحتياطي</h3>
  <div class="card backup">
    <div class="between"><div class="hrow">${iconBox('shield', warn ? 'var(--orange)' : 'var(--green)', 'sm')}<b>آخر نسخة احتياطية</b></div><span class="${warn ? 'red' : 'muted'}">${when}</span></div>
    <div class="counts">${counts}</div>
    <div class="between row-s"><span>تعديلات منذ آخر نسخة</span><b>${num(b.edits)}</b></div>
    ${warn ? `<p class="footnote warn">يُنصح بأخذ نسخة جديدة الآن: ${why}. يتجدد التنبيه كل ${num(14)} يومًا أو كل ${num(30)} تعديلًا.</p>` : ''}
  </div>
  <div class="group">
    <button class="btn" data-act="export-json">${icon('upload')}تصدير نسخة كاملة (JSON)</button>
    <label class="btn file">${icon('download')}استيراد واستعادة نسخة (JSON)<input type="file" accept="application/json,.json" data-change="import" hidden></label>
    <button class="btn" data-act="export-csv">${icon('table')}تصدير المصروفات (CSV)</button>
  </div>
  <p class="footnote">يشمل التصدير المهام والأفكار والمصروفات والاحتياجات والإعدادات. عند الاستيراد ترى ملخصًا بمحتوى الملف قبل التأكيد. مسح بيانات Safari أو حذف التطبيق يمسح بياناتك، فاحتفظ بنسخة في «الملفات» أو iCloud Drive.</p>
  <div class="group"><button class="btn danger" data-act="wipe">${icon('trash')}حذف كل البيانات</button></div>
  <p class="footnote center">التخزين الدائم: ${ui.persisted ? 'مفعّل' : 'غير مضمون'} · LifeHub PWA 1.0.4</p>`;
}

export function renderInsights() {
  return `<div class="page-head"><h1>البيانات</h1></div>
  ${settingsSection()}${securitySection()}${notifySection()}${backupSection()}`;
}

export { esc };
