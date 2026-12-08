// الحالة + العمليات + المحدِّدات (selectors). المصدر الوحيد للحقيقة في الذاكرة،
// ويُحفظ كل تغيير في IndexedDB، مع لقطة احتياطية في localStorage.
import * as db from './db.js';
import { defaultSettings, newTask, newIdea, ideaKind } from './models.js';
import { spawnNext } from './recurrence.js';
import { todayStr, monthKey, addMonthsKey } from './util.js';

export const state = {
  tasks: [],
  ideas: [],
  expenses: [],
  needs: [],
  income: [], // v1.0.4: قائمة فارغة افتراضيًا للبيانات القديمة
  settings: defaultSettings(),
};

const COLL = { task: 'tasks', idea: 'ideas', expense: 'expenses', need: 'needs', income: 'income' };
const LS_KEY = 'lifehub_backup_v1';
const listeners = new Set();

export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

let backupTimer = null;
function scheduleBackup() {
  clearTimeout(backupTimer);
  backupTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(snapshot()));
    } catch {
      /* الحصة ممتلئة أو غير متاحة: IndexedDB هو الأساس */
    }
  }, 1500);
}

export function emit() {
  listeners.forEach((f) => f());
  scheduleBackup();
}

export const snapshot = () => ({
  app: 'LifeHub',
  version: 1,
  exportedAt: new Date().toISOString(),
  settings: state.settings,
  tasks: state.tasks,
  ideas: state.ideas,
  expenses: state.expenses,
  needs: state.needs,
  income: state.income,
});

function applyData(d) {
  state.tasks = d.tasks || [];
  state.ideas = d.ideas || [];
  state.expenses = d.expenses || [];
  state.needs = d.needs || [];
  state.income = d.income || [];
  state.settings = { ...defaultSettings(), ...(d.settings || {}) };
}

export async function load() {
  const [tasks, ideas, expenses, needs, income, settings] = await Promise.all([
    db.getAll('tasks'),
    db.getAll('ideas'),
    db.getAll('expenses'),
    db.getAll('needs'),
    db.getAll('income'),
    db.kvGet('settings'),
  ]);
  const empty = !tasks.length && !ideas.length && !expenses.length && !needs.length && !income.length && !settings;
  if (empty) {
    // قاعدة فارغة: قد يكون المتصفح مسحها، فنستعيد اللقطة الاحتياطية إن وُجدت
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const snap = JSON.parse(raw);
        applyData(snap);
        await db.replaceAll(snap);
        return { restoredFromBackup: true };
      }
    } catch {
      /* تجاهل */
    }
  }
  applyData({ tasks, ideas, expenses, needs, income, settings });
  return { restoredFromBackup: false };
}

// ---------- عدّاد التعديلات منذ آخر نسخة احتياطية (localStorage؛ لا يدخل في ملف النسخة) ----------
const EDITS_KEY = 'lifehub_edits_since_backup';
const SNOOZE_KEY = 'lifehub_backup_snooze_until';
export const editsSinceBackup = () => {
  try {
    return Number(localStorage.getItem(EDITS_KEY)) || 0;
  } catch {
    return 0;
  }
};
const setEdits = (n) => {
  try {
    localStorage.setItem(EDITS_KEY, String(n));
  } catch {
    /* تجاهل */
  }
};
export const BACKUP_DAYS = 14;
export const BACKUP_EDITS = 30;

/** حالة النسخ الاحتياطي: due عند مرور ١٤ يومًا (مع تعديل واحد على الأقل) أو ٣٠ تعديلًا جديدًا */
export function backupStatus() {
  const total = state.tasks.length + state.ideas.length + state.expenses.length + state.needs.length + state.income.length;
  const last = state.settings.lastBackupAt;
  const edits = editsSinceBackup();
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
  let reason = null;
  if (total) {
    if (last ? days >= BACKUP_DAYS && edits > 0 : edits >= 15) reason = 'days';
    if (edits >= BACKUP_EDITS) reason = 'edits';
  }
  let snoozed = false;
  try {
    snoozed = Number(localStorage.getItem(SNOOZE_KEY)) > Date.now();
  } catch {
    /* تجاهل */
  }
  return { total, last, edits, days, due: !!reason, reason, snoozed };
}
export function snoozeBackupNudge(days = 3) {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + days * 86400000));
  } catch {
    /* تجاهل */
  }
}

