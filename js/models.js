// الثوابت وصانعات الكائنات (بلا اعتماد على أي وحدة أخرى لتفادي الدوران)
import { uid } from './util.js';

export const PRIORITIES = [
  { id: 0, title: 'منخفضة', color: 'var(--gray)' },
  { id: 1, title: 'متوسطة', color: 'var(--orange)' },
  { id: 2, title: 'عالية', color: 'var(--red)' },
];

export const RECURRENCE = ['بدون تكرار', 'يوميًا', 'أسبوعيًا', 'شهريًا'];

export const IDEA_STATUS = {
  raw: { title: 'خام', color: 'var(--gray)' },
  exploring: { title: 'قيد الاستكشاف', color: 'var(--blue)' },
  ready: { title: 'جاهزة', color: 'var(--green)' },
};

// أنواع الأفكار. السجلات القديمة بلا kind تُعامل كـ «فكرة».
export const IDEA_KINDS = {
  idea: { title: 'فكرة', icon: 'bulb', color: '#FF9F0A' },
  event: { title: 'حدث', icon: 'calendar', color: '#FF375F' },
  project: { title: 'مشروع', icon: 'folder', color: '#5E5CE6' },
  goal: { title: 'هدف', icon: 'target', color: '#30D158' },
};
export const ideaKind = (i) => (IDEA_KINDS[i?.kind] ? i.kind : 'idea');
export const hasSteps = (kind) => kind === 'project' || kind === 'goal';
/** الاسم الظاهر: التعبير المخصّص إن وُجد وإلا اسم النوع */
export const ideaLabel = (i) => (i.label && i.label.trim()) || IDEA_KINDS[ideaKind(i)].title;
export const stepProgress = (i) => {
  const steps = Array.isArray(i.steps) ? i.steps : [];
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : 0 };
};

// تصنيفات المصروف. legacy = مفاتيح قديمة تبقى معروضة للسجلات الموجودة ولا تُعرض للإضافة الجديدة.
export const EXPENSE_CATS = {
  home: { title: 'المنزل والاحتياجات', icon: 'home', color: '#0A84FF' },
  food: { title: 'الطعام', icon: 'basket', color: '#30D158' },
  transport: { title: 'المواصلات والسيارة', icon: 'car', color: '#BF5AF2' },
  work: { title: 'العمل', icon: 'briefcase', color: '#5E5CE6' },
  health: { title: 'الصحة', icon: 'heart', color: '#FF375F' },
  other: { title: 'أخرى', icon: 'tag', color: '#8E8E93' },
  groceries: { title: 'البقالة', icon: 'cart', color: '#34C759', legacy: true },
  maintenance: { title: 'الصيانة', icon: 'wrench', color: '#FF9F0A', legacy: true },
  commitments: { title: 'الالتزامات', icon: 'calendar', color: '#FF6482', legacy: true },
};
export const expenseCat = (k) => EXPENSE_CATS[k] || EXPENSE_CATS.other;
/** خيارات الاختيار: الحالية فقط + القديمة إن كانت قيمة السجل نفسه */
export const expenseCatEntries = (current) =>
  Object.entries(EXPENSE_CATS)
    .filter(([k, c]) => !c.legacy || k === current)
    .map(([k, c]) => [k, c.title]);

export const NEED_CATS = {
  groceries: { title: 'بقالة وغذاء', icon: 'basket', color: '#30D158', expense: 'food' },
  household: { title: 'مستلزمات المنزل', icon: 'sofa', color: '#0A84FF', expense: 'home' },
  maintenance: { title: 'صيانة', icon: 'hammer', color: '#FF9F0A', expense: 'home' },
  personal: { title: 'شخصية', icon: 'user', color: '#BF5AF2', expense: 'other' },
};

// سياق المهمة (اختياري). المهام القديمة بلا حقل context تُعامل كـ null.
export const CONTEXTS = {
  office: { title: 'مكتب', icon: 'briefcase', color: '#5E5CE6' },
  field: { title: 'ميداني', icon: 'map-pin', color: '#FF9F0A' },
  home: { title: 'المنزل', icon: 'home', color: '#30D158' },
  personal: { title: 'شخصي', icon: 'user', color: '#FF375F' },
};

