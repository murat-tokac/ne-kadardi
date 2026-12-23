import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyQuestions } from '../js/daily.js';
import { FOLLOW_UP_IDS, buildContextLine, isOlderThan, cutoffKey } from '../js/game.js';
import { categoryOf } from '../js/categories.js';
import { applyUpcoming, nextUpcoming, upcomingText } from '../js/upcoming.js';
import { formatPrice } from '../js/format.js';
import { buildQuestions } from '../js/game.js';
import { buildTimelines } from '../js/timeline.js';

const SRC = { title: 'Resmî Gazete', url: 'https://example.com/source' };

function makeEntry(date, price, extra = {}) {
  return { date, price, status: 'verified', note: 'n', source: SRC, ...extra };
}

function makeProduct(overrides = {}) {
  return {
    id: 'asgari-ucret',
    name: 'Asgari ücret',
    unit: 'Aylık net',
    current: makeEntry('2026-01', 28093),
    prices: [
      makeEntry('2025-01', 22104),
      makeEntry('2026-01', 28093),
    ],
    upcoming: [
      makeEntry('2027-01', 36521, { effective_from: '2027-01-01' }),
    ],
    ...overrides,
  };
}

test('applyUpcoming: day before keeps data untouched and returns the same reference', () => {
  const data = { products: [makeProduct()] };
  const result = applyUpcoming(data, '2026-12-31');
  assert.equal(result, data);
  assert.equal(result.products[0].current.date, '2026-01');
  assert.equal(result.products[0].prices.length, 2);
  assert.equal(result.products[0].upcoming.length, 1);
});

test('applyUpcoming: on and after effective_from applies the entry, strips effective_from, and omits empty upcoming', () => {
  for (const day of ['2027-01-01', '2027-01-02']) {
    const data = { products: [makeProduct()] };
    const result = applyUpcoming(data, day);
    assert.notEqual(result, data);
    const p = result.products[0];
    assert.equal(p.prices.length, 3);
    assert.equal(p.prices[2].date, '2027-01');
    assert.equal(p.prices[2].price, 36521);
    assert.equal(Object.hasOwn(p.prices[2], 'effective_from'), false);
    assert.equal(p.current.date, '2027-01');
    assert.equal(p.current.price, 36521);
    assert.equal(Object.hasOwn(p.current, 'effective_from'), false);
    assert.equal(Object.hasOwn(p, 'upcoming'), false);
  }
});

test('applyUpcoming: does not mutate the input and preserves untouched product references', () => {
  const untouched = {
    id: 'ekmek',
    name: 'Ekmek',
    unit: '1 adet',
    current: makeEntry('2026-01', 15),
    prices: [makeEntry('2025-01', 10)],
  };
  const data = { products: [makeProduct(), untouched] };
  const snapshot = JSON.stringify(data);

  const result = applyUpcoming(data, '2027-01-01');
  assert.equal(JSON.stringify(data), snapshot);
  assert.notEqual(result.products[0], data.products[0]);
  assert.equal(result.products[1], untouched);
});

test('applyUpcoming: skips appending when a row with the same date already exists in prices', () => {
  const data = {
    products: [makeProduct({
      prices: [
        makeEntry('2026-01', 28093),
        makeEntry('2027-01', 35000),
      ],
    })],
  };
  const result = applyUpcoming(data, '2027-01-01');
  const p = result.products[0];
  assert.equal(p.prices.length, 2);
  assert.equal(p.prices[1].price, 35000);
  // Current still updates because 2026-01 is older than 2027-01.
  assert.equal(p.current.date, '2027-01');
  assert.equal(p.current.price, 36521);
});

test('applyUpcoming: keeps a newer verified current', () => {
  const data = {
    products: [makeProduct({
      current: makeEntry('2027-06', 40000),
      upcoming: [makeEntry('2027-01', 36521, { effective_from: '2027-01-01' })],
    })],
  };
  const result = applyUpcoming(data, '2027-01-01');
  const p = result.products[0];
  assert.equal(p.current.date, '2027-06');
  assert.equal(p.current.price, 40000);
  assert.equal(p.prices.some((row) => row.date === '2027-01' && row.price === 36521), true);
});

test('applyUpcoming: compares mixed date precision on the shared prefix', () => {
  // Equal prefix ("2027" vs "2027-01" and "2027-01" vs "2027-01-01") counts as NOT older.
  const sameYear = applyUpcoming({
    products: [makeProduct({
      current: makeEntry('2027', 30000),
      upcoming: [makeEntry('2027-01', 36521, { effective_from: '2027-01-01' })],
    })],
  }, '2027-01-01');
  assert.equal(sameYear.products[0].current.price, 30000);

  const sameMonth = applyUpcoming({
    products: [makeProduct({
      current: makeEntry('2027-01', 30000),
      upcoming: [makeEntry('2027-01-01', 36521, { effective_from: '2027-01-01' })],
    })],
  }, '2027-01-01');
  assert.equal(sameMonth.products[0].current.price, 30000);

  // Coarser older year ("2026" vs "2027-01-01") IS older and gets replaced.
  const olderYear = applyUpcoming({
    products: [makeProduct({
      current: makeEntry('2026', 28093),
      upcoming: [makeEntry('2027-01-01', 36521, { effective_from: '2027-01-01' })],
    })],
  }, '2027-01-01');
  assert.equal(olderYear.products[0].current.date, '2027-01-01');
  assert.equal(olderYear.products[0].current.price, 36521);

  // Finer older date ("2027-01-15" vs "2027-02") IS older on the 7-char shared prefix.
  const olderDay = applyUpcoming({
    products: [makeProduct({
      current: makeEntry('2027-01-15', 36521),
      upcoming: [makeEntry('2027-02', 39000, { effective_from: '2027-02-01' })],
    })],
  }, '2027-02-01');
  assert.equal(olderDay.products[0].current.date, '2027-02');
  assert.equal(olderDay.products[0].current.price, 39000);
});

