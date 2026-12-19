/**
 * Tiny DOM helper. Children that are strings become text nodes, so untrusted
 * text (memos, error messages) can never be interpreted as HTML.
 */
type Child = Node | string | number | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | EventListener | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
  eye: ['M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  eyeOff: ['M3 3l18 18', 'M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2', 'M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6'],
  warn: ['M12 3l10 18H2z', 'M12 10v5', 'M12 18v.01'],
  download: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
} as const;

/** Stroke icon built with DOM APIs (no innerHTML). Always decorative: label the button instead. */
export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'icon');
  for (const d of ICONS[name]) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

export function download(filename: string, content: string | Uint8Array<ArrayBuffer>, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Download button feedback: an arrow that nudges down on hover and turns into a check for a
 * moment after the click. The label stays, so the button never changes width.
 */
export function downloadFx(button: HTMLButtonElement): HTMLButtonElement {
  button.classList.add('dl');
  button.prepend(h('span', { class: 'dl-icons', 'aria-hidden': 'true' }, icon('download'), icon('check')));
  let timer = 0;
  button.append(h('span', { class: 'dl-bar', 'aria-hidden': 'true' }));
  button.addEventListener('click', () => {
    clearTimeout(timer);
    button.classList.remove('done', 'busy');
    void button.offsetWidth;
    if (reducedMotion()) { button.classList.add('done'); timer = window.setTimeout(() => button.classList.remove('done'), 1600); return; }
    // Short progress sweep, then a check for a moment.
    button.classList.add('busy');
    timer = window.setTimeout(() => {
      button.classList.replace('busy', 'done');
      timer = window.setTimeout(() => button.classList.remove('done'), 1600);
    }, 450);
  });
  return button;
}
