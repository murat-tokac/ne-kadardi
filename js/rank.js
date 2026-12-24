// Player title from the points collected in free play. It only ever goes up: a bad round never takes it away.
import { formatNumber } from './format.js';

export const RANKS = [
  { from: 0, name: 'Çırak', icon: '🧹' },
  { from: 250, name: 'Kasiyer', icon: '🧾' },
  { from: 1000, name: 'Bakkal', icon: '🥖' },
  { from: 2500, name: 'Pazarcı', icon: '🍅' },
  { from: 5000, name: 'Toptancı', icon: '📦' },
  { from: 10000, name: 'Kuyumcu', icon: '💍' },
  { from: 20000, name: 'Muhasebeci', icon: '🧮' },
  { from: 40000, name: 'Enflasyon Profesörü', icon: '🎓' },
];

export function rankIndex(total) {
  const t = Number.isFinite(total) ? total : 0;
  return RANKS.findLastIndex((r) => r.from <= Math.max(0, t));
}

/** "Bakkal için 320 puan daha", unbreakable except inside the title; '' at the top. */
export function nextRankText(total) {
  const next = RANKS[rankIndex(total) + 1];
  return next ? `${next.name}\u00a0için\u00a0${formatNumber(next.from - Math.max(0, total || 0))}\u00a0puan\u00a0daha` : '';
}

/** Menu line in two lines (a " · " between them ended up alone at the start of the second line on phones). */
export function rankText(total) {
  const next = nextRankText(total);
  return `Unvanın: ${RANKS[rankIndex(total)].name}${next ? `\n${next}` : ''}`;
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
