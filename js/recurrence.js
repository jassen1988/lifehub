import { addDaysStr, addMonthsStr, toDateStr } from './util.js';
import { newTask } from './models.js';

/** يزيح تاريخًا نصيًا `steps` دورة دفعة واحدة من الأصل (أدق للأشهر من الإزاحة المتكررة) */
export function advance(rule, dateStr, steps) {
  switch (rule) {
    case 1: return addDaysStr(dateStr, steps);
    case 2: return addDaysStr(dateStr, 7 * steps);
    case 3: return addMonthsStr(dateStr, steps);
    default: return dateStr;
  }
}

/**
 * ينشئ النسخة التالية لمهمة متكررة منجزة (أو null).
 * - يتقدم دورة واحدة على الأقل، وأكثر إن كانت المهمة متأخرة، فلا تولد نسخة في الماضي.
 * - لا ينشئ شيئًا إن كان nextSpawned مضبوطًا (يمنع التكرار المزدوج عند إعادة الفتح ثم الإنجاز).
 */
export function spawnNext(task, today) {
  const rule = task.recurrence;
  if (!rule || task.nextSpawned) return null;

  const base = task.dueDate || today;
  let steps = 1;
  while (advance(rule, base, steps) < today && steps < 1000) steps++;

  let reminderAt = null;
  if (task.reminderAt) {
    const r = new Date(task.reminderAt);
    const nd = advance(rule, toDateStr(r), steps);
    const [y, m, d] = nd.split('-').map(Number);
    reminderAt = new Date(y, m - 1, d, r.getHours(), r.getMinutes()).getTime();
  }

  return newTask({
    title: task.title,
    notes: task.notes,
    priority: task.priority,
    context: task.context || null,
    recurrence: rule,
    dueDate: advance(rule, base, steps),
    reminderAt,
  });
}
