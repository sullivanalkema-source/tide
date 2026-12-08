// The only module that touches persistence. Swap load/save/reset for a backend later.
export const ML_PER_OZ = 29.5735295625;
const KEY = 'tide.v1';

export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function defaults() {
  const preset = (id, name, oz, order) => ({ id, name, amountMl: oz * ML_PER_OZ, mark: '', order });
  return {
    schemaVersion: 1,
    settings: { goalMl: 100 * ML_PER_OZ, units: 'oz', wake: '07:00', bed: '23:00', rollover: '04:00', theme: 'dark' },
    presets: [preset('glass', 'Glass', 8, 0), preset('bottle', 'Water bottle', 16.9, 1), preset('nalgene', 'Nalgene', 32, 2)],
    entries: [], // { id, timestamp, amountMl, presetId }
    meta: { hintSeen: false, celebratedDay: null },
  };
}

export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const data = JSON.parse(raw);
    if (data.schemaVersion !== 1 || !Array.isArray(data.entries) || !Array.isArray(data.presets)) throw new Error('bad data');
    const base = defaults();
    return { ...data, settings: { ...base.settings, ...data.settings }, meta: { ...base.meta, ...data.meta } };
  } catch (err) {
    console.error('Tide could not read saved data', err);
    // Keep the unreadable copy so it isn't lost on the next save.
    try { if (raw) localStorage.setItem(`${KEY}.unreadable`, raw); } catch {}
    return defaults();
  }
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch (err) { console.error('Tide could not save', err); return false; }
}

export function reset() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(`${KEY}.unreadable`);
}
