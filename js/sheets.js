// الأوراق السفلية: الإضافة السريعة، تعديل (مهمة/فكرة/مصروف/حاجة)، تسجيل السعر، الرقم السري
import { state, save, remove, find, toggleTask, rateFor, convertIdea } from './store.js';
import { newTask, newIdea, newExpense, newNeed, newIncome, INCOME_SOURCES, incomeSource, newStep, CONTEXTS, PRIORITIES, RECURRENCE, IDEA_STATUS, IDEA_KINDS, ideaKind, hasSteps, EXPENSE_CATS, expenseCatEntries, NEED_CATS, CURRENCIES } from './models.js';
import { openSheet, closeSheet, toast, undoToast, field, select, picker, toggle, formWrap, section, bindConditional, icon } from './ui.js';
import { esc, todayStr, addDaysStr, parseAmount, msToLocalInput, localInputToMs } from './util.js';
import { taskToICS } from './notify.js';
import { saveFile } from './export.js';
import * as lock from './lock.js';

const entries = (obj) => Object.entries(obj).map(([k, v]) => [k, v.title]);
const currencyOptions = () => CURRENCIES.map((c) => [c.code, `${c.code} — ${c.name}`]);
const textInput = (name, value = '', placeholder = '', extra = '') =>
  `<input type="text" name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${extra}>`;
