/** Per-browser preferences in localStorage. Every access is guarded: storage may be unavailable. */

const KEY = 'fw.settings.v1';
const VISIT_KEY = 'fw.lastVisit.v1';
const THEMES = new Set(['auto', 'dark', 'light']);
const UPDOWN = new Set(['tw', 'us']);
const MAX_COST = 1_000_000;
const MAX_SHARES = 1_000_000_000;
const SYMBOL_RE = /^[A-Z0-9.^=-]{1,15}$/;

export const DEFAULT_SETTINGS = Object.freeze({ theme: 'auto', updown: 'tw', costs: Object.freeze({}), shares: Object.freeze({}) });

function readRaw(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function positiveBelow(value, max) {
  const number = typeof value === 'number' ? value : Number(String(value ?? '').replace(/,/g, '').trim());
  return Number.isFinite(number) && number > 0 && number < max ? number : null;
}

/** @param {unknown} value @returns {number|null} a sane positive cost basis or null */
export function parseCost(value) {
  return positiveBelow(value, MAX_COST);
}

/** @param {unknown} value @returns {number|null} a positive share count (fractional allowed) or null */
export function parseShares(value) {
  return positiveBelow(value, MAX_SHARES);
}

/**
 * Apply the boxes that exist in the dialog; symbols without a box keep their saved value, an emptied box clears it.
 * @param {Record<string, number>} existing @param {Array<{symbol:string, raw:string}>} entries @param {(raw:string) => number|null} parse
 */
function mergeValues(existing, entries, parse) {
  const values = { ...(existing ?? {}) };
  const invalid = [];
  for (const { symbol, raw } of entries) {
    const text = String(raw ?? '').trim();
    if (!text) {
      delete values[symbol];
    } else if (parse(text) === null) {
      invalid.push(symbol);
    } else {
      values[symbol] = parse(text);
    }
  }
  return { values, invalid };
}

/** @param {Record<string, number>} existing @param {Array<{symbol:string, raw:string}>} entries */
export function mergeCosts(existing, entries) {
  const { values, invalid } = mergeValues(existing, entries, parseCost);
  return { costs: values, invalid };
}

/** @param {Record<string, number>} existing @param {Array<{symbol:string, raw:string}>} entries */
export function mergeShares(existing, entries) {
  const { values, invalid } = mergeValues(existing, entries, parseShares);
  return { shares: values, invalid };
}

function numberMap(raw, parse) {
  const out = {};
  for (const [symbol, value] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
    const number = parse(value);
    if (SYMBOL_RE.test(symbol) && number !== null) out[symbol] = number;
  }
  return out;
}

function sanitize(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    theme: THEMES.has(source.theme) ? source.theme : DEFAULT_SETTINGS.theme,
    updown: UPDOWN.has(source.updown) ? source.updown : DEFAULT_SETTINGS.updown,
    costs: numberMap(source.costs, parseCost),
    shares: numberMap(source.shares, parseShares),
  };
}

/** @returns {{theme:string, updown:string, costs:Record<string, number>, shares:Record<string, number>}} */
export function loadSettings() {
  try {
    return sanitize(JSON.parse(readRaw(KEY) ?? '{}'));
  } catch {
    return sanitize({});
  }
}

/** @param {object} settings @returns {object} the sanitized settings that were saved */
export function saveSettings(settings) {
  const clean = sanitize(settings);
  writeRaw(KEY, JSON.stringify(clean));
  return clean;
}

export function clearSettings() {
  writeRaw(KEY, null);
  return sanitize({});
}

/** Reflect theme and colour convention on <html> so CSS tokens switch. */
export function applySettings(settings) {
  const root = document.documentElement;
  if (settings.theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', settings.theme);
  root.setAttribute('data-updown', settings.updown);
}

/** The effective colour scheme ('dark' | 'light') for third-party widgets. */
export function effectiveTheme(settings) {
  if (settings.theme !== 'auto') return settings.theme;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Timestamp of the previous visit (ms), used for "新" badges. */
export function previousVisit() {
  const value = Number(readRaw(VISIT_KEY));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function rememberVisit(now = Date.now()) {
  writeRaw(VISIT_KEY, String(now));
}
