import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  recapYear,
  buildYearRecap,
  recapLines,
  recapTitle,
  recapShareText,
  recapHtml,
} from '../js/year-recap.js';

test('recapYear returns the recap year only between 24 December and 10 January', () => {
  assert.equal(recapYear('2026-12-23'), null);
  assert.equal(recapYear('2026-12-24'), 2026);
  assert.equal(recapYear('2026-12-31'), 2026);
  assert.equal(recapYear('2027-01-01'), 2026);
  assert.equal(recapYear('2027-01-10'), 2026);
  assert.equal(recapYear('2027-01-11'), null);

  // Same rule works for any year, not just 2026.
  assert.equal(recapYear('2025-12-24'), 2025);
  assert.equal(recapYear('2026-01-05'), 2025);
  assert.equal(recapYear('2028-12-30'), 2028);
  assert.equal(recapYear('2029-01-10'), 2028);
  assert.equal(recapYear('2026-06-15'), null);
});

test('recapYear returns null for malformed or impossible date keys', () => {
  assert.equal(recapYear(null), null);
  assert.equal(recapYear(undefined), null);
  assert.equal(recapYear(''), null);
  assert.equal(recapYear(20261224), null);
  assert.equal(recapYear('2026-12-32'), null);
  assert.equal(recapYear('2027-01-00'), null);
  assert.equal(recapYear('2026-12-24T10:00:00Z'), null);
});

test('buildYearRecap summarizes a year log with rounded average, best day, best month, and longest run', () => {
  const log = {
    '2025-12-31': 500, // another year: ignored
    '2026-03-10': 250,
    '2026-11-12': 300,
    '2026-11-13': 350,
    '2026-11-14': 445,
    '2026-11-15': 245,
    '2027-01-01': 490, // next year: ignored
  };
  const recap = buildYearRecap(log, 2026);
  assert.deepEqual(recap, {
    year: 2026,
    receipts: 5,
    average: 318, // (250 + 300 + 350 + 445 + 245) / 5 = 318
    best: { score: 445, key: '2026-11-14' },
    bestMonth: { month: 11, receipts: 4 },
    longestRun: 4,
  });
});

test('buildYearRecap counts consecutive days accurately across month ends, leap days, and DST boundaries', () => {
  // 31 October to 1 November crosses both a month end and the European/US DST transition window.
  const log = {
    '2026-10-29': 200,
    '2026-10-30': 250,
    '2026-10-31': 300,
    '2026-11-01': 350,
    '2026-11-02': 400,
    '2026-02-28': 100,
    '2026-03-01': 150,
  };
  const recap = buildYearRecap(log, 2026);
  assert.equal(recap.longestRun, 5);

  // Leap year February 28 -> 29 -> March 1.
  const leapLog = {
    '2024-02-28': 200,
    '2024-02-29': 300,
    '2024-03-01': 400,
  };
  assert.equal(buildYearRecap(leapLog, 2024).longestRun, 3);
});

test('buildYearRecap breaks best ties by earliest day and bestMonth ties by later month', () => {
  const log = {
    '2026-04-05': 400,
    '2026-04-20': 200,
    '2026-09-01': 400,
    '2026-09-15': 300,
  };
  const recap = buildYearRecap(log, 2026);
  assert.deepEqual(recap.best, { score: 400, key: '2026-04-05' });
  assert.deepEqual(recap.bestMonth, { month: 9, receipts: 2 });
});

test('buildYearRecap sets bestMonth to null when all receipts are in one month', () => {
  const log = {
    '2026-11-01': 200,
    '2026-11-05': 300,
    '2026-11-10': 400,
  };
  const recap = buildYearRecap(log, 2026);
  assert.equal(recap.bestMonth, null);
  assert.equal(recap.longestRun, 1);
  assert.equal(recap.average, 300);
});

test('buildYearRecap rounds average to the nearest integer and returns null with fewer than 3 receipts', () => {
  assert.equal(buildYearRecap({ '2026-01-01': 200, '2026-01-02': 300 }, 2026), null);
  assert.equal(buildYearRecap({}, 2026), null);
  assert.equal(buildYearRecap(null, 2026), null);
  assert.equal(buildYearRecap([], 2026), null);
  assert.equal(buildYearRecap({ '2026-01-01': 1, '2026-01-02': 1, '2026-01-03': 1 }, '2026'), null);

  // (100 + 100 + 102) / 3 = 100.666... -> 101
  const recap = buildYearRecap({
    '2026-01-01': 100,
    '2026-01-02': 100,
    '2026-01-03': 102,
  }, 2026);
  assert.equal(recap.average, 101);
});