export const CURRENCIES = [
  { code: 'LYD', name: 'دينار ليبي' },
  { code: 'USD', name: 'دولار أمريكي' },
  { code: 'EUR', name: 'يورو' },
  { code: 'SAR', name: 'ريال سعودي' },
  { code: 'AED', name: 'درهم إماراتي' },
];

export const defaultSettings = () => ({ monthlyBudget: 0, baseCurrency: 'LYD', rates: {}, lastBackupAt: null });

// ---------- صانعات ----------
// التواريخ: dueDate / date نص YYYY-MM-DD محلي. reminderAt: ميلي ثانية.

export const newTask = (o = {}) => ({
  id: uid(),
  title: '',
  notes: '',
  dueDate: null,
  priority: 1,
  isDone: false,
  createdAt: Date.now(),
  completedAt: null,
  reminderAt: null,
  firedFor: null, // آخر reminderAt أُطلق تذكيره (يمنع التكرار)
  context: null,
  pinned: false,
  focused: false, // تركيز نشط حتى الإنجاز (مهمة واحدة فقط في كل مرة)
  recurrence: 0,
  nextSpawned: false,
  sourceIdeaId: null,
  ...o,
});

export const newIdea = (o = {}) => ({
  id: uid(),
  title: '',
  notes: '',
  status: 'raw',
  tags: [],
  kind: 'idea', // idea | event | project | goal
  label: '', // تعبير مخصّص أدق يصف العنصر (اختياري)
  date: null, // تاريخ الحدث/الموعد (اختياري)
  pinned: false,
  steps: [], // [{id,title,done}] للمشروع/الهدف
  lastStep: '', // «آخر خطوة»: أين توقف العمل
  lastStepAt: null,
  createdAt: Date.now(),
  convertedAt: null,
  ...o,
});

// الدخل: بالدينار الليبي (LYD / د.ل.) فقط، بلا تعدد عملات.
// الدخل المتكرر: السجل ذو recurrence>0 هو «القالب»، وnextDue موعد الاستحقاق القادم (يُسجَّل بنقرة من تبويب المالية).
export const INCOME_SOURCES = {
  'راتب': { icon: 'wallet', color: '#0A84FF' },
  'عمل حر': { icon: 'briefcase', color: '#FF9F0A' },
  'هدية': { icon: 'sparkles', color: '#FF375F' },
  'أخرى': { icon: 'tag', color: '#8E8E93' },
};
export const incomeSource = (s) => (INCOME_SOURCES[s] ? s : 'أخرى');
export const newIncome = (o = {}) => ({
  id: uid(),
  source: 'راتب',
  amount: 0,
  currencyCode: 'LYD',
  date: null,
  note: '',
  recurrence: 0, // 0 بدون، 1 يوميًا، 2 أسبوعيًا، 3 شهريًا (نفس نمط المهام)
  nextDue: null, // YYYY-MM-DD
  ...o,
});

// الديون والأمانات (LYD فقط). direction: «لي» = أطلب من الشخص، «عليّ» = أدين له.
export const LOAN_DIRS = ['لي', 'عليّ'];
export const loanDir = (d) => (LOAN_DIRS.includes(d) ? d : 'لي');
export const newLoan = (o = {}) => ({
  id: uid(),
  personName: '',
  direction: 'لي',
  amount: 0,
  currencyCode: 'LYD',
  date: null,
  dueDate: null,
  note: '',
  isSettled: false,
  settledAt: null,
  ...o,
});

export const newStep = (title) => ({ id: uid(), title, done: false });

export const newExpense = (o = {}) => ({
  id: uid(),
  title: '',
  amount: 0,
  currency: 'LYD',
  rateToBase: 1, // لقطة سعر الصرف وقت التسجيل
  category: 'other',
  date: null,
  note: '',
  sourceNeedId: null,
  createdAt: Date.now(),
  ...o,
});

export const newNeed = (o = {}) => ({
  id: uid(),
  title: '',
  category: 'groceries',
  urgency: 1,
  isBought: false,
  estimatedPrice: null,
  createdAt: Date.now(),
  boughtAt: null,
  ...o,
});
