import { h, openSheet, segmented } from './ui.js';
import { store } from './app.js';
import { presetForm } from './custom.js';
import { fromMl, toMl } from './day.js';

const row = (label, control) => h(control.tagName === 'INPUT' ? 'label' : 'div', { className: 'row' }, h('span', {}, label), control);
const set = (key, value) => store.update((d) => { d.settings[key] = value; });
const sorted = () => [...store.data.presets].sort((a, b) => a.order - b.order);

const timeInput = (key) => h('input', { type: 'time', required: true, value: store.data.settings[key],
  onchange: (e) => { if (e.target.value) set(key, e.target.value); else e.target.value = store.data.settings[key]; } });

function saveOrder(ids) {
  store.update((d) => { for (const p of d.presets) p.order = ids.indexOf(p.id); });
}

function presetList() {
  const list = h('ul', { className: 'manage' });
  const ids = () => [...list.children].map((li) => li.dataset.id);

  for (const p of sorted()) {
    const { units } = store.data.settings;
    const li = h('li', { 'data-id': p.id });
    const handle = h('button', { className: 'handle', type: 'button', 'aria-label': `Reorder ${p.name}. Use arrow keys.`,
      onkeydown: (e) => {
        const other = e.key === 'ArrowUp' ? li.previousElementSibling : e.key === 'ArrowDown' ? li.nextElementSibling : null;
        if (!other) return;
        e.preventDefault();
        e.key === 'ArrowUp' ? other.before(li) : other.after(li);
        handle.focus();
        saveOrder(ids());
      },
      onpointerdown: (e) => {
        e.preventDefault();
        li.classList.add('dragging');
        let startY = e.clientY;
        const move = (ev) => {
          let dy = ev.clientY - startY;
          const prev = li.previousElementSibling, next = li.nextElementSibling;
          // Moving the neighbour (not the dragged row) keeps pointer capture intact.
          if (prev && dy < -prev.offsetHeight / 2) { startY -= prev.offsetHeight; li.after(prev); }
          else if (next && dy > next.offsetHeight / 2) { startY += next.offsetHeight; li.before(next); }
          li.style.transform = `translateY(${ev.clientY - startY}px)`;
        };
        const end = () => {
          handle.removeEventListener('pointermove', move);
          li.classList.remove('dragging');
          li.style.transform = '';
          saveOrder(ids());
        };
        handle.setPointerCapture(e.pointerId);
        handle.addEventListener('pointermove', move);
        handle.addEventListener('lostpointercapture', end, { once: true });
      },
    }, '≡');
    li.append(handle,
      h('span', { className: 'label' }, `${p.mark} ${p.name}, ${fromMl(p.amountMl, units)} ${units}`.trim()),
      h('button', { className: 'text-btn', type: 'button', 'aria-label': `Edit ${p.name}`, onclick: () => editPreset(p) }, 'Edit'),
      h('button', { className: 'text-btn', type: 'button', 'aria-label': `Delete ${p.name}`, onclick: () => {
        store.update((d) => { d.presets = d.presets.filter((x) => x.id !== p.id); });
        openSettings();
      } }, 'Delete'));
    list.append(li);
  }
  return list;
}

function editPreset(p) {
  openSheet(`Edit ${p.name}`, presetForm(p, 'Save changes', openSettings));
}

function exportData() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' }));
  h('a', { href: url, download: `tide-export-${new Date().toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function confirmReset() {
  openSheet('Reset all data?',
    h('p', { className: 'muted' }, 'This erases every drink, button and setting on this device. It cannot be undone.'),
    h('button', { className: 'primary', type: 'button', onclick: () => { store.reset(); openSettings(); } }, 'Erase everything'),
    h('button', { className: 'secondary', type: 'button', onclick: openSettings }, 'Keep my data'));
}

export function openSettings() {
  const s = store.data.settings;
  const goal = h('input', { type: 'number', inputMode: 'decimal', step: 'any', min: 1, value: fromMl(s.goalMl, s.units),
    onchange: (e) => {
      const v = Number(e.target.value);
      if (v > 0) set('goalMl', toMl(v, s.units));
      else e.target.value = fromMl(store.data.settings.goalMl, store.data.settings.units);
    } });

  openSheet('Settings',
    row(`Daily goal (${s.units})`, goal),
    row('Units', segmented('Units', [['oz', 'oz'], ['ml', 'ml']], s.units, (v) => { set('units', v); openSettings(); })),
    row('Wake time', timeInput('wake')),
    row('Bedtime', timeInput('bed')),
    row('New day starts', timeInput('rollover')),
    row('Theme', segmented('Theme', [['dark', 'Dark'], ['light', 'Light']], s.theme, (v) => set('theme', v))),
    h('h3', {}, 'Buttons'),
    presetList(),
    h('h3', {}, 'Data'),
    h('button', { className: 'secondary', type: 'button', onclick: exportData }, 'Export as JSON'),
    h('button', { className: 'secondary', type: 'button', onclick: confirmReset }, 'Reset all data'));
}