// ---------- عمليات عامة ----------
export async function save(kind, obj) {
  const list = state[COLL[kind]];
  const i = list.findIndex((x) => x.id === obj.id);
  if (i >= 0) list[i] = obj;
  else list.push(obj);
  setEdits(editsSinceBackup() + 1);
  emit();
  await db.put(COLL[kind], obj);
}

/** يحذف ويرجع نسخة من العنصر المحذوف (لاستعادته عند التراجع) */
export async function remove(kind, id) {
  const gone = state[COLL[kind]].find((x) => x.id === id);
  state[COLL[kind]] = state[COLL[kind]].filter((x) => x.id !== id);
  setEdits(editsSinceBackup() + 1);
  emit();
  await db.del(COLL[kind], id);
  return gone ? { ...gone } : null;
}

export const find = (kind, id) => state[COLL[kind]].find((x) => x.id === id);

export async function saveSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  emit();
  await db.kvSet('settings', state.settings);
}

export async function importData(data, mode) {
  if (mode === 'replace') {
    await db.replaceAll(data);
    applyData(data);
  } else {
    await db.mergeAll(data);
    const merge = (cur, inc) => {
      const m = new Map(cur.map((x) => [x.id, x]));
      (inc || []).forEach((x) => m.set(x.id, x));
      return [...m.values()];
    };
    state.tasks = merge(state.tasks, data.tasks);
    state.ideas = merge(state.ideas, data.ideas);
    state.expenses = merge(state.expenses, data.expenses);
    state.needs = merge(state.needs, data.needs);
    state.income = merge(state.income, data.income);
    if (data.settings) state.settings = { ...state.settings, ...data.settings };
  }
  emit();
}

export async function wipeAll() {
  await db.replaceAll({ tasks: [], ideas: [], expenses: [], needs: [], income: [], settings: defaultSettings() });
  applyData({});
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    /* تجاهل */
  }
  emit();
}

// ---------- منطق المهام ----------
/** تبديل الإنجاز، وإنشاء النسخة التالية للمهام المتكررة */
export async function toggleTask(id) {
  const t = find('task', id);
  if (!t) return null;
  t.isDone = !t.isDone;
  t.completedAt = t.isDone ? Date.now() : null;
  let spawned = null;
  if (t.isDone) {
    const next = spawnNext(t, todayStr());
    if (next) {
      t.nextSpawned = true;
      spawned = next;
      await save('task', next);
    }
  }
  await save('task', t);
  return spawned; // النسخة المتكررة المنشأة (إن وُجدت) كي يستطيع «تراجع» حذفها
}

export async function togglePin(kind, id) {
  const o = find(kind, id);
  if (!o) return;
  o.pinned = !o.pinned;
  await save(kind, o);
}

export async function toggleStep(ideaId, stepId) {
  const i = find('idea', ideaId);
  const s = i?.steps?.find((x) => x.id === stepId);
  if (!s) return;
  s.done = !s.done;
  await save('idea', i);
}

/** يحوّل فكرة إلى مهمة. today=true → مهمة اليوم، false → مهمة بلا تاريخ في قائمة المهام */
export async function convertIdea(id, { today = true } = {}) {
  const idea = find('idea', id);
  if (!idea || idea.convertedAt) return;
  await save(
    'task',
    newTask({ title: idea.title, notes: idea.notes, dueDate: today ? todayStr() : idea.date || null, pinned: !!idea.pinned, sourceIdeaId: idea.id })
  );
  idea.convertedAt = Date.now();
  await save('idea', idea);
}

export async function moveTaskToToday(id) {
  const t = find('task', id);
  if (!t) return;
  t.dueDate = todayStr();
  await save('task', t);
}

/** ينقل المهام غير المنجزة (المتأخرة أو بلا تاريخ) إلى اليوم. يرجع عدد ما نُقل */
export async function moveToToday(which, context = null) {
  const today = todayStr();
  const pick = (t) =>
    !t.isDone &&
    (!context || t.context === context) &&
    (which === 'overdue' ? t.dueDate && t.dueDate < today : !t.dueDate);
  const list = state.tasks.filter(pick);
  for (const t of list) {
    t.dueDate = today;
    await save('task', t);
  }
  return list.length;
}

export const markBackupDone = () => {
  setEdits(0);
  return saveSettings({ lastBackupAt: Date.now() });
};
export const hasExpenseForNeed = (needId) => state.expenses.some((e) => e.sourceNeedId === needId);

// ---------- محدِّدات ----------
export const rateFor = (code) =>
  code === state.settings.baseCurrency ? 1 : Number(state.settings.rates[code]) || 1;

