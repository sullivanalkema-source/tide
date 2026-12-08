export const $ = (sel) => document.querySelector(sel);

/** Tiny element builder. Strings become text nodes, so user input is never parsed as HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k.startsWith('aria-') || k.startsWith('data-') || k === 'for') el.setAttribute(k, v);
    else el[k] = v;
  }
  el.append(...children.filter((c) => c != null && c !== false));
  return el;
}

const sheet = $('#sheet');
sheet.addEventListener('click', (e) => { if (e.target === sheet) { const r = sheet.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) sheet.close(); } });

export function openSheet(title, ...content) {
  const close = h('button', { className: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => sheet.close() });
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  sheet.replaceChildren(h('div', { className: 'sheet-head' }, h('h2', { id: 'sheet-title', tabIndex: -1, autofocus: true }, title), close), ...content);
  if (!sheet.open) sheet.showModal();
}
export const closeSheet = () => sheet.close();

export const segmented = (label, options, value, onPick, className = 'seg') => {
  const wrap = h('div', { className, role: 'group', 'aria-label': label });
  for (const [v, text] of options) {
    wrap.append(h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => {
      for (const b of wrap.children) b.setAttribute('aria-pressed', String(b.textContent === text));
      onPick(v);
    } }, text));
  }
  return wrap;
};
