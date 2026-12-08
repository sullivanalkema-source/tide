import * as storage from './storage.js';
import * as day from './day.js';
import { $, h } from './ui.js';
import { openCustom } from './custom.js';
import { openSettings } from './settings.js';

let data = storage.load();
const showHint = !data.meta.hintSeen; // visible for this first session only
if (showHint) { data.meta.hintSeen = true; storage.save(data); }

const HOLD_MS = 500;
const TOAST_MS = 5000;
const FLOOR = 436, SPAN = 424; // figure's feet and height in SVG units
const levelY = (ratio) => FLOOR - Math.min(1, Math.max(0, ratio)) * SPAN;

export const store = {
  get data() { return data; },
  /** Apply a change, persist it, redraw. */
  update(change) {
    change(data);
    if (!storage.save(data)) showToast("Couldn't save. Storage may be full or blocked.", null);
    render();
  },
  reset() { storage.reset(); data = storage.load(); data.meta.hintSeen = true; storage.save(data); render(); },
};

/* ---------- logging ---------- */
export function log(amountMl, presetId = null) {
  const entry = { id: storage.newId(), timestamp: new Date().toISOString(), amountMl, presetId };
  store.update((d) => d.entries.push(entry));
  navigator.vibrate?.(15);
  slosh();
  showToast(`+${day.format(amountMl, data.settings.units)}`, () => remove(entry.id));
}
const remove = (id) => store.update((d) => { d.entries = d.entries.filter((e) => e.id !== id); });

function slosh() {
  const fig = $('#figure');
  fig.classList.remove('sloshing');
  void fig.getBoundingClientRect(); // restart the animation
  fig.classList.add('sloshing');
}

let toastTimer, undoAction;
function showToast(text, undo) {
  $('#toast-text').textContent = text;
  undoAction = undo;
  $('#undo').hidden = !undo;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, TOAST_MS);
}
const hideToast = () => $('#toast').classList.remove('show');
$('#undo').addEventListener('click', () => { undoAction?.(); undoAction = null; hideToast(); });

/* ---------- preset buttons: tap logs, hold logs half ---------- */
function presetButton(p) {
  let timer, held = false, start;
  const cancel = () => clearTimeout(timer);
  const amount = day.format(p.amountMl, data.settings.units);
  const btn = h('button', {
    className: 'preset', type: 'button',
    'aria-label': `Log ${p.name}, ${amount}. Hold, or press Shift Enter, for half.`,
    onpointerdown: (e) => {
      if (e.button) return;
      held = false; start = [e.clientX, e.clientY];
      timer = setTimeout(() => { held = true; log(p.amountMl / 2, p.id); }, HOLD_MS);
    },
    onpointermove: (e) => { if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) cancel(); },
    onpointerup: cancel, onpointercancel: cancel, onpointerleave: cancel,
    oncontextmenu: (e) => e.preventDefault(),
    onclick: (e) => {
      if (held) { held = false; return; }
      log(e.shiftKey ? p.amountMl / 2 : p.amountMl, p.id);
    },
  }, h('span', { className: 'name' }, p.mark ? `${p.mark} ${p.name}` : p.name), h('span', { className: 'ml' }, amount));
  return btn;
}

// Rebuild the grid only when it changes, so a button being held is never replaced.
let gridSignature = '';
function renderPresets() {
  const list = [...data.presets].sort((a, b) => a.order - b.order);
  const signature = JSON.stringify([list, data.settings.units]);
  if (signature === gridSignature) return;
  gridSignature = signature;
  $('#presets').replaceChildren(...list.map(presetButton),
    h('button', { className: 'preset custom', type: 'button', onclick: openCustom }, '+ Custom'));
}