test('applyUpcoming: applies two due items in effective_from order and keeps future items', () => {
  const data = {
    products: [makeProduct({
      upcoming: [
        makeEntry('2027-07', 42000, { effective_from: '2027-07-01' }),
        makeEntry('2028-01', 50000, { effective_from: '2028-01-01' }),
        makeEntry('2027-01', 36521, { effective_from: '2027-01-01' }),
      ],
    })],
  };
  const result = applyUpcoming(data, '2027-08-01');
  const p = result.products[0];
  assert.deepEqual(p.prices.map((r) => r.date), ['2025-01', '2026-01', '2027-01', '2027-07']);
  assert.equal(p.current.date, '2027-07');
  assert.equal(p.current.price, 42000);
  assert.equal(p.upcoming.length, 1);
  assert.equal(p.upcoming[0].effective_from, '2028-01-01');
});

test('applyUpcoming and nextUpcoming ignore todo items', () => {
  const product = makeProduct({
    upcoming: [
      { date: '2027-01', price: null, status: 'todo', effective_from: '2026-12-01' },
      { date: '2027-02', price: 30000, status: 'todo', effective_from: '2027-02-01' },
    ],
  });
  const data = { products: [product] };
  assert.equal(applyUpcoming(data, '2027-01-01'), data);
  assert.equal(nextUpcoming(product, '2026-12-23'), null);
  assert.equal(upcomingText(product, '2026-12-23', true), '');
});

test('applyUpcoming, nextUpcoming, and upcomingText handle null and odd inputs without throwing', () => {
  assert.equal(applyUpcoming(null, '2027-01-01'), null);
  assert.equal(applyUpcoming(undefined, '2027-01-01'), undefined);
  const bad = { products: [null, { id: 'x', upcoming: 'nope' }] };
  assert.equal(applyUpcoming(bad, '2027-01-01'), bad);
  assert.equal(applyUpcoming({ products: [makeProduct()] }, 'not-a-date').products[0].prices.length, 2);
  assert.equal(nextUpcoming(null, '2026-12-23'), null);
  assert.equal(nextUpcoming({}, '2026-12-23'), null);
  assert.equal(upcomingText(null, '2026-12-23', false), '');
});

test('nextUpcoming returns the earliest verified future item', () => {
  const product = makeProduct({
    upcoming: [
      makeEntry('2026-12', 29000, { effective_from: '2026-12-23' }),
      makeEntry('2027-07', 42000, { effective_from: '2027-07-01' }),
      makeEntry('2027-01', 36521, { effective_from: '2027-01-01' }),
    ],
  });
  const next = nextUpcoming(product, '2026-12-23');
  assert.equal(next.date, '2027-01');
  assert.equal(next.effective_from, '2027-01-01');
});

test('upcomingText formats exact Turkish text for amount, price, decrease, zero change, and no current', () => {
  const amountProduct = makeProduct({
    current: makeEntry('2026-01', 28093),
    upcoming: [makeEntry('2027-01', 36521, { effective_from: '2027-01-01' })],
  });
  assert.equal(
    upcomingText(amountProduct, '2026-12-23', true),
    `Yeni tutar 1 Ocak 2027'de başlıyor: ${formatPrice(36521)} (%30 artış)`,
  );

  const priceProduct = makeProduct({
    current: makeEntry('2026-01', 35),
    upcoming: [makeEntry('2026-12', 45.5, { effective_from: '2026-12-30' })],
  });
  assert.equal(
    upcomingText(priceProduct, '2026-12-23', false),
    `Yeni fiyat 30 Aralık 2026'da başlıyor: ${formatPrice(45.5)} (%30 artış)`,
  );

  const decreaseProduct = makeProduct({
    current: makeEntry('2026-01', 100),
    upcoming: [makeEntry('2033-03', 80, { effective_from: '2033-03-05' })],
  });
  assert.equal(
    upcomingText(decreaseProduct, '2026-12-23', false),
    `Yeni fiyat 5 Mart 2033'te başlıyor: ${formatPrice(80)} (%20 indirim)`,
  );

  const noChangeProduct = makeProduct({
    current: makeEntry('2026-01', 1000),
    upcoming: [makeEntry('2027-01', 1004, { effective_from: '2027-01-09' })],
  });
  assert.equal(
    upcomingText(noChangeProduct, '2026-12-23', false),
    `Yeni fiyat 9 Ocak 2027'de başlıyor: ${formatPrice(1004)}`,
  );

  const noCurrentProduct = makeProduct({
    current: { date: '2026-01', price: null, status: 'todo' },
    upcoming: [makeEntry('2027-01', 150, { effective_from: '2027-01-01' })],
  });
  assert.equal(
    upcomingText(noCurrentProduct, '2026-12-23', false),
    `Yeni fiyat 1 Ocak 2027'de başlıyor: ${formatPrice(150)}`,
  );
});