const textarea = (name, value = '', placeholder = '') =>
  `<textarea name="${name}" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
const splitTags = (s) =>
  String(s || '')
    .split(/[,،]/)
    .map((x) => x.trim())
    .filter(Boolean);

/** قسم قابل للطي للتفاصيل الإضافية */
const more = (inner, open = false) =>
  `<details class="more"${open ? ' open' : ''}><summary>${icon('chev-d')}<span>تفاصيل إضافية</span><small class="muted">تاريخ، تكرار، ملاحظات…</small></summary>${inner}</details>`;

/** منتقي تصنيف المصروف (شرائح بأيقونات) */
const catPicker = (current) =>
  `<div class="pickrow"><small class="muted">التصنيف</small>${picker(
    'category',
    expenseCatEntries(current).map(([k, l]) => [k, l, EXPENSE_CATS[k].icon, EXPENSE_CATS[k].color]),
    current
  )}</div>`;

const sourcePicker = (current) =>
  `<div class="pickrow"><small class="muted">المصدر</small>${picker('source', Object.entries(INCOME_SOURCES).map(([k, v]) => [k, k, v.icon, v.color]), incomeSource(current))}</div>`;

/** حذف مع شريط تراجع بدل نافذة التأكيد */
async function deleteUndoable(kind, id, msg) {
  const gone = await remove(kind, id);
  closeSheet();
  if (gone) undoToast(msg, () => save(kind, gone));
}

// ---------- الاختصارات النصية: «مراجعة العقد !  #مكتب» ----------
function parseQuick(raw) {
  let title = String(raw || '').trim();
  let priority = null;
  let context = null;
  const byTitle = Object.fromEntries(Object.entries(CONTEXTS).map(([k, c]) => [c.title, k]));
  title = title.replace(/(^|\s)#(\S+)/g, (m, sp, w) => {
    if (byTitle[w]) {
      context = byTitle[w];
      return sp;
    }
    return m;
  });
  title = title.trim();
  if (/\s*!+$/.test(title)) {
    priority = 2;
    title = title.replace(/\s*!+$/, '');
  }
  return { title: title.trim().replace(/\s{2,}/g, ' '), priority, context };
}

// ---------- حقول المهمة المشتركة ----------
function defaultReminder(due) {
  const [y, m, d] = (due || todayStr()).split('-').map(Number);
  const nine = new Date(y, m - 1, d, 9, 0).getTime();
  return nine > Date.now() ? nine : Date.now() + 3600000;
}

function taskFields(t) {
  return section(`
    ${field('الأولوية', select('priority', PRIORITIES.map((p) => [p.id, p.title]), t.priority ?? 1))}
    ${field('السياق (وصف فقط)', select('context', [['', 'بدون'], ...Object.entries(CONTEXTS).map(([k, c]) => [k, c.title])], t.context || ''))}
    ${toggle('pinned', 'تثبيت كعاجلة', !!t.pinned)}
    ${toggle('hasDue', 'تاريخ الاستحقاق', !!t.dueDate)}
    <div data-when="hasDue">${field('التاريخ', `<input type="date" name="dueDate" value="${t.dueDate || todayStr()}">`)}</div>
    ${field('التكرار', select('recurrence', RECURRENCE.map((l, i) => [i, l]), t.recurrence || 0))}
    ${toggle('hasReminder', 'تذكير', !!t.reminderAt)}
    <div data-when="hasReminder">${field('وقت التذكير', `<input type="datetime-local" name="reminderAt" value="${msToLocalInput(t.reminderAt || defaultReminder(t.dueDate))}">`)}</div>
  `, 'التكرار (يوميًا/أسبوعيًا/شهريًا) يتطلب تاريخ استحقاق. عند إنجاز مهمة متكررة تُنشأ التالية تلقائيًا.');
}

function bindTaskFields(root) {
  const f = root.querySelector('form').elements;
  const apply = bindConditional(root);
  f.recurrence.addEventListener('change', () => {
    if (Number(f.recurrence.value) !== 0) {
      f.hasDue.checked = true;
      apply();
    }
  });
  f.hasDue.addEventListener('change', () => {
    if (!f.hasDue.checked) f.recurrence.value = '0';
  });
  f.hasReminder.addEventListener('change', () => {
    if (f.hasReminder.checked) f.reminderAt.value = msToLocalInput(defaultReminder(f.hasDue.checked ? f.dueDate.value : null));
  });
  // شرائح التاريخ السريع (في الإضافة السريعة فقط)
  const qd = root.querySelectorAll('[data-qd]');
  qd.forEach((b) =>
    b.addEventListener('click', () => {
      const v = b.dataset.qd;
      if (v === 'none') {
        f.hasDue.checked = false;
        f.recurrence.value = '0';
      } else {
        f.hasDue.checked = true;
        f.dueDate.value = v === 'today' ? todayStr() : addDaysStr(todayStr(), 1);
      }
      apply();
      qd.forEach((x) => x.classList.toggle('on', x === b));
    })
  );
}

function readTaskFields(f) {
  const hasDue = f.hasDue.checked;
  return {
    priority: Number(f.priority.value),
    context: f.context.value || null,
    pinned: f.pinned.checked,
    dueDate: hasDue ? f.dueDate.value || todayStr() : null,
    recurrence: hasDue ? Number(f.recurrence.value) : 0,
    reminderAt: f.hasReminder.checked ? localInputToMs(f.reminderAt.value) : null,
  };
}

// ---------- حقول الفكرة/الحدث/المشروع/الهدف ----------
const kindPicker = (kind) =>
  `<div class="pickrow"><small class="muted">النوع</small>${picker('kind', Object.entries(IDEA_KINDS).map(([k, v]) => [k, v.title, v.icon, v.color]), kind)}</div>`;

function stepsEditor() {
  return `<div class="steps-ed" data-steps>
    <div class="steps-list"></div>
    <div class="step-add"><input type="text" placeholder="أضف خطوة فرعية…" data-step-input><button type="button" class="pill" data-step-add>${icon('plus')}إضافة</button></div>
  </div>`;
}

/** يربط محرّر الخطوات ويرجع دالة تقرأ الخطوات الحالية (مع أي نص معلّق) */
function bindSteps(root, initial = []) {
  let steps = initial.map((s) => ({ ...s }));
  const box = root.querySelector('[data-steps]');
  if (!box) return () => steps;
  const list = box.querySelector('.steps-list');
  const inp = box.querySelector('[data-step-input]');
  const draw = () => {
    list.innerHTML = steps
      .map(
        (s) => `<div class="step-ed ${s.done ? 'on' : ''}"><button type="button" class="box-btn" data-sd="${s.id}" aria-label="تبديل الإنجاز">${s.done ? icon('check') : ''}</button><span class="grow">${esc(s.title)}</span><button type="button" class="icon-btn" data-sx="${s.id}" aria-label="حذف الخطوة">${icon('x')}</button></div>`
      )
      .join('');
  };
  const add = () => {
    const t = inp.value.trim();
    if (!t) return;
    steps.push(newStep(t));
    inp.value = '';
    draw();
  };
  box.querySelector('[data-step-add]').addEventListener('click', add);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  });
  list.addEventListener('click', (e) => {
    const d = e.target.closest('[data-sd]');
    const x = e.target.closest('[data-sx]');
    if (d) {
      const s = steps.find((v) => v.id === d.dataset.sd);
      if (s) s.done = !s.done;
      draw();
    } else if (x) {
      steps = steps.filter((v) => v.id !== x.dataset.sx);
      draw();
    }
  });
  draw();
  return () => {
    add();
    return steps;
  };
}

/** تفاصيل الفكرة (داخل القسم القابل للطي): الحالة، الوسوم، التاريخ، الخطوات، الملاحظات، التثبيت */
function ideaDetails(i) {
  const kind = ideaKind(i);
  return (
    section(
      field('الحالة', select('status', entries(IDEA_STATUS), i.status || 'raw')) +
        field('الوسوم', textInput('tags', (i.tags || []).join('، '), 'مفصولة بفاصلة')) +
        toggle('pinned', 'تثبيت كعاجلة', !!i.pinned) +
        toggle('hasDate', 'تاريخ / موعد', !!i.date) +
        `<div data-when="hasDate">${field('التاريخ', `<input type="date" name="date" value="${i.date || todayStr()}">`)}</div>`
    ) +
    `<div data-steps-wrap ${hasSteps(kind) || (i.steps || []).length ? '' : 'hidden'}>${section(`<div class="field col"><span>${icon('list')}الخطوات الفرعية (تقدّم ٣/٥)</span></div>${stepsEditor()}`)}</div>` +
    section(textarea('notes', i.notes, 'ملاحظات'))
  );
}

function bindIdeaFields(root, steps) {
  const f = root.querySelector('form').elements;
  const apply = bindConditional(root);
  const wrap = root.querySelector('[data-steps-wrap]');
  f.kind.addEventListener('change', () => {
    const k = f.kind.value;
    if (k === 'event' && !f.hasDate.checked) {
      f.hasDate.checked = true;
      apply();
    }
    wrap.hidden = !(hasSteps(k) || root.querySelector('.step-ed'));
  });
  return bindSteps(root, steps);
}

function readIdeaFields(f, getSteps) {
  return {
    kind: f.kind.value,
    label: (f.label.value || '').trim(),
    status: f.status.value,
    tags: splitTags(f.tags.value),
    pinned: f.pinned.checked,
    date: f.hasDate.checked ? f.date.value || todayStr() : null,
    notes: f.notes.value.trim(),
    steps: getSteps(),
  };
}

const need = (cond, msg) => {
  if (!cond) toast(msg);
  return !!cond;
};

// ---------- الإضافة السريعة ----------
const KINDS = [
  ['task', 'مهمة'],
  ['idea', 'فكرة'],
  ['expense', 'مصروف'],
  ['income', 'دخل'],
  ['need', 'حاجة'],
];
const PLACEHOLDER = { task: 'ماذا يجب أن تنجز؟', idea: 'ما فكرتك أو حدثك أو مشروعك؟', expense: 'على ماذا صرفت؟', income: 'ملاحظة (اختياري) — مثال: راتب ديسمبر', need: 'ماذا تحتاج؟' };

function quickFields(kind, preset = {}) {
  const base = state.settings.baseCurrency;
  switch (kind) {
    case 'task':
      return (
        section(`<div class="qd"><button type="button" class="chip" data-qd="today">اليوم</button><button type="button" class="chip" data-qd="tomorrow">غدًا</button><button type="button" class="chip on" data-qd="none">بدون تاريخ</button></div>`,
          'اختصارات: اكتب ! في آخر العنوان للأولوية العالية، أو #مكتب #ميداني #المنزل #شخصي لتحديد السياق.') +
        more(section(textarea('notes', '', 'ملاحظات (اختياري)')) + taskFields({}))
      );
    case 'idea': {
      const k = preset.ideaKind || 'idea';
      return (
        section(kindPicker(k) + `<div class="field"><span>تعبير أدق</span>${textInput('label', '', 'اختياري: رحلة، مبادرة، موعد…')}</div>`) +
        more(ideaDetails({ kind: k, status: 'raw', tags: [], steps: [], date: k === 'event' ? todayStr() : null }), k === 'project' || k === 'goal' || k === 'event')
      );
    }
    case 'income':
      return (
        section(`<div class="field"><span>المبلغ (د.ل.)</span><input type="text" inputmode="decimal" name="amount" placeholder="0" class="amount"></div>`) +
        section(sourcePicker('راتب')) +
        more(section(field('التاريخ', `<input type="date" name="date" value="${todayStr()}">`)))
      );
    case 'expense':
      return (
        section(
          `<div class="field"><span>المبلغ</span><div class="inline">
          <input type="text" inputmode="decimal" name="amount" placeholder="0" class="amount">
          ${select('currency', currencyOptions(), base)}</div></div>`
        ) +
        section(catPicker('food')) +
        more(section(field('التاريخ', `<input type="date" name="date" value="${todayStr()}">`) + textarea('note', '', 'ملاحظة (اختياري)')))
      );
    default:
      return (
        section(field('التصنيف', select('category', entries(NEED_CATS), 'groceries')) + field('الأهمية', select('urgency', PRIORITIES.map((p) => [p.id, p.title]), 1))) +
        more(section(field('سعر تقديري', `<input type="text" inputmode="decimal" name="estimatedPrice" placeholder="اختياري">`)))
      );
  }
}

export function openQuickAdd(initialKind = 'task', preset = {}) {
  let kind = initialKind;
  let getSteps = () => [];
  const body = `
    <div class="seg" id="qa-kind">${KINDS.map(([k, l]) => `<button type="button" data-kind="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div>
    <form class="form" novalidate autocomplete="off">
      ${section(`<input type="text" name="title" class="title-input" placeholder="${PLACEHOLDER[kind]}">`)}
      <div id="qa-fields">${quickFields(kind, preset)}</div>
      <button type="submit" class="sr-only" tabindex="-1">حفظ</button>
    </form>`;

  openSheet({
    title: 'إضافة سريعة',
    body,
    onMount(el) {
      const form = el.querySelector('form');
      const bindKind = () => {
        getSteps = () => [];
        if (kind === 'task') bindTaskFields(el);
        else if (kind === 'idea') getSteps = bindIdeaFields(el, []);
      };
      const mountFields = () => {
        el.querySelector('#qa-fields').innerHTML = quickFields(kind, preset);
        form.elements.title.placeholder = PLACEHOLDER[kind];
        bindKind();
      };
      bindKind();
      el.querySelector('#qa-kind').addEventListener('click', (e) => {
        const b = e.target.closest('[data-kind]');
        if (!b || b.dataset.kind === kind) return;
        kind = b.dataset.kind;
        el.querySelectorAll('#qa-kind button').forEach((x) => x.classList.toggle('on', x === b));
        mountFields();
      });
      setTimeout(() => form.elements.title.focus(), 350);
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const raw = f.title.value.trim();
      if (kind !== 'income' && !need(raw, 'اكتب عنوانًا أولًا')) return false;
      if (kind === 'task') {
        const q = parseQuick(raw);
        if (!need(q.title, 'اكتب عنوانًا أولًا')) return false;
        const fields = readTaskFields(f);
        if (q.priority !== null) fields.priority = q.priority;
        if (q.context) fields.context = q.context;
        await save('task', newTask({ title: q.title, notes: f.notes.value.trim(), ...fields }));
      } else if (kind === 'idea') {
        await save('idea', newIdea({ title: raw, ...readIdeaFields(f, getSteps) }));
      } else if (kind === 'income') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        await save('income', newIncome({ source: f.source.value, amount, currencyCode: 'LYD', date: f.date.value || todayStr(), note: raw }));
      } else if (kind === 'expense') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        const currency = f.currency.value;
        await save('expense', newExpense({ title: raw, amount, currency, rateToBase: rateFor(currency), category: f.category.value, date: f.date.value || todayStr(), note: f.note.value.trim() }));
      } else {
        const est = parseAmount(f.estimatedPrice.value);
        await save('need', newNeed({ title: raw, category: f.category.value, urgency: Number(f.urgency.value), estimatedPrice: est > 0 ? est : null }));
      }
      toast('تمت الإضافة', 1800);
      return true;
    },
  });
}

