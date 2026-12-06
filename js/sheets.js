// الأوراق السفلية: الإضافة السريعة، تعديل (مهمة/فكرة/مصروف/حاجة)، تسجيل السعر، الرقم السري
import { state, save, remove, find, toggleTask, rateFor, convertIdea } from './store.js';
import { newTask, newIdea, newExpense, newNeed, CONTEXTS, PRIORITIES, RECURRENCE, IDEA_STATUS, EXPENSE_CATS, NEED_CATS, CURRENCIES } from './models.js';
import { openSheet, closeSheet, toast, field, select, toggle, formWrap, section, bindConditional, icon } from './ui.js';
import { esc, todayStr, parseAmount, msToLocalInput, localInputToMs } from './util.js';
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

// ---------- حقول المهمة المشتركة ----------
function defaultReminder(due) {
  const [y, m, d] = (due || todayStr()).split('-').map(Number);
  const nine = new Date(y, m - 1, d, 9, 0).getTime();
  return nine > Date.now() ? nine : Date.now() + 3600000;
}

function taskFields(t) {
  return section(`
    ${field('الأولوية', select('priority', PRIORITIES.map((p) => [p.id, p.title]), t.priority ?? 1))}
    ${field('السياق', select('context', [['', 'بدون'], ...Object.entries(CONTEXTS).map(([k, c]) => [k, c.title])], t.context || ''))}
    ${toggle('hasDue', 'تاريخ الاستحقاق', !!t.dueDate)}
    <div data-when="hasDue">${field('التاريخ', `<input type="date" name="dueDate" value="${t.dueDate || todayStr()}">`)}</div>
    ${field('التكرار', select('recurrence', RECURRENCE.map((l, i) => [i, l]), t.recurrence || 0))}
    ${toggle('hasReminder', 'تذكير', !!t.reminderAt)}
    <div data-when="hasReminder">${field('وقت التذكير', `<input type="datetime-local" name="reminderAt" value="${msToLocalInput(t.reminderAt || defaultReminder(t.dueDate))}">`)}</div>
  `, 'التكرار يتطلب تاريخ استحقاق. عند إنجاز مهمة متكررة تُنشأ المهمة التالية تلقائيًا.');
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
}

