// "Biliyor muydun?" card on the home screen: one sourced then-and-now pair. No DOM access here.
import { formatPeriod, formatPrice, formatRatio, unitLine } from './format.js';

// Below this the "then vs now" jump is too small to surprise anyone.
const MIN_RATIO = 2;
// Fewer than three products in a year makes "Başka ↻" feel stuck on one pair.
const DEFAULT_MIN_YEAR_PRODUCTS = 3;

function rowYear(date) {
  if (typeof date !== 'string') return NaN;
  const y = Number(date.slice(0, 4));
  return Number.isInteger(y) ? y : NaN;
}

/**
 * List years that have at least `minProducts` verified products with a current price
 * and a qualifying (>= MIN_RATIO) non-current price in that year, newest first.
 */
export function factYears(timelines, { minProducts = DEFAULT_MIN_YEAR_PRODUCTS } = {}) {
  const counts = new Map();
  for (const t of timelines ?? []) {
    const current = t.rows?.find((r) => r.isCurrent);
    if (!current) continue;
    const seenYears = new Set();
    for (const r of t.rows ?? []) {
      if (r.isCurrent || r === current) continue;
      if (!(current.price / r.price >= MIN_RATIO)) continue;
      const y = rowYear(r.date);
      if (!Number.isInteger(y) || seenYears.has(y)) continue;
      seenYears.add(y);
      counts.set(y, (counts.get(y) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= minProducts)
    .map(([y]) => y)
    .sort((a, b) => b - a);
}

/**
 * Pick a fact from the archive timelines: a verified price of a product next to its
 * current price (a random qualifying row of the chosen product by default, or the
 * product's price from `year` when given). `random` is injectable for tests. Avoids
 * `skipId` (the fact shown just before) when another product qualifies, and softly
 * filters out `avoidIds` ("productId@date") unless doing so would empty the choice.
 * Returns null when no product qualifies.
 */
export function pickFact(timelines, { random = Math.random, skipId = null, year = null, avoidIds = null } = {}) {
  const targetYear = year === null || year === undefined || year === '' ? null : Number(year);
  if (targetYear !== null && !Number.isInteger(targetYear)) return null;

  const hasAvoid = Boolean(avoidIds && avoidIds.size > 0);
  const candidates = [];
  for (const t of timelines ?? []) {
    const current = t.rows?.find((r) => r.isCurrent);
    if (!current) continue;
    const rows = (t.rows ?? []).filter((r) => (
      !r.isCurrent
      && r !== current
      && r.price > 0
      && (targetYear === null || rowYear(r.date) === targetYear)
      && current.price / r.price >= MIN_RATIO
    ));
    if (rows.length === 0) continue;
    const freshRows = hasAvoid ? rows.filter((r) => !avoidIds.has(`${t.id}@${r.date}`)) : rows;
    candidates.push({ t, current, rows, freshRows });
  }
  const bySkip = candidates.length > 1 ? candidates.filter((c) => c.t.id !== skipId) : candidates;
  const withFresh = hasAvoid ? bySkip.filter((c) => c.freshRows.length > 0) : bySkip;
  // Soft filter: fall back when avoiding would leave nothing to show.
  const pool = withFresh.length > 0 ? withFresh : bySkip;
  if (pool.length === 0) return null;

  const pick = (list) => list[Math.floor(random() * list.length) % list.length];
  const { t, current, rows, freshRows } = pick(pool);
  const rowPool = freshRows.length > 0 ? freshRows : rows;
  const picked = targetYear === null ? pick(rowPool) : rowPool[0];
  const ratio = current.price / picked.price;
  return {
    productId: t.id,
    date: picked.date,
    currentDate: current.date ?? null,
    name: t.name,
    unit: unitLine(t.unit, t.region),
    image: t.image,
    thenLabel: formatPeriod(picked.date),
    thenPrice: formatPrice(picked.price),
    nowLabel: current.currentLabel || formatPeriod(current.date),
    nowPrice: formatPrice(current.price),
    ratio: `${formatRatio(ratio)} katına`,
  };
}

/** Button label on the home fact card: names the chosen year, or invites guessing the product. */
export function factPlayLabel(year) {
  const y = year === null || year === undefined || year === '' ? null : Number(year);
  return Number.isInteger(y) ? `${y} yılından bir soru çöz →` : 'Bunu tahmin et →';
}
