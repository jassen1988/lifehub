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
  home: { title: 'المنزل', emoji: '🏠', color: '#0A84FF' },
  groceries: { title: 'البقالة', emoji: '🛒', color: '#30D158' },
  maintenance: { title: 'الصيانة', emoji: '🔧', color: '#FF9F0A' },
  transport: { title: 'المواصلات', emoji: '🚗', color: '#BF5AF2' },
  commitments: { title: 'الالتزامات', emoji: '🗓️', color: '#FF375F' },
};

export const NEED_CATS = {
  groceries: { title: 'بقالة وغذاء', emoji: '🧺', expense: 'groceries' },
  household: { title: 'مستلزمات المنزل', emoji: '🛋️', expense: 'home' },
  maintenance: { title: 'صيانة', emoji: '🛠️', expense: 'maintenance' },
  personal: { title: 'شخصية', emoji: '🧴', expense: 'home' },
};

export const CURRENCIES = [
  { code: 'LYD', name: 'دينار ليبي' },
  { code: 'USD', name: 'دولار أمريكي' },
  { code: 'EUR', name: 'يورو' },
  { code: 'SAR', name: 'ريال سعودي' },
  { code: 'AED', name: 'درهم إماراتي' },
];

export const defaultSettings = () => ({ monthlyBudget: 0, baseCurrency: 'LYD', rates: {} });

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
