import { h, openSheet, closeSheet, segmented } from './ui.js';
import { store, log } from './app.js';
import { newId } from './storage.js';
import { toMl, fromMl } from './day.js';

const field = (label, props) => h('label', { className: 'field' }, label, h('input', props));
export const amountField = (units, value) => field(`Amount (${units})`, {
  name: 'amount', type: 'number', inputMode: 'decimal', step: 'any', required: true,
  min: units === 'oz' ? 0.1 : 1, max: units === 'oz' ? 1000 : 30000,
  value: value == null ? '' : fromMl(value, units),
});

/** Name, amount and optional emoji. Used to create and to edit a button. */
export function presetForm(preset, submitText, done) {
  const { units } = store.data.settings;
  const form = h('form', { onsubmit: (e) => {
    e.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) { form.elements.name.value = ''; form.reportValidity(); return; }
    const shown = preset ? String(fromMl(preset.amountMl, units)) : null;
    const typed = form.elements.amount.value;
    store.update((d) => {
      // Keep the exact stored amount if the rounded display value wasn't edited.
      const amountMl = typed === shown ? preset.amountMl : toMl(Number(typed), units);
      const values = { name, amountMl, mark: form.elements.mark.value.trim() };
      if (preset) Object.assign(d.presets.find((p) => p.id === preset.id), values);
      else d.presets.push({ id: newId(), order: d.presets.length, ...values });
    });
    done();
  } },
    field('Name', { name: 'name', required: true, maxLength: 24, placeholder: 'Stanley', value: preset?.name ?? '', autocomplete: 'off' }),
    h('div', { className: 'pair' },
      amountField(units, preset?.amountMl),
      field('Emoji (optional)', { name: 'mark', maxLength: 8, value: preset?.mark ?? '', autocomplete: 'off' })),
    h('button', { className: 'primary' }, submitText));
  return form;
}

export function openCustom() {
  const body = h('div');
  const once = () => {
    const form = h('form', { onsubmit: (e) => {
      e.preventDefault();
      const ml = toMl(Number(form.elements.amount.value), store.data.settings.units);
      closeSheet();
      log(ml);
    } }, amountField(store.data.settings.units), h('button', { className: 'primary' }, 'Log drink'));
    return form;
  };
  const show = (mode) => {
    body.replaceChildren(mode === 'once' ? once() : presetForm(null, 'Save button', closeSheet));
    body.querySelector('input').focus();
  };
  openSheet('Custom amount', segmented('Mode', [['once', 'Log once'], ['create', 'Create button']], 'once', show, 'tabs'), body);
  show('once');
}