test('buildYearRecap ignores malformed keys, impossible dates, and non-numeric or out-of-range scores', () => {
  const log = {
    bad: 400,
    '2026-02-29': 450, // 2026 is not a leap year
    '2026-13-01': 450,
    '2026-05-01': '300',
    '2026-05-02': null,
    '2026-05-03': Number.NaN,
    '2026-05-04': Number.POSITIVE_INFINITY,
    '2026-05-05': -10,
    '2026-05-06': 501,
    '2026-06-01': 0,
    '2026-06-02': 250,
    '2026-06-03': 500,
  };
  const recap = buildYearRecap(log, 2026);
  assert.deepEqual(recap, {
    year: 2026,
    receipts: 3,
    average: 250,
    best: { score: 500, key: '2026-06-03' },
    bestMonth: null,
    longestRun: 3,
  });
});

test('recapLines formats rows in exact order and omits optional rows when not applicable', () => {
  const full = {
    year: 2026,
    receipts: 42,
    average: 318,
    best: { score: 445, key: '2026-11-14' },
    bestMonth: { month: 11, receipts: 18 },
    longestRun: 9,
  };
  assert.deepEqual(recapLines(full), [
    { label: 'Çözdüğün fiş', value: '42' },
    { label: 'Ortalama puanın', value: '318/500' },
    { label: 'En iyi günün', value: '14 Kasım · 445/500' },
    { label: 'Üst üste en uzun', value: '9 gün' },
    { label: 'En çok oynadığın ay', value: 'Kasım · 18 fiş' },
  ]);

  const minimal = {
    year: 2026,
    receipts: 3,
    average: 210,
    best: { score: 300, key: '2026-01-05' },
    bestMonth: null,
    longestRun: 1,
  };
  assert.deepEqual(recapLines(minimal), [
    { label: 'Çözdüğün fiş', value: '3' },
    { label: 'Ortalama puanın', value: '210/500' },
    { label: 'En iyi günün', value: '5 Ocak · 300/500' },
  ]);

  assert.deepEqual(recapLines(null), []);
});

test('recapTitle and recapShareText match the Turkish copy format', () => {
  const recap = {
    year: 2026,
    receipts: 42,
    average: 318,
    best: { score: 445, key: '2026-11-14' },
    bestMonth: { month: 11, receipts: 18 },
    longestRun: 9,
  };
  assert.equal(recapTitle(recap), '2026 Fişin');
  assert.equal(recapTitle(null), '');

  const url = 'https://murtibad.github.io/ne-kadardi/';
  assert.equal(
    recapShareText(recap, url),
    [
      'Ne Kadardı? · 2026 fişim',
      '42 fiş çözdüm, ortalamam 318/500.',
      'En iyi günüm 14 Kasım: 445/500.',
      `Sen kaç alırsın? ${url}`,
    ].join('\n'),
  );
  assert.equal(recapShareText(null, url), '');
});

test('recapHtml renders receipt markup and escapes all values', () => {
  const recap = {
    year: 2026,
    receipts: 42,
    average: 318,
    best: { score: 445, key: '2026-11-14' },
    bestMonth: { month: 11, receipts: 18 },
    longestRun: 9,
  };
  assert.equal(
    recapHtml(recap),
    '<dl class="recap-rows">'
      + '<div class="row"><dt>Çözdüğün fiş</dt><dd>42</dd></div>'
      + '<div class="row"><dt>Ortalama puanın</dt><dd>318/500</dd></div>'
      + '<div class="row"><dt>En iyi günün</dt><dd>14 Kasım · 445/500</dd></div>'
      + '<div class="row"><dt>Üst üste en uzun</dt><dd>9 gün</dd></div>'
      + '<div class="row"><dt>En çok oynadığın ay</dt><dd>Kasım · 18 fiş</dd></div>'
      + '</dl>',
  );

  // Escapes HTML special characters in untrusted fields.
  const injected = {
    year: '<script>"&',
    receipts: '<b>3</b>',
    average: 100,
    best: { score: 200, key: '<img onerror=1>' },
    bestMonth: null,
    longestRun: 1,
  };
  const html = recapHtml(injected);
  assert.ok(html.includes('<dd>&lt;b&gt;3&lt;/b&gt;</dd>'));
  assert.ok(html.includes('<dd>&lt;img onerror=1&gt; · 200/500</dd>'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<img'));
  assert.equal(recapHtml(null), '');
});
