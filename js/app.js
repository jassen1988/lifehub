// نقطة الدخول: الإقلاع، العرض، الأحداث، القفل، تسجيل Service Worker
import * as store from './store.js';
import { state, subscribe, toggleTask, convertIdea, moveTaskToToday, moveToToday, find, save, wipeAll, saveSettings } from './store.js';
import { ui, icon, iconBox, toast } from './ui.js';
import { parseAmount, addMonthsKey, monthKey, todayStr } from './util.js';
import { renderToday } from './views/today.js';
import { renderIdeas } from './views/ideas.js';
import { renderFinance } from './views/finance.js';
import { renderInsights } from './views/insights.js';
import { openQuickAdd, openEditTask, openEditIdea, openEditExpense, openEditNeed, openLogPrice, openPinSetup, openPinVerify } from './sheets.js';
import * as lock from './lock.js';
import * as notify from './notify.js';
import { exportJSON, exportCSV, parseBackupFile, importParsed, summarize } from './export.js';

const $ = (s) => document.querySelector(s);
const VIEWS = { today: renderToday, ideas: renderIdeas, finance: renderFinance, insights: renderInsights };
const DEFAULT_KIND = { today: 'task', ideas: 'idea', finance: 'expense', insights: 'task' };
const LOCK_AFTER_MS = 15000;

// ---------- العرض ----------
let pending = false;
function render() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    paint();
  });
}

