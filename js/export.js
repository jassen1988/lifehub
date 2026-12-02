// النسخ الاحتياطي: تصدير JSON/CSV واستيراد JSON
import { snapshot, state, importData } from './store.js';
import { todayStr } from './util.js';
import { EXPENSE_CATS } from './models.js';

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

export const exportJSON = () =>
  saveFile(`lifehub-backup-${todayStr()}.json`, 'application/json', JSON.stringify(snapshot(), null, 2));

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

/** يتحقق من بنية ملف النسخة الاحتياطية ويرجع كائنًا نظيفًا أو يرمي خطأ */
export function validateBackup(data) {
  if (!data || typeof data !== 'object' || data.app !== 'LifeHub') throw new Error('الملف ليس نسخة احتياطية من LifeHub.');
  const arr = (k) => {
    if (data[k] !== undefined && !Array.isArray(data[k])) throw new Error(`حقل غير صالح: ${k}`);
    const list = data[k] || [];
    if (list.some((x) => !x || typeof x.id !== 'string')) throw new Error(`عناصر بلا معرّف في: ${k}`);
    return list;
  };
  return { settings: data.settings, tasks: arr('tasks'), ideas: arr('ideas'), expenses: arr('expenses'), needs: arr('needs') };
}

/** يقرأ ملف JSON ويستورده. mode: 'merge' | 'replace' */
export async function importFromFile(file, mode) {
  const data = validateBackup(JSON.parse(await file.text()));
  await importData(data, mode);
  return data.tasks.length + data.ideas.length + data.expenses.length + data.needs.length;
}
