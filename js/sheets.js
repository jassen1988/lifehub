// الأوراق السفلية: الإضافة السريعة، تعديل (مهمة/فكرة/مصروف/حاجة)، تسجيل السعر، الرقم السري
import { state, save, remove, find, toggleTask, convertIdea, setLastStep, unsettleLoan } from './store.js';
import { advance } from './recurrence.js';
import { newTask, newIdea, newExpense, newNeed, newIncome, newLoan, LOAN_DIRS, loanDir, INCOME_SOURCES, incomeSource, newStep, CONTEXTS, PRIORITIES, RECURRENCE, IDEA_STATUS, IDEA_KINDS, ideaKind, hasSteps, EXPENSE_CATS, expenseCatEntries, NEED_CATS } from './models.js';
import { openSheet, closeSheet, toast, undoToast, field, select, picker, toggle, formWrap, section, bindConditional, icon } from './ui.js';
import { esc, todayStr, addDaysStr, fmtDayShort, parseAmount, msToLocalInput, localInputToMs, toDateStr } from './util.js';
const msToDateStr = (ms) => toDateStr(new Date(ms));
import { taskToICS } from './notify.js';
import { saveFile } from './export.js';
import * as lock from './lock.js';

const entries = (obj) => Object.entries(obj).map(([k, v]) => [k, v.title]);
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

const directionPicker = (current) =>
  `<div class="pickrow"><small class="muted">الاتجاه</small>${picker('direction', [['لي', 'لي — أطلبه منه', 'arrow-down-right', '#30D158'], ['عليّ', 'عليّ — أدين له', 'arrow-up-right', '#FF9F0A']], loanDir(current))}</div>`;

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
    ${toggle('focused', 'تركيز نشط (مهمة واحدة فقط حتى تنجزها)', !!t.focused)}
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
    focused: f.focused.checked,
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
      field('آخر خطوة', textInput('lastStep', i.lastStep || '', 'أين توقف العمل؟ مثال: انتظار رد المورّد')) +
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
    lastStep: (f.lastStep.value || '').trim(),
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
  ['loan', 'دين'],
];
const PLACEHOLDER = { task: 'ماذا يجب أن تنجز؟', idea: 'ما فكرتك أو حدثك أو مشروعك؟', expense: 'على ماذا صرفت؟', income: 'ملاحظة (اختياري) — مثال: راتب ديسمبر', need: 'ماذا تحتاج؟', loan: 'اسم الشخص' };

function quickFields(kind, preset = {}) {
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
        more(section(field('التاريخ', `<input type="date" name="date" value="${todayStr()}">`) + field('التكرار', select('recurrence', RECURRENCE.map((l, i) => [i, l]), 0)), 'عند اختيار تكرار يظهر بانر «سجّل الآن» في تبويب المالية عند حلول الموعد.'))
      );
    case 'loan':
      return (
        section(`<div class="field"><span>المبلغ (د.ل.)</span><input type="text" inputmode="decimal" name="amount" placeholder="0" class="amount"></div>`) +
        section(directionPicker('لي')) +
        more(section(toggle('hasDue', 'تاريخ الاستحقاق', false) + `<div data-when="hasDue">${field('الاستحقاق', `<input type="date" name="dueDate" value="${addDaysStr(todayStr(), 7)}">`)}</div>` + field('التاريخ', `<input type="date" name="date" value="${todayStr()}">`) + textarea('note', '', 'ملاحظة (اختياري)')))
      );
    case 'expense':
      return (
        section(
          `<div class="field"><span>المبلغ (د.ل.)</span><input type="text" inputmode="decimal" name="amount" placeholder="0" class="amount"></div>`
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
        else if (kind === 'loan') bindConditional(el);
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
        const fields = readIdeaFields(f, getSteps);
        await save('idea', newIdea({ title: raw, ...fields, lastStepAt: fields.lastStep ? Date.now() : null }));
      } else if (kind === 'income') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        const date = f.date.value || todayStr();
        const recurrence = Number(f.recurrence.value) || 0;
        await save('income', newIncome({ source: f.source.value, amount, currencyCode: 'LYD', date, note: raw, recurrence, nextDue: recurrence ? advance(recurrence, date, 1) : null }));
      } else if (kind === 'expense') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        await save('expense', newExpense({ title: raw, amount, currency: 'LYD', rateToBase: 1, category: f.category.value, date: f.date.value || todayStr(), note: f.note.value.trim() }));
      } else if (kind === 'loan') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        await save('loan', newLoan({ personName: raw, direction: f.direction.value, amount, currencyCode: 'LYD', date: f.date.value || todayStr(), dueDate: f.hasDue.checked ? f.dueDate.value || null : null, note: f.note.value.trim() }));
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
      const patch = readIdeaFields(f, getSteps);
      if (patch.lastStep !== (cur.lastStep || '')) patch.lastStepAt = patch.lastStep ? Date.now() : null;
      Object.assign(cur, { title: f.title.value.trim() }, patch);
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
      ${section(field('التكرار', select('recurrence', RECURRENCE.map((l, i) => [i, l]), x.recurrence || 0)) + `<div data-nd ${x.recurrence > 0 ? '' : 'hidden'}>${field('الاستحقاق القادم', `<input type="date" name="nextDue" value="${x.nextDue || advance(x.recurrence || 3, x.date || todayStr(), 1)}">`)}</div>`)}
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف الدخل</button>`)}
    `),
    onMount(el) {
      const ff = el.querySelector('form').elements;
      ff.recurrence.addEventListener('change', () => {
        const r = Number(ff.recurrence.value);
        el.querySelector('[data-nd]').hidden = !r;
        if (r) ff.nextDue.value = advance(r, ff.date.value || todayStr(), 1);
      });
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('income', x.id, 'حُذف الدخل'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const amount = parseAmount(f.amount.value);
      if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
      const recurrence = Number(f.recurrence.value) || 0;
      Object.assign(find('income', x.id), { amount, source: f.source.value, currencyCode: 'LYD', date: f.date.value || todayStr(), note: f.note.value.trim(), recurrence, nextDue: recurrence ? f.nextDue.value || advance(recurrence, f.date.value || todayStr(), 1) : null });
      await save('income', find('income', x.id));
      return true;
    },
  });
}