function paint() {
  const view = $('#view');
  const y = view.scrollTop;
  view.innerHTML = VIEWS[ui.tab]();
  view.scrollTop = y;
  document.querySelectorAll('.tabbar button').forEach((b) => {
    const on = b.dataset.tab === ui.tab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
}

function switchTab(tab) {
  ui.tab = tab;
  ui.screen = null;
  paint();
  $('#view').scrollTop = 0;
}

// ---------- الإجراءات (النقر) ----------
const A = {
  tab: (el) => switchTab(el.dataset.tab),
  fab: () => openQuickAdd(ui.tab === 'finance' && ui.financeSeg === 'needs' ? 'need' : DEFAULT_KIND[ui.tab]),
  'toggle-task': (el) => toggleTask(el.dataset.id),
  'edit-task': (el) => openEditTask(el.dataset.id),
  'to-today': (el) => moveTaskToToday(el.dataset.id),
  'open-upcoming': () => ((ui.screen = 'upcoming'), paint()),
  'close-screen': () => ((ui.screen = null), paint()),
  'open-needs': () => ((ui.tab = 'finance'), (ui.financeSeg = 'needs'), (ui.screen = null), paint()),
  'edit-idea': (el) => openEditIdea(el.dataset.id),
  'convert-idea': async (el) => {
    const today = !!el.dataset.today;
    await convertIdea(el.dataset.id, { today });
    toast(today ? 'تم التحويل إلى مهمة اليوم' : 'أُضيفت إلى قائمة المهام (بدون تاريخ)', 2200);
  },
  'task-ctx': (el) => ((ui.taskContext = el.dataset.v || null), paint()),
  'move-overdue': async () => {
    const n = await moveToToday('overdue', ui.taskContext);
    toast(n ? `نُقلت ${n} مهام إلى اليوم` : 'لا مهام متأخرة');
  },
  'move-undated': async () => {
    const n = await moveToToday('undated', ui.taskContext);
    toast(n ? `نُقلت ${n} مهام إلى اليوم` : 'لا مهام بلا تاريخ');
  },
  'need-to-expense': (el) => openLogPrice(el.dataset.id),
  'idea-status': (el) => ((ui.ideaStatus = el.dataset.v || null), paint()),
  'idea-tag': (el) => ((ui.ideaTag = ui.ideaTag === el.dataset.v ? null : el.dataset.v), paint()),
  'fin-seg': (el) => ((ui.financeSeg = el.dataset.v), paint()),
  'edit-expense': (el) => openEditExpense(el.dataset.id),
  'edit-need': (el) => openEditNeed(el.dataset.id),
  'toggle-need': async (el) => {
    const n = find('need', el.dataset.id);
    if (!n) return;
    if (n.isBought) {
      n.isBought = false;
      n.boughtAt = null;
      await save('need', n);
    } else {
      openLogPrice(n.id); // لا تتغير الحالة قبل تأكيد السعر
    }
  },
  'month-prev': () => ((ui.insightsMonth = addMonthsKey(ui.insightsMonth, -1)), paint()),
  'month-next': () => {
    const next = addMonthsKey(ui.insightsMonth, 1);
    if (next <= monthKey(todayStr())) ui.insightsMonth = next;
    paint();
  },
  'month-now': () => ((ui.insightsMonth = monthKey(todayStr())), paint()),
  'enable-notif': async () => {
    await notify.requestPermission();
    paint();
  },
  'export-json': () => exportJSON(),
  'export-csv': () => exportCSV(),
  wipe: async () => {
    if (!confirm('حذف كل المهام والأفكار والمصروفات والاحتياجات من هذا الجهاز؟ لا يمكن التراجع.')) return;
    if (!confirm('تأكيد أخير: هل أخذت نسخة احتياطية؟ سيُحذف كل شيء.')) return;
    await wipeAll();
    toast('تم حذف كل البيانات');
  },
  'dismiss-banner': () => {
    try {
      localStorage.setItem('lifehub_banner_dismissed', '1');
    } catch {
      /* تجاهل */
    }
    $('#banner').innerHTML = '';
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = A[el.dataset.act];
  if (fn) fn(el, e);
});

// ---------- الإعدادات (change) ----------
document.addEventListener('change', async (e) => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const kind = el.dataset.change;
  try {
    if (kind === 'budget') {
      const v = parseAmount(el.value);
      await saveSettings({ monthlyBudget: v && v > 0 ? v : 0 });
    } else if (kind === 'base') {
      await saveSettings({ baseCurrency: el.value });
    } else if (kind === 'rate') {
      const v = parseAmount(el.value);
      const rates = { ...state.settings.rates };
      if (v && v > 0) rates[el.dataset.code] = v;
      else delete rates[el.dataset.code];
      await saveSettings({ rates });
    } else if (kind === 'lock') {
      if (el.checked) {
        el.checked = false;
        openPinSetup(() => paint());
      } else {
        el.checked = true;
        openPinVerify('إيقاف القفل', async () => {
          await lock.disableLock();
          paint();
        });
      }
    } else if (kind === 'biometric') {
      if (el.checked) {
        el.checked = false;
        try {
          await lock.enableBiometric();
          toast('تم تفعيل Face ID', 2000);
        } catch {
          toast('تعذّر تفعيل Face ID على هذا الجهاز');
        }
      } else {
        await lock.disableBiometric();
      }
      paint();
    } else if (kind === 'import') {
      const file = el.files && el.files[0];
      el.value = '';
      if (!file) return;
      const data = await parseBackupFile(file); // يرمي خطأ مفهومًا لو الملف غير صالح
      const sm = summarize(data);
      if (!confirm(`محتوى الملف:\n${sm}\n\nمتابعة الاستيراد؟`)) return;
      const mode = confirm('استبدال كل البيانات الحالية بمحتوى الملف؟\n\nموافق = استبدال\nإلغاء = دمج مع الموجود') ? 'replace' : 'merge';
      const n = await importParsed(data, mode);
      toast(`تم استيراد ${n} عنصر`);
    }
  } catch (err) {
    toast(err && err.message ? err.message : 'حدث خطأ');
  }
});

// ---------- شاشة القفل ----------
let hiddenAt = 0;
let entered = '';
let fails = 0;
let lockedUntil = 0;

function showLock() {
  const box = $('#lock');
  if (!box.hidden) return;
  entered = '';
  box.hidden = false;
  $('#app').inert = true;
  document.body.classList.add('locked');
  drawLock();
  if (lock.hasBiometric()) tryBiometric();
}

function hideLock() {
  $('#lock').hidden = true;
  $('#app').inert = false;
  document.body.classList.remove('locked');
  fails = 0;
  entered = '';
}

async function tryBiometric() {
  if (await lock.biometricUnlock()) hideLock();
}

function drawLock(msg = '') {
  const dots = Array.from({ length: 4 }, (_, i) => `<i class="${i < entered.length ? 'on' : ''}"></i>`).join('');
  const key = (d) => `<button type="button" data-k="${d}">${d}</button>`;
  $('#lock').innerHTML = `
    <div class="lock-box">
      <div class="lock-ic">${icon('lock')}</div>
      <h2>التطبيق مقفل</h2>
      <div class="dots" id="dots">${dots}</div>
      <p class="lock-msg">${msg}</p>
      <div class="pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
        ${lock.hasBiometric() ? `<button type="button" data-k="bio" aria-label="Face ID">${icon('faceid')}</button>` : '<span></span>'}
        ${key(0)}
        <button type="button" data-k="del" aria-label="حذف">${icon('back')}</button>
      </div>
    </div>`;
}

$('#lock').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  const k = b.dataset.k;
  if (k === 'bio') return tryBiometric();
  if (Date.now() < lockedUntil) return;
  if (k === 'del') entered = entered.slice(0, -1);
  else if (entered.length < 4) entered += k;
  drawLock();
  if (entered.length === 4) {
    if (await lock.verifyPin(entered)) return hideLock();
    fails++;
    entered = '';
    if (fails >= 5) {
      lockedUntil = Date.now() + 30000;
      fails = 0;
      drawLock('محاولات كثيرة — انتظر ٣٠ ثانية');
    } else {
      drawLock('الرقم غير صحيح');
    }
    $('#dots').classList.add('shake');
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (lock.isEnabled() && hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER_MS) showLock();
});

