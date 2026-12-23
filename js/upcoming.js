// Pure helpers for announced prices that take effect on a future local day.
// No DOM access and no clock reads: callers always pass `todayKey` ('YYYY-MM-DD').
import { formatPeriod, formatPrice, inPeriod } from './format.js';

function isDayKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [, month, day] = value.split('-').map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function isVerified(entry) {
  return Boolean(entry) && entry.status === 'verified' && Number.isFinite(entry.price) && entry.price > 0;
}

function isDue(item, todayKey) {
  return isVerified(item) && isDayKey(item.effective_from) && item.effective_from <= todayKey;
}

// Compare dates of different precision ("2027" vs "2027-01" vs "2027-01-01") on their shared prefix;
// equal prefixes are not treated as older so a coarser or equal date is not needlessly overwritten.
function isOlderDate(a, b) {
  if (typeof b !== 'string' || !b) return false;
  if (typeof a !== 'string' || !a) return true;
  const len = Math.min(a.length, b.length);
  return a.slice(0, len) < b.slice(0, len);
}

function applyProductUpcoming(product, todayKey) {
  if (!product || typeof product !== 'object' || !Array.isArray(product.upcoming) || product.upcoming.length === 0) {
    return product;
  }

  const due = [];
  const remaining = [];
  for (const item of product.upcoming) {
    if (isDue(item, todayKey)) due.push(item);
    else remaining.push(item);
  }
  if (due.length === 0) return product;

  // Apply in chronological effective_from order so the latest due entry wins as current.
  due.sort((a, b) => (a.effective_from < b.effective_from ? -1 : a.effective_from > b.effective_from ? 1 : 0));

  const prices = Array.isArray(product.prices) ? [...product.prices] : [];
  let current = product.current;

  for (const item of due) {
    const { effective_from: _effectiveFrom, ...entry } = item;
    const hasSameDate = entry.date != null && prices.some((row) => row?.date === entry.date);
    if (!hasSameDate) prices.push(entry);
    if (!isVerified(current) || isOlderDate(current.date, entry.date)) {
      // Some products keep the newest price only in `current`; without this it would vanish from the history.
      if (isVerified(current) && !prices.some((row) => row?.date === current.date)) prices.push(current);
      current = entry;
    }
  }

  const { upcoming: _upcoming, ...rest } = product;
  return remaining.length > 0
    ? { ...rest, prices, current, upcoming: remaining }
    : { ...rest, prices, current };
}

/**
 * Return `data` with every due verified `upcoming` item (`effective_from <= todayKey`) applied.
 * Never mutates the input; keeps unchanged product references and returns `data` itself when nothing is due.
 */
export function applyUpcoming(data, todayKey) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.products) || !isDayKey(todayKey)) {
    return data;
  }

  let changed = false;
  const products = data.products.map((product) => {
    const next = applyProductUpcoming(product, todayKey);
    if (next !== product) changed = true;
    return next;
  });

  return changed ? { ...data, products } : data;
}

/** Return the earliest verified upcoming item with `effective_from > todayKey`, or null. */
export function nextUpcoming(product, todayKey) {
  if (!product || typeof product !== 'object' || !Array.isArray(product.upcoming) || !isDayKey(todayKey)) {
    return null;
  }

  let earliest = null;
  for (const item of product.upcoming) {
    if (!isVerified(item) || !isDayKey(item.effective_from) || item.effective_from <= todayKey) continue;
    if (!earliest || item.effective_from < earliest.effective_from) {
      earliest = item;
    }
  }
  return earliest;
}

/**
 * Format one Turkish archive line for the next upcoming price, or '' when none is pending.
 * Example: "Yeni tutar 1 Ocak 2027'de başlıyor: ₺36.521 (%30 artış)".
 */
export function upcomingText(product, todayKey, isAmount = false) {
  const item = nextUpcoming(product, todayKey);
  if (!item) return '';

  const label = isAmount ? 'Yeni tutar' : 'Yeni fiyat';
  const day = Number(item.effective_from.slice(8, 10));
  const when = inPeriod(`${day} ${formatPeriod(item.effective_from)}`);
  const price = formatPrice(item.price);

  let change = '';
  if (isVerified(product.current)) {
    const pct = Math.round((item.price / product.current.price - 1) * 100);
    if (pct !== 0) {
      change = ` (%${Math.abs(pct)} ${pct > 0 ? 'artış' : 'indirim'})`;
    }
  }

  return `${label} ${when} başlıyor: ${price}${change}`;
}