/* ---------- today's log ---------- */
function entryRow(e) {
  const name = data.presets.find((p) => p.id === e.presetId)?.name ?? 'Custom';
  const time = new Date(e.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const text = `${time} · ${name} · ${day.format(e.amountMl, data.settings.units)}`;
  let x0 = null, dx = 0;
  const x = h('button', { className: 'icon-btn', type: 'button', 'aria-label': `Delete ${text}`, onclick: () => remove(e.id) });
  x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
  const row = h('li', { className: 'entry',
    onpointerdown: (ev) => { if (!ev.target.closest('button')) { x0 = ev.clientX; dx = 0; row.setPointerCapture(ev.pointerId); } },
    onpointermove: (ev) => { if (x0 !== null) { dx = Math.min(0, ev.clientX - x0); row.style.transform = `translateX(${dx}px)`; row.style.opacity = 1 + dx / 220; } },
    onpointerup: () => { if (x0 === null) return; x0 = null; if (dx < -90) remove(e.id); else row.removeAttribute('style'); },
    onpointercancel: () => { x0 = null; row.removeAttribute('style'); },
  }, h('span', {}, text), x);
  return row;
}

/* ---------- render ---------- */
let lastHit = null;
export function render() {
  const { settings, entries } = data;
  const now = new Date();
  const todayKey = day.dayKey(now, settings.rollover);
  const mine = entries.filter((e) => day.dayKey(e.timestamp, settings.rollover) === todayKey)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const total = mine.reduce((sum, e) => sum + e.amountMl, 0);
  const ratio = total / settings.goalMl;
  const hit = day.isHit(total, settings.goalMl);
  const percent = hit ? Math.max(100, Math.round(ratio * 100)) : Math.floor(ratio * 100);
  const goalText = day.format(settings.goalMl, settings.units);

  document.documentElement.dataset.theme = settings.theme;
  document.querySelector('meta[name="theme-color"]').content = settings.theme === 'light' ? '#eceeed' : '#0f1214';
  $('#date').textContent = day.logicalDate(now, settings.rollover).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  // Empty sits below the feet; full rises past the crown so the wave leaves no gap.
  const y = total === 0 ? 460 : hit ? -12 : levelY(ratio);
  $('#water').style.transform = `translateY(${y}px)`;
  $('#total').textContent = day.fromMl(total, settings.units);
  $('#goal').textContent = `/ ${goalText}`;
  $('#percent').textContent = `${percent}%`;
  $('#hit').textContent = hit ? 'Goal hit' : '';
  $('#figure').setAttribute('aria-label', `${day.format(total, settings.units)} of ${goalText}, ${percent} percent`);

  const paceRatio = day.pace(settings, now);
  const line = $('#pace');
  line.setAttribute('y1', levelY(paceRatio));
  line.setAttribute('y2', levelY(paceRatio));
  line.classList.toggle('behind', ratio < paceRatio);
  line.style.display = hit || paceRatio === 0 ? 'none' : '';

  // Celebrate once per day, on the transition into "hit".
  if (hit && lastHit === false && data.meta.celebratedDay !== todayKey) {
    data.meta.celebratedDay = todayKey;
    storage.save(data);
    $('#figure').classList.add('celebrate');
    setTimeout(() => $('#figure').classList.remove('celebrate'), 3000);
  }
  lastHit = hit;

  renderPresets();
  $('#hint').hidden = !showHint;
  $('#log-count').textContent = `${mine.length} ${mine.length === 1 ? 'drink' : 'drinks'}`;
  $('#entries').replaceChildren(...(mine.length ? mine.map(entryRow) : [h('li', { className: 'empty' }, 'Nothing yet. Tap a button above to log a drink.')]));

  const n = day.streak(entries, settings, now);
  $('#streak').replaceChildren(h('b', {}, String(n)), `day streak`);
  $('#days').replaceChildren(...day.lastDays(entries, settings, now).map((d) => {
    const fill = h('i');
    fill.style.height = `${Math.min(100, d.ratio * 100)}%`;
    const label = `${d.date.toLocaleDateString([], { weekday: 'long' })}: ${Math.floor(d.ratio * 100 + 1e-6)}% of goal`;
    return h('li', { className: d.isToday ? 'today' : '', title: label, 'aria-label': label },
      h('div', { className: 'bar' }, fill), d.date.toLocaleDateString([], { weekday: 'narrow' }));
  }));
}

$('#open-settings').addEventListener('click', () => openSettings());
render();

// Keep the pace line and day rollover current.
setInterval(render, 60_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
addEventListener('storage', () => { data = storage.load(); render(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Offline mode unavailable', e));