function readTaskFields(f) {
  const hasDue = f.hasDue.checked;
  return {
    priority: Number(f.priority.value),
    context: f.context.value || null,
    dueDate: hasDue ? f.dueDate.value || todayStr() : null,
    recurrence: hasDue ? Number(f.recurrence.value) : 0,
    reminderAt: f.hasReminder.checked ? localInputToMs(f.reminderAt.value) : null,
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
  ['need', 'حاجة'],
];
const PLACEHOLDER = { task: 'ماذا يجب أن تنجز؟', idea: 'ما فكرتك؟', expense: 'على ماذا صرفت؟', need: 'ماذا تحتاج؟' };

function quickFields(kind) {
  const base = state.settings.baseCurrency;
  switch (kind) {
    case 'task':
      return section(textarea('notes', '', 'ملاحظات (اختياري)')) + taskFields({});
    case 'idea':
      return section(
        field('الحالة', select('status', entries(IDEA_STATUS), 'raw')) +
          field('الوسوم', textInput('tags', '', 'مفصولة بفاصلة')) +
          textarea('notes', '', 'ملاحظات')
      );
    case 'expense':
      return section(
        `<div class="field"><span>المبلغ</span><div class="inline">
          <input type="text" inputmode="decimal" name="amount" placeholder="0" class="amount">
          ${select('currency', currencyOptions(), base)}</div></div>` +
          field('التصنيف', select('category', entries(EXPENSE_CATS), 'groceries')) +
          field('التاريخ', `<input type="date" name="date" value="${todayStr()}">`)
      );
    default:
      return section(
        field('التصنيف', select('category', entries(NEED_CATS), 'groceries')) +
          field('الأهمية', select('urgency', PRIORITIES.map((p) => [p.id, p.title]), 1)) +
          field('سعر تقديري', `<input type="text" inputmode="decimal" name="estimatedPrice" placeholder="اختياري">`)
      );
  }
}

export function openQuickAdd(initialKind = 'task') {
  let kind = initialKind;
  const body = `
    <div class="seg" id="qa-kind">${KINDS.map(([k, l]) => `<button type="button" data-kind="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div>
    <form class="form" novalidate autocomplete="off">
      ${section(`<input type="text" name="title" class="title-input" placeholder="${PLACEHOLDER[kind]}">`)}
      <div id="qa-fields">${quickFields(kind)}</div>
      <button type="submit" class="sr-only" tabindex="-1">حفظ</button>
    </form>`;

  openSheet({
    title: 'إضافة سريعة',
    body,
    onMount(el) {
      const form = el.querySelector('form');
      const mountFields = () => {
        el.querySelector('#qa-fields').innerHTML = quickFields(kind);
        form.elements.title.placeholder = PLACEHOLDER[kind];
        if (kind === 'task') bindTaskFields(el);
      };
      if (kind === 'task') bindTaskFields(el);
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
      const title = f.title.value.trim();
      if (!need(title, 'اكتب عنوانًا أولًا')) return false;
      if (kind === 'task') {
        await save('task', newTask({ title, notes: f.notes.value.trim(), ...readTaskFields(f) }));
      } else if (kind === 'idea') {
        await save('idea', newIdea({ title, notes: f.notes.value.trim(), status: f.status.value, tags: splitTags(f.tags.value) }));
      } else if (kind === 'expense') {
        const amount = parseAmount(f.amount.value);
        if (!need(amount > 0, 'أدخل مبلغًا صحيحًا')) return false;
        const currency = f.currency.value;
        await save('expense', newExpense({ title, amount, currency, rateToBase: rateFor(currency), category: f.category.value, date: f.date.value || todayStr() }));
      } else {
        const est = parseAmount(f.estimatedPrice.value);
        await save('need', newNeed({ title, category: f.category.value, urgency: Number(f.urgency.value), estimatedPrice: est > 0 ? est : null }));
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
    ${section(`<button type="button" class="btn danger" data-x="del">حذف المهمة</button>`)}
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
      el.querySelector('[data-x=del]').addEventListener('click', async () => {
        if (!confirm('حذف هذه المهمة؟ (إن كانت متكررة فالنسخ القادمة المنشأة سابقًا لا تُحذف)')) return;
        await remove('task', t.id);
        closeSheet();
      });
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

// ---------- تعديل فكرة ----------
export function openEditIdea(id) {
  const i = find('idea', id);
  if (!i) return;
  openSheet({
    title: 'تعديل الفكرة',
    body: formWrap(`
      ${section(textInput('title', i.title, 'العنوان') + textarea('notes', i.notes, 'ملاحظات'))}
      ${section(field('الحالة', select('status', entries(IDEA_STATUS), i.status)) + field('الوسوم', textInput('tags', i.tags.join('، '), 'مفصولة بفاصلة')))}
      ${i.convertedAt ? `<p class="footnote ok ico-line">${icon('check-circle')}تم تحويلها إلى مهمة</p>` : section(`<button type="button" class="btn" data-x="to-today">${icon('corner-down-left')}حوّل إلى مهمة اليوم</button><button type="button" class="btn" data-x="to-list">${icon('list')}حوّل إلى مهمة في القائمة (بلا تاريخ)</button>`)}
      ${section(`<button type="button" class="btn danger" data-x="del">حذف الفكرة</button>`)}
    `),
    onMount(el) {
      for (const [x, today] of [['to-today', true], ['to-list', false]]) {
        el.querySelector(`[data-x=${x}]`)?.addEventListener('click', async () => {
          await convertIdea(i.id, { today });
          closeSheet();
          toast(today ? 'تم التحويل إلى مهمة اليوم' : 'أُضيفت إلى قائمة المهام (بدون تاريخ)', 2200);
        });
      }
      el.querySelector('[data-x=del]').addEventListener('click', async () => {
        if (!confirm('حذف هذه الفكرة؟')) return;
        await remove('idea', i.id);
        closeSheet();
      });
    },
    async onSave(el) {
      const f = el.querySelector('form').elements;
      if (!need(f.title.value.trim(), 'اكتب عنوانًا')) return false;
      const cur = find('idea', i.id);
      Object.assign(cur, { title: f.title.value.trim(), notes: f.notes.value.trim(), status: f.status.value, tags: splitTags(f.tags.value) });
      await save('idea', cur);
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
          ${select('currency', currencyOptions(), e.currency)}</div></div>` +
          field('التصنيف', select('category', entries(EXPENSE_CATS), e.category)) +
          field('التاريخ', `<input type="date" name="date" value="${e.date || todayStr()}">`) +
          textarea('note', e.note, 'ملاحظة'),
        'عند تغيير العملة يُستخدم سعر التحويل الحالي من الإعدادات.'
      )}
      ${section(`<button type="button" class="btn danger" data-x="del">حذف المصروف</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=del]').addEventListener('click', async () => {
        if (!confirm('حذف هذا المصروف؟')) return;
        await remove('expense', e.id);
        closeSheet();
      });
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
      ${section(`<button type="button" class="btn danger" data-x="del">حذف الحاجة</button>`)}
    `),
    onMount(el) {
      el.querySelector('[data-x=del]').addEventListener('click', async () => {
        if (!confirm('حذف هذه الحاجة؟')) return;
        await remove('need', n.id);
        closeSheet();
      });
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
          field('التصنيف', select('category', entries(EXPENSE_CATS), NEED_CATS[n.category]?.expense || 'home'))
      )}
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
