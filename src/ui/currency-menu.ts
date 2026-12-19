import type { Currency } from '../types';
import { h } from './dom';

export interface CurrencyOption {
  code: Currency;
  /** "$", "€", "₸"… */
  symbol: string;
  /** "US Dollar", "Евро"… */
  name: string;
}

/**
 * Currency picker in the site's style: a button that opens a listbox card.
 * Follows the ARIA "select-only combobox" pattern: arrows, Home/End, Enter/Space, Esc, Tab,
 * and typing the first letter of a code.
 */
export function currencyMenu(
  id: string, labelId: string, options: CurrencyOption[], selected: Currency, onPick: (code: Currency) => void,
): HTMLElement {
  let current = Math.max(0, options.findIndex((o) => o.code === selected));
  let active = current;
  const listId = `${id}-list`;

  const face = (o: CurrencyOption) => [
    h('span', { class: 'cur-sym', 'aria-hidden': 'true' }, o.symbol),
    h('span', { class: 'cur-code' }, o.code),
    h('span', { class: 'cur-name' }, o.name),
  ];
  const value = h('span', { class: 'cur-value' }, ...face(options[current]));
  const button = h('button', {
    type: 'button', id, class: 'cur-button', role: 'combobox', 'aria-haspopup': 'listbox',
    'aria-expanded': 'false', 'aria-controls': listId, 'aria-labelledby': `${labelId} ${id}`,
  }, value);

  const items = options.map((o, i) => h('li', {
    id: `${id}-opt-${o.code}`, role: 'option', class: 'cur-option', 'aria-selected': String(i === current),
    'data-code': o.code,
  }, ...face(o), h('span', { class: 'cur-check', 'aria-hidden': 'true' }, '✓')));
  const list = h('ul', { id: listId, role: 'listbox', class: 'cur-list', 'aria-labelledby': labelId, tabindex: '-1', hidden: true }, ...items);
  const root = h('div', { class: 'cur-menu' }, button, list);

  const isOpen = () => !list.hidden;
  const highlight = (i: number) => {
    active = (i + options.length) % options.length;
    items.forEach((li, j) => li.classList.toggle('active', j === active));
    button.setAttribute('aria-activedescendant', items[active].id);
    items[active].scrollIntoView({ block: 'nearest' });
  };
  const open = () => {
    if (isOpen()) return;
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    highlight(current);
    document.addEventListener('pointerdown', outside, true);
  };
  const close = () => {
    if (!isOpen()) return;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    document.removeEventListener('pointerdown', outside, true);
  };
  const pick = (i: number) => {
    close();
    button.focus();
    if (i === current) return;
    current = i;
    items.forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    value.replaceChildren(...face(options[i]));
    const sym = value.querySelector('.cur-sym');
    if (sym && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sym.animate([
        { transform: 'perspective(200px) rotateY(0deg)' },
        { transform: 'perspective(200px) rotateY(90deg) scale(1.1)', offset: 0.5 },
        { transform: 'perspective(200px) rotateY(360deg)' },
      ], { duration: 600, easing: 'cubic-bezier(.3,.7,.2,1)' });
    }
    onPick(options[i].code);
  };
  function outside(e: Event) {
    if (!root.contains(e.target as Node)) close();
  }

  button.addEventListener('click', () => (isOpen() ? close() : open()));
  button.addEventListener('keydown', (e) => {
    const k = e.key;
    if (!isOpen()) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' ', 'Home', 'End'].includes(k)) {
        e.preventDefault();
        open();
        if (k === 'Home') highlight(0);
        if (k === 'End') highlight(options.length - 1);
      }
      return;
    }
    if (k === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
    else if (k === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
    else if (k === 'Home' || k === 'PageUp') { e.preventDefault(); highlight(0); }
    else if (k === 'End' || k === 'PageDown') { e.preventDefault(); highlight(options.length - 1); }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); pick(active); }
    else if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'Tab') close();
    else if (/^[a-z]$/i.test(k)) {
      const from = active + 1;
      const order = [...options.slice(from), ...options.slice(0, from)];
      const hit = order.find((o) => o.code.startsWith(k.toUpperCase()));
      if (hit) highlight(options.indexOf(hit));
    }
  });
  items.forEach((li, i) => {
    li.addEventListener('pointermove', () => { if (active !== i) highlight(i); });
    li.addEventListener('click', () => pick(i));
  });
  return root;
}
