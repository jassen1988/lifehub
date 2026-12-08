// النسخ الاحتياطي: تصدير JSON/CSV واستيراد JSON
import { snapshot, state, importData, markBackupDone } from './store.js';
import { todayStr } from './util.js';
import { EXPENSE_CATS, incomeSource, loanDir } from './models.js';
import { advance } from './recurrence.js';

/** يحفظ ملفًا: ورقة المشاركة في iOS (حفظ في "الملفات") وإلا تنزيل مباشر */
export async function saveFile(name, mime, text) {
  const blob = new Blob([text], { type: mime });
  try {
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false; // ألغى المستخدم
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

export async function exportJSON() {
  const ok = await saveFile(`lifehub-backup-${todayStr()}.json`, 'application/json', JSON.stringify(snapshot(), null, 2));
  if (ok) await markBackupDone(); // يُسجَّل تاريخ آخر نسخة بعد نجاح الحفظ/المشاركة
  return ok;
}

const csvCell = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';

export function expensesCSV() {
  const head = ['التاريخ', 'العنوان', 'التصنيف', 'المبلغ', 'العملة', `المعادل بـ ${state.settings.baseCurrency}`, 'ملاحظة'];
  const rows = [...state.expenses]
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((e) => [
      e.date,
      csvCell(e.title),
      csvCell(EXPENSE_CATS[e.category]?.title || e.category),
      e.amount,
      e.currency,
      +(e.amount * e.rateToBase).toFixed(4),
      csvCell(e.note),
    ]);
  // BOM كي يعرض Excel العربية بشكل صحيح
  return '﻿' + [head.map(csvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export const exportCSV = () => saveFile(`lifehub-expenses-${todayStr()}.csv`, 'text/csv;charset=utf-8', expensesCSV());

/** يطبّع سجلات الدخل: LYD فقط، مصدر صالح، مبلغ رقمي (النسخ القديمة بلا income تعطي قائمة فارغة) */
const cleanIncome = (list) =>
  list.map((x) => {
    const date = typeof x.date === 'string' ? x.date : null;
    const recurrence = [1, 2, 3].includes(Number(x.recurrence)) ? Number(x.recurrence) : 0; // v1.0.5 (غائب في النسخ القديمة)
    let nextDue = recurrence && typeof x.nextDue === 'string' ? x.nextDue : null;
    if (recurrence && !nextDue && date) nextDue = advance(recurrence, date, 1);
    return {
      ...x,
      source: incomeSource(x.source),
      amount: Number(x.amount) > 0 ? Number(x.amount) : 0,
      currencyCode: 'LYD',
      date,
      note: typeof x.note === 'string' ? x.note : '',
      recurrence,
      nextDue: recurrence ? nextDue : null,
    };
  });

/** يطبّع الديون: LYD فقط، اتجاه صالح، حالة التسوية منطقية (النسخ القديمة بلا loans تعطي قائمة فارغة) */
const cleanLoans = (list) =>
  list.map((x) => {
    const isSettled = !!x.isSettled;
    return {
      ...x,
      personName: typeof x.personName === 'string' ? x.personName : '',
      direction: loanDir(x.direction),
      amount: Number(x.amount) > 0 ? Number(x.amount) : 0,
      currencyCode: 'LYD',
      date: typeof x.date === 'string' ? x.date : null,
      dueDate: typeof x.dueDate === 'string' ? x.dueDate : null,
      note: typeof x.note === 'string' ? x.note : '',
      isSettled,
      settledAt: isSettled && Number(x.settledAt) ? Number(x.settledAt) : null,
    };
  });

/** يتحقق من بنية ملف النسخة الاحتياطية ويرجع كائنًا نظيفًا أو يرمي خطأ */
export function validateBackup(data) {
  if (!data || typeof data !== 'object' || data.app !== 'LifeHub') throw new Error('الملف ليس نسخة احتياطية من LifeHub.');
  const arr = (k) => {
    if (data[k] !== undefined && !Array.isArray(data[k])) throw new Error(`حقل غير صالح: ${k}`);
    const list = data[k] || [];
    if (list.some((x) => !x || typeof x.id !== 'string')) throw new Error(`عناصر بلا معرّف في: ${k}`);
    return list;
  };
  return { settings: data.settings, tasks: arr('tasks'), ideas: arr('ideas'), expenses: arr('expenses'), needs: arr('needs'), income: cleanIncome(arr('income')), loans: cleanLoans(arr('loans')) };
}

/** يقرأ الملف ويتحقق منه دون تغيير أي بيانات */
export async function parseBackupFile(file) {
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error('الملف ليس JSON صالحًا.');
  }
  return validateBackup(json);
}

export const summarize = (d) =>
  `المهام: ${d.tasks.length} • الأفكار: ${d.ideas.length} • المصروفات: ${d.expenses.length} • الدخل: ${d.income.length} • الديون: ${d.loans.length} • الاحتياجات: ${d.needs.length}`;

/** يستورد بيانات سبق التحقق منها. mode: 'merge' | 'replace' */
export async function importParsed(data, mode) {
  await importData(data, mode);
  return data.tasks.length + data.ideas.length + data.expenses.length + data.income.length + data.loans.length + data.needs.length;
}

/** يقرأ ملف JSON ويستورده. mode: 'merge' | 'replace' */
export async function importFromFile(file, mode) {
  return importParsed(await parseBackupFile(file), mode);
}
