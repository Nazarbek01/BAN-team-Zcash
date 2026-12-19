import type { Network } from '../types';
import { h } from './dom';
import { fmtDate, fmtInt, t } from './i18n';
import { estimateHeight, MIN_BIRTHDAY } from './validate';

/**
 * "How do I find it?" for the wallet birthday: three ways, each with a drawn screen so people
 * know what to look for. The drawings are generic mock-ups (no wallet logos), built with DOM only.
 */
export function birthdayHelp(network: () => Network, onPick: (height: number) => void): HTMLDetailsElement {
  // ---- Way 1: the wallet app ----
  const phone = (title: string, ...rows: HTMLElement[]) =>
    h('div', { class: 'mock phone', 'aria-hidden': 'true' },
      h('div', { class: 'mock-bar' }, h('span', { class: 'mock-dot' }), h('span', { class: 'mock-dot' })),
      h('div', { class: 'mock-title' }, title), ...rows);
  const row = (text: string) => h('div', { class: 'mock-row hit' }, text, h('span', { class: 'mock-chev' }, '›'));
  // Other menu items are drawn as plain bars: we only name what the person has to tap.
  const bar = () => h('div', { class: 'mock-row ghost' });
  const words = h('div', { class: 'mock-words' },
    ...Array.from({ length: 12 }, (_, i) => h('span', {}, `${i + 1}. ••••`)));
  const wallet = h('li', { class: 'bh-step' },
    h('h4', {}, t('bh.wallet.title')),
    h('ol', { class: 'bh-sub' },
      h('li', {}, t('bh.wallet.s1')),
      h('li', {}, t('bh.wallet.s2')),
      h('li', {}, t('bh.wallet.s3'))),
    h('div', { class: 'mock-strip' },
      phone(t('bh.mock.menu'), bar(), row(t('bh.mock.more')), bar()),
      phone(t('bh.mock.more'), bar(), bar(), row(t('bh.mock.advanced'))),
      phone(t('bh.mock.phrase'), words,
        h('div', { class: 'mock-bday hit' }, h('small', {}, t('bh.mock.bdayLabel')), h('b', {}, fmtInt(3_543_210))))),
    h('p', { class: 'bh-warn' }, t('bh.wallet.warn')));

  // ---- Way 2: a block explorer ----
  const explorer = h('li', { class: 'bh-step' },
    h('h4', {}, t('bh.explorer.title')),
    h('ol', { class: 'bh-sub' },
      h('li', {}, t('bh.explorer.s1')),
      h('li', {}, t('bh.explorer.s2')),
      h('li', {}, t('bh.explorer.s3'))),
    h('div', { class: 'mock browser', 'aria-hidden': 'true' },
      h('div', { class: 'mock-url' }, 'zcashexplorer.app/transactions/3f9a…c21e'),
      h('div', { class: 'mock-kv' }, h('span', {}, t('bh.mock.tx')), h('code', {}, '3f9a…c21e')),
      h('div', { class: 'mock-kv hit' }, h('span', {}, t('bh.mock.block')), h('b', {}, fmtInt(3_601_874))),
      h('div', { class: 'mock-kv' }, h('span', {}, t('bh.mock.time')), h('span', {}, fmtDate('2026-03-14')))),
    h('p', { class: 'hint' }, t('bh.explorer.links'), ' ',
      h('a', { href: 'https://mainnet.zcashexplorer.app/', target: '_blank', rel: 'noopener noreferrer' }, 'mainnet.zcashexplorer.app'),
      ' · ',
      h('a', { href: 'https://testnet.zcashexplorer.app/', target: '_blank', rel: 'noopener noreferrer' }, 'testnet.zcashexplorer.app')));

  // ---- Way 3: only the date is known ----
  const today = new Date().toISOString().slice(0, 10);
  const date = h('input', { type: 'date', id: 'bh-date', max: today, min: '2018-10-29' });
  const out = h('p', { class: 'hint', 'aria-live': 'polite' });
  const use = h('button', { type: 'button', class: 'secondary', disabled: true }, t('bh.date.use'));
  let picked = 0;
  const update = () => {
    if (!date.value) { picked = 0; out.textContent = ''; use.disabled = true; return; }
    // A week before the chosen day, so a wallet made that day is surely covered.
    const ts = Date.parse(`${date.value}T00:00:00Z`) / 1000 - 7 * 86_400;
    picked = Math.max(MIN_BIRTHDAY, estimateHeight(network(), ts));
    out.textContent = t('bh.date.result', { height: fmtInt(picked) });
    use.disabled = false;
  };
  date.addEventListener('input', update);
  date.addEventListener('change', update);
  use.addEventListener('click', () => { if (picked) onPick(picked); });
  const byDate = h('li', { class: 'bh-step' },
    h('h4', {}, t('bh.date.title')),
    h('p', {}, t('bh.date.text')),
    h('div', { class: 'bh-date' }, h('label', { for: 'bh-date', class: 'visually-hidden' }, t('bh.date.label')), date, use),
    out);

  return h('details', { class: 'more bh' },
    h('summary', {}, t('birthday.how')),
    h('div', { class: 'bh-body' },
      h('p', {}, t('bh.intro')),
      h('ol', { class: 'bh-steps' }, wallet, explorer, byDate),
      h('p', { class: 'hint' }, t('bh.mock.note')),
      h('p', { class: 'hint' }, t('bh.outro'))));
}