// ---------- لافتة التثبيت ----------
function maybeInstallBanner() {
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  let dismissed = false;
  try {
    dismissed = localStorage.getItem('lifehub_banner_dismissed') === '1';
  } catch {
    /* تجاهل */
  }
  if (!isIOS || notify.isStandalone() || dismissed) return;
  $('#banner').innerHTML = `
    <div class="install">
      <b>ثبّت التطبيق أولًا</b>
      <p>اضغط زر المشاركة ${icon('upload')} في Safari ثم «إضافة إلى الشاشة الرئيسية»، وافتحه من هناك. بيانات Safari منفصلة عن بيانات التطبيق المثبّت، فلا تُدخل بياناتك قبل التثبيت.</p>
      <button class="link" data-act="dismiss-banner">إخفاء</button>
    </div>`;
}

// ---------- Service Worker ----------
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) toast('تم تحديث التطبيق — أعد فتحه لتفعيل النسخة الجديدة', 6000);
    hadController = true;
  });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// ---------- الإقلاع ----------
async function boot() {
  registerSW();
  try {
    const r = await store.load();
    await lock.loadLock();
    if (r.restoredFromBackup) toast('تمت استعادة بياناتك من النسخة الاحتياطية المحلية', 5000);
  } catch (err) {
    $('#view').innerHTML = `<div class="empty"><div class="e">${iconBox('alert', 'var(--orange)', 'lg')}</div><b>تعذّر فتح التخزين المحلي</b><p>${String(err && err.message ? err.message : err)}<br>تأكد أنك لا تستخدم التصفح الخاص.</p></div>`;
    return;
  }
  subscribe(render);
  try {
    ui.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    ui.persisted = false;
  }
  ui.bioSupported = await lock.biometricSupported();
  maybeInstallBanner();
  paint();
  if (lock.isEnabled()) showLock();
  notify.startScheduler();
}

boot();

// للتشخيص والاختبار الآلي
window.__lifehub = { store, A, ui };