// ---------- تعديل مهمة ----------
export function openEditTask(id) {
  const t = find('task', id);
  if (!t) return;
  const body = formWrap(`
    ${section(textInput('title', t.title, 'العنوان') + textarea('notes', t.notes, 'ملاحظات'))}
    <div id="task-fields">${taskFields(t)}</div>
    ${section(toggle('isDone', 'منجزة', t.isDone))}
    ${section(`<button type="button" class="btn" data-x="ics">${icon('calendar-plus')}أضف إلى تقويم iPhone (تنبيه يعمل في الخلفية)</button>`)}
    ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف المهمة</button>`)}
  `);
  openSheet({
    title: 'تعديل المهمة',
    body,
    onMount(el) {
      bindTaskFields(el);
      const f = el.querySelector('form').elements;
      el.querySelector('[data-x=ics]').addEventListener('click', async () => {
        const tmp = { ...t, title: f.title.value.trim() || t.title, notes: f.notes.value, ...readTaskFields(f) };
        const ics = taskToICS(tmp);
        if (!ics) return toast('حدّد تاريخًا أو تذكيرًا أولًا');
        await saveFile('lifehub-task.ics', 'text/calendar', ics);
      });
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('task', t.id, 'حُذفت المهمة'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const title = f.title.value.trim();
      if (!need(title, 'اكتب عنوانًا')) return false;
      const patch = readTaskFields(f);
      const cur = find('task', t.id);
      if (patch.reminderAt !== cur.reminderAt) cur.firedFor = null;
      Object.assign(cur, { title, notes: f.notes.value.trim() }, patch);
      await save('task', cur);
      if (f.isDone.checked !== cur.isDone) await toggleTask(cur.id); // يشغّل منطق التكرار
      return true;
    },
  });
}

// ---------- تعديل فكرة / حدث / مشروع / هدف ----------
export function openEditIdea(id) {
  const i = find('idea', id);
  if (!i) return;
  const kind = ideaKind(i);
  let getSteps = () => i.steps || [];
  openSheet({
    title: `تعديل ${IDEA_KINDS[kind].title}`,
    body: formWrap(`
      ${section(textInput('title', i.title, 'العنوان'))}
      ${section(kindPicker(kind) + `<div class="field"><span>تعبير أدق</span>${textInput('label', i.label || '', 'اختياري: رحلة، مبادرة، موعد…')}</div>`)}
      ${ideaDetails(i)}
      ${
        i.convertedAt
          ? `<p class="footnote ok ico-line">${icon('check-circle')}تم تحويلها إلى مهمة</p>`
          : section(`<button type="button" class="btn" data-x="to-today">${icon('corner-down-left')}حوّل إلى مهمة اليوم</button><button type="button" class="btn" data-x="to-list">${icon('list')}حوّل إلى مهمة في القائمة${i.date ? ' (بتاريخها)' : ' (بلا تاريخ)'}</button>`)
      }
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف</button>`)}
    `),
    onMount(el) {
      getSteps = bindIdeaFields(el, i.steps || []);
      for (const [x, today] of [['to-today', true], ['to-list', false]]) {
        el.querySelector(`[data-x=${x}]`)?.addEventListener('click', async () => {
          await convertIdea(i.id, { today });
          closeSheet();
          toast(today ? 'تم التحويل إلى مهمة اليوم' : 'أُضيفت إلى قائمة المهام', 2200);
        });
      }
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('idea', i.id, 'حُذف العنصر'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      if (!need(f.title.value.trim(), 'اكتب عنوانًا')) return false;
      const cur = find('idea', i.id);
      Object.assign(cur, { title: f.title.value.trim() }, readIdeaFields(f, getSteps));
      await save('idea', cur);
      return true;
    },
  });
}