// ---------- تعديل دين / أمانة ----------
export function openEditLoan(id) {
  const l = find('loan', id);
  if (!l) return;
  openSheet({
    title: 'تعديل الدين / الأمانة',
    body: formWrap(`
      ${section(textInput('personName', l.personName, 'اسم الشخص'))}
      ${section(`<div class="field"><span>المبلغ (د.ل.)</span><input type="text" inputmode="decimal" name="amount" value="${l.amount}" class="amount"></div>`)}
      ${section(directionPicker(l.direction))}
      ${section(
        field('التاريخ', `<input type="date" name="date" value="${l.date || todayStr()}">`) +
          toggle('hasDue', 'تاريخ الاستحقاق', !!l.dueDate) +
          `<div data-when="hasDue">${field('الاستحقاق', `<input type="date" name="dueDate" value="${l.dueDate || addDaysStr(todayStr(), 7)}">`)}</div>` +
          textarea('note', l.note, 'ملاحظة')
      )}
      ${l.isSettled ? section(`<p class="footnote ok ico-line">${icon('check-circle')}سُدّد ${l.settledAt ? fmtDayShort(msToDateStr(l.settledAt)) : ''} وسُجّل ${l.direction === 'لي' ? 'كدخل' : 'كمصروف'}</p><button type="button" class="btn" data-x="unsettle">${icon('undo')}إلغاء التسوية (يحذف السجل المالي المولَّد)</button>`) : ''}
      ${section(`<button type="button" class="btn danger" data-x="del">${icon('trash')}حذف</button>`)}
    `),
    onMount(el) {
      bindConditional(el);
      el.querySelector('[data-x=unsettle]')?.addEventListener('click', async () => {
        await unsettleLoan(l.id);
        closeSheet();
        toast('أُعيد الدين مفتوحًا وحُذف السجل المالي المرتبط', 2600);
      });
      el.querySelector('[data-x=del]').addEventListener('click', () => deleteUndoable('loan', l.id, 'حُذف الدين'));
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      const amount = parseAmount(f.amount.value);
      if (!need(f.personName.value.trim(), 'اكتب اسم الشخص')) return false;
      if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
      const cur = find('loan', l.id);
      Object.assign(cur, { personName: f.personName.value.trim(), amount, direction: f.direction.value, currencyCode: 'LYD', date: f.date.value || todayStr(), dueDate: f.hasDue.checked ? f.dueDate.value || null : null, note: f.note.value.trim() });
      await save('loan', cur);
      return true;
    },
  });
}

// ---------- تعديل «آخر خطوة» بسرعة ----------
export function openLastStep(id) {
  const i = find('idea', id);
  if (!i) return;
  openSheet({
    title: 'آخر خطوة',
    body: formWrap(section(`<div class="field"><span>${esc(i.title)}</span></div>` + textarea('lastStep', i.lastStep || '', 'أين توقف العمل؟ مثال: أرسلت العرض وبانتظار الرد'), 'سطر قصير يظهر على البطاقة ليعيدك لمكان التوقف. اتركه فارغًا لمسحه.')),
    onMount(el) {
      setTimeout(() => el.querySelector('form').elements.lastStep.focus(), 350);
    },
    async onSave(el) {
      await setLastStep(i.id, el.querySelector('form').elements.lastStep.value);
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
      ${section(`<div class="field"><span>المبلغ (${e.currency === 'LYD' ? 'د.ل.' : esc(e.currency)})</span><input type="text" inputmode="decimal" name="amount" value="${e.amount}" class="amount"></div>`)}
      ${section(catPicker(e.category))}
      ${section(
        field('التاريخ', `<input type="date" name="date" value="${e.date || todayStr()}">`) + textarea('note', e.note, 'ملاحظة'),
        e.currency === 'LYD' ? '' : 'هذا المصروف مسجَّل بعملة أخرى من إصدار سابق؛ يبقى كما هو.'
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
        `<div class="field"><span>السعر (د.ل.)</span><input type="text" inputmode="decimal" name="amount" value="${n.estimatedPrice ?? ''}" placeholder="0" class="amount"></div>`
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
      await save('expense', newExpense({ title: n.title, amount, currency: 'LYD', rateToBase: 1, category: f.category.value, date: todayStr(), sourceNeedId: n.id }));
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
