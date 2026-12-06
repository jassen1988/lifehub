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

export const EXPENSE_CATS = {
  home: { title: 'المنزل', icon: 'home', color: '#0A84FF' },
  groceries: { title: 'البقالة', icon: 'cart', color: '#30D158' },
  maintenance: { title: 'الصيانة', icon: 'wrench', color: '#FF9F0A' },
  transport: { title: 'المواصلات', icon: 'car', color: '#BF5AF2' },
  commitments: { title: 'الالتزامات', icon: 'calendar', color: '#FF375F' },
};

export const NEED_CATS = {
  groceries: { title: 'بقالة وغذاء', icon: 'basket', color: '#30D158', expense: 'groceries' },
  household: { title: 'مستلزمات المنزل', icon: 'sofa', color: '#0A84FF', expense: 'home' },
  maintenance: { title: 'صيانة', icon: 'hammer', color: '#FF9F0A', expense: 'maintenance' },
  personal: { title: 'شخصية', icon: 'user', color: '#BF5AF2', expense: 'home' },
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
  createdAt: Date.now(),
  convertedAt: null,
  ...o,
});

export const newExpense = (o = {}) => ({
  id: uid(),
  title: '',
  amount: 0,
  currency: 'LYD',
  rateToBase: 1, // لقطة سعر الصرف وقت التسجيل
  category: 'home',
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