// ---------- تعديل دخل ----------
export function openEditIncome(id) {
  const x = find('income', id);
  if (!x) return;
  openSheet({
    title: 'تعديل الدخل',
    body: formWrap(`
      ${section(`<div class="field"><span>المبلغ (د.ل.)</span><input type="text" inputmode="decimal" name="amount" value="${x.amount}" class="amount"></div>`)}
      ${section(sourcePicker(x.source))}
      ${section(field('التاريخ', `<input type="date" name="date" value="${x.date || todayStr()}">`) + textarea('note', x.note, 'ملاحظة'))}
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف الدخل</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('income', x.id, 'حُذف الدخل'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const amount = parseAmount(f.amount.value);
      if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
      Object.assign(find('income', x.id), { amount, source: f.source.value, currencyCode: 'LYD', date: f.date.value || todayStr(), note: f.note.value.trim() });
      await save('income', find('income', x.id));
      return true;
    },
  });
}

// ---------- تعديل مصروف ----------
export function openEditExpense(id) {
  const e = find('expense', id);
  if (!e) return;
  openSheet({
    title: 'تعديل المصروف',
    body: formWrap(`
      ${section(textInput('title', e.title, 'العنوان'))}
      ${section(
        `<div class="field"><span>المبلغ</span><div class="inline">
          <input type="text" inputmode="decimal" name="amount" value="${e.amount}" class="amount">
          ${select('currency', currencyOptions(), e.currency)}</div></div>`
      )}
      ${section(catPicker(e.category))}
      ${section(
        field('التاريخ', `<input type="date" name="date" value="${e.date || todayStr()}">`) + textarea('note', e.note, 'ملاحظة'),
        'عند تغيير العملة يُستخدم سعر التحويل الحالي من الإعدادات.'
      )}
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف المصروف</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('expense', e.id, 'حُذف المصروف'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const amount = parseAmount(f.amount.value);
      if (!need(f.title.value.trim(), 'اكتب عنوانًا')) return false;
      if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
      const cur = find('expense', e.id);
      if (f.currency.value !== cur.currency) {
        cur.rateToBase = rateFor(f.currency.value);
        cur.currency = f.currency.value;
      }
      Object.assign(cur, { title: f.title.value.trim(), amount, category: f.category.value, date: f.date.value || todayStr(), note: f.note.value.trim() });
      await save('expense', cur);
      return true;
    },
  });
}

// ---------- تعديل حاجة ----------
export function openEditNeed(id) {
  const n = find('need', id);
  if (!n) return;
  openSheet({
    title: 'تعديل الحاجة',
    body: formWrap(`
      ${section(textInput('title', n.title, 'العنوان'))}
      ${section(
        field('التصنيف', select('category', entries(NEED_CATS), n.category)) +
          field('الأهمية', select('urgency', PRIORITIES.map((p) => [p.id, p.title]), n.urgency)) +
          field('سعر تقديري', `<input type="text" inputmode="decimal" name="estimatedPrice" value="${n.estimatedPrice ?? ''}" placeholder="اختياري">`)
      )}
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف الحاجة</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('need', n.id, 'حُذفت الحاجة'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      if (!need(f.title.value.trim(), 'اكتب عنوانًا')) return false;
      const est = parseAmount(f.estimatedPrice.value);
      const cur = find('need', n.id);
      Object.assign(cur, { title: f.title.value.trim(), category: f.category.value, urgency: Number(f.urgency.value), estimatedPrice: est > 0 ? est : null });
      await save('need', cur);
      return true;
    },
  });
}

// ---------- تسجيل سعر حاجة تم شراؤها ----------
export function openLogPrice(id) {
  const n = find('need', id);
  if (!n) return;
  const markBought = async () => {
    const cur = find('need', n.id);
    if (!cur.isBought) {
      cur.isBought = true;
      cur.boughtAt = Date.now();
      await save('need', cur);
    }
  };
  openSheet({
    title: 'تسجيل السعر',
    saveLabel: 'تسجيل',
    body: formWrap(`
      ${section(`<div class="field"><span>${esc(n.title)}</span></div>`)}
      ${section(
        `<div class="field"><span>السعر</span><div class="inline">
          <input type="text" inputmode="decimal" name="amount" value="${n.estimatedPrice ?? ''}" placeholder="0" class="amount">
          ${select('currency', currencyOptions(), state.settings.baseCurrency)}</div></div>` +
          ''
      )}
      ${section(catPicker(NEED_CATS[n.category]?.expense || 'other'))}
      ${n.isBought ? '' : section(`<button type="button" class="btn" data-x="skip">تخطّي التسجيل — تحديد كمشتراة فقط</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=skip]')?.addEventListener('click', async () => {
        await markBought();
        closeSheet();
      });
      setTimeout(() => el.querySelector('form').elements.amount.focus(), 350);
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const amount = parseAmount(f.amount.value);
      if (!need(amount > 0, 'أدخل السعر')) return false;
      const currency = f.currency.value;
      await save('expense', newExpense({ title: n.title, amount, currency, rateToBase: rateFor(currency), category: f.category.value, date: todayStr(), sourceNeedId: n.id }));
      await markBought();
      toast('سُجّل كمصروف', 1800);
      return true;
    },
  });
}

// ---------- الرقم السري ----------
const pinInput = (name, label) =>
  field(label, `<input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" name="${name}" placeholder="••••" class="pin-input">`);

export function openPinSetup(onDone) {
  openSheet({
    title: 'تعيين رقم سري',
    body: formWrap(section(pinInput('pin', 'الرقم السري (4 أرقام)') + pinInput('pin2', 'أعد إدخاله'), 'هذا قفل على مستوى الواجهة؛ إن نسيت الرقم فاستعد من نسخة JSON احتياطية بعد حذف بيانات الموقع.')),
    onMount(el) {
      setTimeout(() => el.querySelector('form').elements.pin.focus(), 350);
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      if (!need(/^\d{4}$/.test(f.pin.value), 'الرقم السري 4 أرقام')) return false;
      if (!need(f.pin.value === f.pin2.value, 'الرقمان غير متطابقين')) return false;
      await lock.setPin(f.pin.value);
      toast('تم تفعيل القفل', 2000);
      onDone?.();
      return true;
    },
  });
}

export function openPinVerify(title, onOk) {
  openSheet({
    title,
    saveLabel: 'تأكيد',
    body: formWrap(section(pinInput('pin', 'الرقم السري الحالي'))),
    onMount(el) {
      setTimeout(() => el.querySelector('form').elements.pin.focus(), 350);
    },
    async onSave(el) {
      const ok = await lock.verifyPin(el.querySelector('form').elements.pin.value);
      if (!need(ok, 'الرقم السري غير صحيح')) return false;
      await onOk();
      return true;
    },
  });
}
