/** Settings dialog: theme, red/green convention and per-browser share counts and cost basis. */
import { byId, h, mount } from './dom.js';
import { applySettings, clearSettings, mergeCosts, mergeShares, saveSettings } from './settings.js';

const THEME_OPTIONS = [
  ['auto', '跟隨系統'],
  ['dark', '深色（夜盤）'],
  ['light', '淺色（晨報）'],
];
const UPDOWN_OPTIONS = [
  ['tw', '紅漲綠跌（台灣習慣）'],
  ['us', '綠漲紅跌（美股習慣）'],
];

function select(id, options, value) {
  return h('select', { id }, options.map(([optionValue, label]) => h('option', { value: optionValue, selected: optionValue === value, text: label })));
}

function entries(holdings, prefix) {
  return holdings
    .filter((holding) => byId(`${prefix}-${holding.symbol}`))
    .map((holding) => ({ symbol: holding.symbol, raw: byId(`${prefix}-${holding.symbol}`).value }));
}

function readForm(holdings, settings) {
  const { shares, invalid: badShares } = mergeShares(settings.shares, entries(holdings, 'shares'));
  const { costs, invalid: badCosts } = mergeCosts(settings.costs, entries(holdings, 'cost'));
  const errors = [];
  if (badShares.length) errors.push(`股數格式不正確：${badShares.join('、')}（請輸入大於 0 的數字，可含小數）`);
  if (badCosts.length) errors.push(`成本價格式不正確：${badCosts.join('、')}（請輸入大於 0 的數字）`);
  return { theme: byId('set-theme').value, updown: byId('set-updown').value, shares, costs, errors };
}

function numberInput(id, label, value, placeholder) {
  return h('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': label, placeholder, value: value ?? '' });
}

/**
 * @param {HTMLDialogElement} dialog
 * @param {Array<{symbol:string, name_zh:string}>} holdings
 * @param {object} settings
 * @param {(next:object) => void} onChange
 */
export function openSettings(dialog, holdings, settings, onChange) {
  const error = h('p', { class: 'field__error', role: 'alert' });
  const finish = (next) => {
    applySettings(next);
    onChange(next);
    dialog.close();
  };
  mount(
    dialog,
    h(
      'div',
      { class: 'settings__body' },
      h('h2', { class: 'panel__title', text: '設定' }),
      h('label', { class: 'field' }, '主題', select('set-theme', THEME_OPTIONS, settings.theme)),
      h('label', { class: 'field' }, '漲跌顏色', select('set-updown', UPDOWN_OPTIONS, settings.updown)),
      h(
        'fieldset',
        { class: 'field', style: { border: '0', padding: '0', margin: '0' } },
        h('legend', { text: '我的持股' }),
        h(
          'div',
          { class: 'cost-grid' },
          h('span', { 'aria-hidden': 'true' }),
          h('span', { class: 'cost-grid__head', 'aria-hidden': 'true', text: '股數' }),
          h('span', { class: 'cost-grid__head', 'aria-hidden': 'true', text: '成本價（美元，選填）' }),
          holdings.map((holding) => [
            h('span', { class: 'mono', title: holding.name_zh, text: holding.symbol }),
            numberInput(`shares-${holding.symbol}`, `${holding.symbol} 股數`, settings.shares[holding.symbol], '股數'),
            numberInput(`cost-${holding.symbol}`, `${holding.symbol} 成本價`, settings.costs[holding.symbol], '每股成本'),
          ]),
        ),
        h('p', { class: 'note', text: '股數和成本價只存在這台裝置的瀏覽器，不會上傳到 GitHub；換手機或電腦要另外輸入。' }),
      ),
      error,
    ),
    h(
      'div',
      { class: 'settings__actions' },
      h('button', { class: 'icon-button', type: 'button', onclick: () => finish(clearSettings()), text: '清除本機設定' }),
      h(
        'div',
        { style: { display: 'flex', gap: '8px' } },
        h('button', { class: 'icon-button', type: 'button', onclick: () => dialog.close(), text: '取消' }),
        h(
          'button',
          {
            class: 'button-primary',
            type: 'button',
            onclick: () => {
              const { errors, ...next } = readForm(holdings, settings);
              if (errors.length) {
                error.textContent = errors.join('；');
                return;
              }
              finish(saveSettings(next));
            },
            text: '儲存',
          },
        ),
      ),
    ),
  );
  dialog.showModal();
}