test('integration with buildQuestions and buildTimelines: new row appears once as current and old current stays', () => {
  const data = { products: [makeProduct()] };

  // Before effective_from: 2027-01 is absent from questions and timeline.
  const before = applyUpcoming(data, '2026-12-31');
  assert.equal(buildQuestions(before).some((q) => q.date === '2027-01'), false);

  // On effective_from: 2027-01 becomes a question and the single isCurrent timeline row.
  const after = applyUpcoming(data, '2027-01-01');
  const questions = buildQuestions(after);
  const newQuestion = questions.find((q) => q.date === '2027-01');
  assert.ok(newQuestion);
  assert.equal(newQuestion.price, 36521);
  assert.equal(newQuestion.current.date, '2027-01');
  assert.equal(questions.some((q) => q.date === '2026-01'), true);

  const [timeline] = buildTimelines(after);
  const newRows = timeline.rows.filter((r) => r.date === '2027-01');
  assert.equal(newRows.length, 1);
  assert.equal(newRows[0].isCurrent, true);
  assert.equal(newRows[0].price, 36521);

  const oldCurrentRow = timeline.rows.find((r) => r.date === '2026-01');
  assert.ok(oldCurrentRow);
  assert.equal(oldCurrentRow.isCurrent, false);
  assert.equal(oldCurrentRow.price, 28093);
});

test('applyUpcoming: a current price that is not in prices stays in the history', () => {
  const old = { date: '2026-01', price: 59, status: 'verified' };
  const data = { products: [{ id: 'kopru', prices: [{ date: '2025-01', price: 47, status: 'verified' }], current: old,
    upcoming: [{ date: '2027-01', effective_from: '2027-01-01', price: 80, status: 'verified' }] }] };
  const [p] = applyUpcoming(data, '2027-01-01').products;
  assert.deepEqual(p.prices.map((r) => r.date).sort(), ['2025-01', '2026-01', '2027-01']);
  assert.equal(p.current.price, 80);
});

// Two players on the same day must get the same receipt even if one page was loaded before the switch.
test('real data: applying upcoming prices never changes a Günün Fişi', () => {
  const raw = JSON.parse(readFileSync(new URL('../data/prices.json', import.meta.url), 'utf8'));
  const before = buildQuestions(raw);
  const after = buildQuestions(applyUpcoming(raw, '2027-01-01'));
  for (let i = 0; i < 90; i += 1) {
    const key = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
    const ids = (qs) => dailyQuestions(qs.filter((q) => FOLLOW_UP_IDS.includes(q.productId)), key, categoryOf).map((q) => q.id);
    assert.deepEqual(ids(after), ids(before), key);
  }
});

// The new wage divided by last year's price would invent purchasing power on 1 January.
test('after a raise, older current prices are measured with their own wage and named by date', () => {
  const v = (date, price) => ({ date, price, status: 'verified' });
  const data = { products: [
    { id: 'asgari-ucret', name: 'Asgari ücret', unit: '1 ay', prices: [v('2020-01', 1000), v('2026-01', 2000)], current: v('2026-01', 2000),
      upcoming: [{ ...v('2027-01', 4000), effective_from: '2027-01-01' }] },
    { id: 'benzin', name: 'Benzin', unit: '1 litre', prices: [v('2020-01', 10), v('2026-01', 40)], current: v('2026-12', 50) },
  ] };
  const line = (day, id, date) => {
    const all = buildQuestions(applyUpcoming(data, day));
    return buildContextLine(all.find((q) => q.productId === id && q.date === date), all);
  };
  assert.match(line('2026-12-31', 'benzin', '2020-01'), /100 litre benzin alınabiliyordu, bugün 40 litre benzin alınabiliyor\.$/);
  assert.match(line('2027-01-01', 'benzin', '2020-01'), /100 litre benzin alınabiliyordu, Aralık 2026'da 40 litre benzin\.$/);
  assert.doesNotMatch(line('2027-01-01', 'asgari-ucret', '2020-01'), /bugün/);
  assert.equal(line('2027-01-01', 'asgari-ucret', '2027-01'), null);
});

test('a year-only price is not a year old on 1 January', () => {
  const cutoff = cutoffKey('2027-01-01');
  assert.equal(isOlderThan({ date: '2026' }, cutoff), false);
  assert.equal(isOlderThan({ date: '2025' }, cutoff), true);
  assert.equal(isOlderThan({ date: '2026-12-09' }, cutoff), false);
});