const byPriorityDesc = (a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.priority - a.priority || a.createdAt - b.createdAt;

export function todayTasks() {
  const today = todayStr();
  return state.tasks
    .filter((t) => t.dueDate && (t.dueDate === today || (t.dueDate < today && !t.isDone)))
    .sort((a, b) => Number(a.isDone) - Number(b.isDone) || byPriorityDesc(a, b));
}

export function upcomingGroups() {
  const today = todayStr();
  const map = new Map();
  for (const t of state.tasks) {
    if (t.isDone || !t.dueDate || t.dueDate <= today) continue;
    if (!map.has(t.dueDate)) map.set(t.dueDate, []);
    map.get(t.dueDate).push(t);
  }
  return [...map.keys()].sort().map((day) => ({ day, tasks: map.get(day).sort(byPriorityDesc) }));
}

export const undatedTasks = () =>
  state.tasks.filter((t) => !t.isDone && !t.dueDate).sort(byPriorityDesc);

export const inContext = (list, ctx) => (ctx ? list.filter((t) => t.context === ctx) : list);
export const overdueTasks = () => {
  const today = todayStr();
  return state.tasks.filter((t) => !t.isDone && t.dueDate && t.dueDate < today);
};

/** نسبة الإنجاز الكلية لكل المهام */
export function overallProgress() {
  const total = state.tasks.length;
  const done = state.tasks.filter((t) => t.isDone).length;
  return { total, done, open: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
}

const taskOpenPinned = (t) => t.pinned && !t.isDone;
const ideaOpenPinned = (i) => i.pinned && !i.convertedAt;
export const pinnedItems = () => [
  ...state.tasks.filter(taskOpenPinned).sort(byPriorityDesc).map((obj) => ({ type: 'task', obj })),
  ...state.ideas.filter(ideaOpenPinned).sort((a, b) => b.createdAt - a.createdAt).map((obj) => ({ type: 'idea', obj })),
];
export const isPinnedOpen = (t) => taskOpenPinned(t);

export const ideasOfKind = (kind) => state.ideas.filter((i) => !kind || ideaKind(i) === kind);

/** مقارنة إنفاق شهر بالشهر السابق. للشهر الحالي: حتى نفس اليوم من الشهر السابق (مقارنة عادلة) */
export function monthCompare(key) {
  const prevKey = addMonthsKey(key, -1);
  const today = todayStr();
  const partial = key === monthKey(today);
  const dayLimit = partial ? Number(today.slice(8, 10)) : 99;
  const cur = sumBase(expensesInMonth(key));
  const prev = sumBase(expensesInMonth(prevKey).filter((e) => Number(e.date.slice(8, 10)) <= dayLimit));
  const diff = cur - prev;
  return { cur, prev, diff, pct: prev > 0 ? (diff / prev) * 100 : null, partial, prevKey, hasPrev: prev > 0 };
}

export const remainingToday = () => todayTasks().filter((t) => !t.isDone).length;

export function urgentNeeds(limit = 3) {
  return state.needs
    .filter((n) => !n.isBought)
    .sort((a, b) => b.urgency - a.urgency || a.createdAt - b.createdAt)
    .slice(0, limit);
}

export const sumBase = (list) => list.reduce((s, e) => s + e.amount * e.rateToBase, 0);
export const incomeInMonth = (key) => state.income.filter((x) => x.date && monthKey(x.date) === key);
export const sumIncome = (list) => list.reduce((a, x) => a + (Number(x.amount) || 0), 0); // كله LYD
export const expensesInMonth = (key) => state.expenses.filter((e) => e.date && monthKey(e.date) === key);
export const spendToday = () => sumBase(state.expenses.filter((e) => e.date === todayStr()));

export function categoryTotals(key) {
  const list = expensesInMonth(key);
  const totals = {};
  for (const e of list) totals[e.category] = (totals[e.category] || 0) + e.amount * e.rateToBase;
  return Object.entries(totals)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

export function lastMonths(n = 6) {
  const cur = monthKey(todayStr());
  return Array.from({ length: n }, (_, i) => {
    const key = addMonthsKey(cur, i - (n - 1));
    return { key, total: sumBase(expensesInMonth(key)) };
  });
}

export const earliestExpenseMonth = () => {
  const dates = state.expenses.map((e) => e.date).filter(Boolean).sort();
  return dates.length ? monthKey(dates[0]) : null;
};

export const allTags = () => [...new Set(state.ideas.flatMap((i) => i.tags))].sort((a, b) => a.localeCompare(b, 'ar'));

export { newTask, newIdea };
