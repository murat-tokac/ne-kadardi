// Player title from the points collected in free play. It only ever goes up: a bad round never takes it away.
import { formatNumber } from './format.js';

export const RANKS = [
  { from: 0, name: 'Çırak' },
  { from: 250, name: 'Kasiyer' },
  { from: 1000, name: 'Bakkal' },
  { from: 2500, name: 'Pazarcı' },
  { from: 5000, name: 'Toptancı' },
  { from: 10000, name: 'Kuyumcu' },
  { from: 20000, name: 'Muhasebeci' },
  { from: 40000, name: 'Enflasyon Profesörü' },
];

function rankIndex(total) {
  const t = Number.isFinite(total) ? total : 0;
  return RANKS.findLastIndex((r) => r.from <= Math.max(0, t));
}

/** Menu line (the second half wraps as one piece; only a two-word title may split, it is too long for a 320 px phone), e.g. "Unvanın: Kasiyer · Bakkal için 320 puan daha". */
export function rankText(total) {
  const i = rankIndex(total);
  const next = RANKS[i + 1];
  return `Unvanın: ${RANKS[i].name}${next ? ` · ${next.name}\u00a0için\u00a0${formatNumber(next.from - Math.max(0, total || 0))}\u00a0puan\u00a0daha` : ''}`;
}

/** Receipt line on the answer that crosses a threshold, else ''. */
export function promotionText(before, after) {
  const i = rankIndex(after);
  return i > rankIndex(before) ? `Terfi ettin! Yeni unvanın: ${RANKS[i].name}` : '';
}

/** How far along the way to the next title, 0-100 (100 at the top title). */
export function rankPercent(total) {
  const i = rankIndex(total);
  const next = RANKS[i + 1];
  if (!next) return 100;
  return Math.floor(((Math.max(0, total || 0) - RANKS[i].from) / (next.from - RANKS[i].from)) * 100);
}
