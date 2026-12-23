// Year-end "2026 Fişin" summary of Günün Fişi results. Pure module: no DOM, storage, or clock.
import { escapeHTML } from './format.js';

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const MS_PER_DAY = 86400000;

// Parse 'YYYY-MM-DD' in UTC so day indices stay exact across month ends, leap years, and DST.
function parseDayKey(key) {
  if (typeof key !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  const dt = new Date(utcMs);
  // Reject overflowed dates like 2026-02-30 or 2026-13-01.
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day, dayIndex: utcMs / MS_PER_DAY };
}

function formatDay(key) {
  const parsed = parseDayKey(key);
  if (!parsed) return String(key ?? '');
  return `${parsed.day} ${MONTHS_TR[parsed.month - 1]}`;
}

/**
 * Which year's recap to show on `todayKey` ('YYYY-MM-DD'):
 * 24–31 December shows that year; 1–10 January shows the year that just ended; otherwise null.
 */
export function recapYear(todayKey) {
  const parsed = parseDayKey(todayKey);
  if (!parsed) return null;
  if (parsed.month === 12 && parsed.day >= 24) return parsed.year;
  if (parsed.month === 1 && parsed.day <= 10) return parsed.year - 1;
  return null;
}

/**
 * Summarize a player's Günün Fişi log for `year`. Returns null with fewer than 3 valid receipts.
 * Ties for `best` keep the earliest day; ties for `bestMonth` pick the later month.
 */
export function buildYearRecap(log, year) {
  if (!log || typeof log !== 'object' || Array.isArray(log) || !Number.isInteger(year)) {
    return null;
  }

  const entries = [];
  for (const [key, score] of Object.entries(log)) {
    if (!Number.isFinite(score) || score < 0 || score > 500) continue;
    const parsed = parseDayKey(key);
    if (!parsed || parsed.year !== year) continue;
    entries.push({ key, score, month: parsed.month, dayIndex: parsed.dayIndex });
  }

  if (entries.length < 3) return null;

  entries.sort((a, b) => a.dayIndex - b.dayIndex);

  let sum = 0;
  let best = entries[0];
  let longestRun = 1;
  let currentRun = 1;
  const monthCounts = new Array(13).fill(0);

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    sum += entry.score;
    // Strict > keeps the earliest day on a tie because entries are sorted chronologically.
    if (entry.score > best.score) best = entry;
    monthCounts[entry.month] += 1;
    if (i > 0) {
      if (entry.dayIndex === entries[i - 1].dayIndex + 1) {
        currentRun += 1;
        if (currentRun > longestRun) longestRun = currentRun;
      } else {
        currentRun = 1;
      }
    }
  }

  let activeMonths = 0;
  let bestMonth = null;
  for (let month = 1; month <= 12; month += 1) {
    const count = monthCounts[month];
    if (count === 0) continue;
    activeMonths += 1;
    // >= picks the later month on a tie since we scan January through December.
    if (!bestMonth || count >= bestMonth.receipts) {
      bestMonth = { month, receipts: count };
    }
  }
  // Naming a single active month as "en çok oynadığın ay" adds no information.
  if (activeMonths < 2) bestMonth = null;

  return {
    year,
    receipts: entries.length,
    average: Math.round(sum / entries.length),
    best: { score: best.score, key: best.key },
    bestMonth,
    longestRun,
  };
}

/** Label/value rows for the recap receipt card, in display order. */
export function recapLines(recap) {
  if (!recap) return [];
  const lines = [
    { label: 'Çözdüğün fiş', value: String(recap.receipts) },
    { label: 'Ortalama puanın', value: `${recap.average}/500` },
    { label: 'En iyi günün', value: `${formatDay(recap.best.key)} · ${recap.best.score}/500` },
  ];
  if (recap.longestRun >= 2) {
    lines.push({ label: 'Üst üste en uzun', value: `${recap.longestRun} gün` });
  }
  if (recap.bestMonth) {
    const monthName = MONTHS_TR[recap.bestMonth.month - 1] ?? '';
    lines.push({
      label: 'En çok oynadığın ay',
      value: `${monthName} · ${recap.bestMonth.receipts} fiş`,
    });
  }
  return lines;
}

/** Card heading, e.g. "2026 Fişin". */
export function recapTitle(recap) {
  if (!recap) return '';
  return `${recap.year} Fişin`;
}

/** Plain-text share message for the year recap. */
export function recapShareText(recap, url) {
  if (!recap) return '';
  const tail = url ? `Sen kaç alırsın? ${url}` : 'Sen kaç alırsın?';
  return [
    `Ne Kadardı? · ${recap.year} fişim`,
    `${recap.receipts} fiş çözdüm, ortalamam ${recap.average}/500.`,
    `En iyi günüm ${formatDay(recap.best.key)}: ${recap.best.score}/500.`,
    tail,
  ].join('\n');
}

/** Receipt-style HTML markup for the year recap card, with all values escaped (the title is the card heading). */
export function recapHtml(recap) {
  if (!recap) return '';
  const rows = recapLines(recap)
    .map(({ label, value }) => `<div class="row"><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`)
    .join('');
  return `<dl class="recap-rows">${rows}</dl>`;
}
