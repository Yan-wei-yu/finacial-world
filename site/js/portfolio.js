/** Portfolio math. Pure functions that never mutate their inputs. */
import { isNum } from './format.js';

const sum = (values) => values.reduce((total, value) => total + value, 0);
const numOrNull = (value) => (isNum(value) ? value : null);
const positiveOrNull = (value) => (isNum(value) && value > 0 ? value : null);
const times = (a, b) => (a !== null && b !== null ? a * b : null);

/**
 * @param {Array<{symbol:string, shares?:number|null, cost?:number|null}>} holdings
 * @param {Record<string, any>} quotes quote snapshot keyed by symbol
 * @param {Record<string, number>} [costOverrides] per-browser cost basis (never published)
 * @param {Record<string, number>} [shareOverrides] per-browser share counts (never published)
 */
export function buildPositions(holdings, quotes, costOverrides = {}, shareOverrides = {}) {
  return holdings.map((holding) => {
    const quote = quotes?.[holding.symbol] ?? null;
    const price = numOrNull(quote?.price);
    const prev = numOrNull(quote?.prev_close);
    const cost = positiveOrNull(costOverrides?.[holding.symbol]) ?? numOrNull(holding.cost);
    const shares = positiveOrNull(shareOverrides?.[holding.symbol]) ?? positiveOrNull(holding.shares);
    const extPrice = numOrNull(quote?.ext?.price);
    return {
      ...holding,
      shares,
      quote,
      price,
      prev,
      cost,
      value: times(price, shares),
      prevValue: times(prev, shares),
      dayChange: price !== null && prev !== null ? times(price - prev, shares) : null,
      dayChangePct: numOrNull(quote?.change_pct),
      extPrice,
      extLabel: quote?.ext?.label ?? null,
      extChangePct: numOrNull(quote?.ext?.change_pct),
      extValue: times(extPrice, shares),
      pnl: cost !== null && price !== null ? times(price - cost, shares) : null,
      pnlPct: cost !== null && price !== null ? (price / cost - 1) * 100 : null,
      stale: Boolean(quote?.stale),
    };
  });
}

/** @param {ReturnType<typeof buildPositions>} positions */
export function summarize(positions) {
  const priced = positions.filter((p) => p.value !== null);
  const total = sum(priced.map((p) => p.value));
  const prevTotal = sum(priced.map((p) => p.prevValue ?? p.value));
  const dayChange = total - prevTotal;
  const extTotal = priced.some((p) => p.extValue !== null) ? sum(priced.map((p) => p.extValue ?? p.value)) : null;
  const withCost = priced.filter((p) => p.pnl !== null);
  const costBasis = withCost.length ? sum(withCost.map((p) => p.cost * p.shares)) : null;
  const pnl = withCost.length ? sum(withCost.map((p) => p.pnl)) : null;
  return {
    total,
    prevTotal,
    dayChange,
    dayChangePct: prevTotal > 0 ? (dayChange / prevTotal) * 100 : null,
    extTotal,
    extChange: extTotal !== null ? extTotal - total : null,
    extChangePct: extTotal !== null && total > 0 ? ((extTotal - total) / total) * 100 : null,
    costBasis,
    pnl,
    pnlPct: costBasis ? (pnl / costBasis) * 100 : null,
    weights: positions.map((p) => ({ symbol: p.symbol, weight: total > 0 && p.value !== null ? (p.value / total) * 100 : 0 })),
    pricedCount: priced.length,
    sharesCount: positions.filter((p) => p.shares !== null).length,
    count: positions.length,
  };
}
