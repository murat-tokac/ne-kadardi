import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShareText, verdictText, buildShareFileName, buildShareImageModel, questionTitle, shareImageKey, sessionWrapText, bestGuessBelowSessionBest } from '../js/share-model.js';
import { formatPrice } from '../js/format.js';

test('buildShareText formats exactly like the old share text', () => {
  const q = { date: '2015-01', name: 'Benzin', label: 'Kurşunsuz 95', price: 4.2 };
  const r = { guess: 4, score: 98 };
  const url = 'https://murat-tokac.github.io/ne-kadardi/';
  const txt = buildShareText(q, r, url);
  assert.equal(txt, [
    'Ne Kadardı? 🤔',
    'Ocak 2015 · Benzin: Kurşunsuz 95',
    `Tahminim: ${formatPrice(4)}`,
    `Gerçek: ${formatPrice(4.2)}`,
    'Puanım: 98/100',
    url
  ].join('\n'));
});

test('verdictText handles over, under and exact', () => {
  assert.equal(verdictText({ direction: 'exact', factor: 1 }), 'Tam isabet! 🎯');
  assert.equal(verdictText({ direction: 'exact', factor: 1.04 }), 'Neredeyse tam isabet!');
  assert.equal(verdictText({ direction: 'over', factor: 2.34 }), '2,3 kat fazla tahmin ettin');
  assert.equal(verdictText({ direction: 'under', factor: 1.5 }), '1,5 kat az tahmin ettin');
  assert.equal(verdictText({ direction: 'under', factor: 1.2 }), 'Biraz az tahmin ettin');
});

test('verdictText drops the number for absurd ratios', () => {
  assert.equal(verdictText({ direction: 'over', factor: 350661 }), 'Çok yüksek tahmin ettin');
  assert.equal(verdictText({ direction: 'under', factor: 333333 }), 'Çok düşük tahmin ettin');
  assert.equal(verdictText({ direction: 'over', factor: 2.7 }), '2,7 kat fazla tahmin ettin');
  assert.equal(verdictText({ direction: 'over', factor: 99.9 }), '99,9 kat fazla tahmin ettin');
  assert.equal(verdictText({ direction: 'over', factor: 100 }), 'Çok yüksek tahmin ettin');
});

test('buildShareFileName generates ascii lowercase hyphenated names', () => {
  assert.equal(buildShareFileName({ name: 'Benzin (Kurşunsuz)', date: '2016-01' }), 'ne-kadardi-benzin-kursunsuz-2016-01.png');
  assert.equal(buildShareFileName({ name: 'Çeyrek Altın', date: '2010-05' }), 'ne-kadardi-ceyrek-altin-2010-05.png');
});

test('buildShareImageModel handles question without current price and image', () => {
  const q = { date: '2015-01', name: 'Ekmek', unit: '250 gram', region: 'İstanbul', price: 1, current: null, image: null };
  const r = { guess: 2, score: 50, direction: 'over', factor: 2 };
  const model = buildShareImageModel(q, r);
  
  assert.equal(model.title, 'Ocak 2015 · Ekmek');
  assert.equal(model.unit, '250 gram · İstanbul');
  assert.equal(model.guess, formatPrice(2));
  assert.equal(model.actual, formatPrice(1));
  assert.equal(model.verdict, '2 kat fazla tahmin ettin');
  assert.equal(model.hasCurrent, false);
  assert.equal(model.currentLabel, null);
  assert.equal(model.current, null);
  assert.equal(model.increase, null);
  assert.equal(model.score, '50/100');
  assert.equal(model.iconSrc, null);
});

test('buildShareImageModel handles question with current price and image and context', () => {
  const q = { 
    date: '2015-01', name: 'Ekmek', unit: '1 adet', price: 1, 
    current: { date: '2026-10', price: 10 },
    image: { src: 'img/ekmek.svg' }
  };
  const r = { guess: 1, score: 100, direction: 'exact', factor: 1 };
  const model = buildShareImageModel(q, r, { contextLine: 'Context text.' });
  
  assert.equal(model.hasCurrent, true);
  assert.equal(model.currentLabel, 'Güncel (Ekim 2026)');
  assert.equal(model.current, formatPrice(10));
  assert.equal(model.increase, '10 katına çıktı');
  assert.equal(model.iconSrc, 'img/ekmek.svg');
  assert.equal(model.contextText, 'Context text.');
});

test('buildShareImageModel handles taxLine and keeps contextLine separate', () => {
  const q = { date: '2024-09', name: 'Yeni iPhone', unit: '1 adet', price: 64999 };
  const r = { guess: 65000, score: 100, direction: 'exact', factor: 1 };
  const model = buildShareImageModel(q, r, {
    contextLine: 'Context text.',
    taxLine: 'Vergi payı: yaklaşık %51 (₺33.000)',
  });
  assert.equal(model.contextText, 'Context text.');
  assert.equal(model.taxLine, 'Vergi payı: yaklaşık %51 (₺33.000)');

  const modelOnlyTax = buildShareImageModel(q, r, {
    taxLine: 'Vergi payı: yaklaşık %51 (₺33.000)',
  });
  assert.equal(modelOnlyTax.contextText, null);
  assert.equal(modelOnlyTax.taxLine, 'Vergi payı: yaklaşık %51 (₺33.000)');
});

test('buildShareImageModel sets chartCaption by product kind', () => {
  const r = { guess: 100, score: 100, direction: 'exact', factor: 1 };
  const amountModel = buildShareImageModel(
    { productId: 'asgari-ucret', date: '2015-01', name: 'Asgari ücret', unit: 'Aylık net', price: 949, current: null },
    r,
  );
  assert.equal(amountModel.chartCaption, 'Yıllar içinde tutarı');

  const priceModel = buildShareImageModel(
    { productId: 'ekmek', date: '2015-01', name: 'Ekmek', unit: '250 gram', price: 1, current: null },
    r,
  );
  assert.equal(priceModel.chartCaption, 'Yıllar içinde fiyatı');
});

test('buildShareImageModel matches on-screen increaseLabel and wording for labeled current models', () => {
  const r = { guess: 5000, score: 100, direction: 'exact', factor: 1 };

  const labeledHigh = buildShareImageModel({
    productId: 'iphone', date: '2019-10', name: 'Yeni iPhone', label: 'iPhone 11', unit: '1 adet', price: 7299,
    current: { date: '2025-09', price: 77999, label: 'En yeni iPhone 17' },
  }, r);
  assert.equal(labeledHigh.increaseLabel, 'Aradaki fark');
  assert.equal(labeledHigh.increase, '10,7 kat pahalı');

  const labeledLow = buildShareImageModel({
    productId: 'iphone', date: '2024-09', name: 'Yeni iPhone', label: 'iPhone 16', unit: '1 adet', price: 64999,
    current: { date: '2025-09', price: 77999, label: 'En yeni iPhone 17' },
  }, r);
  assert.equal(labeledLow.increaseLabel, 'Aradaki fark');
  assert.equal(labeledLow.increase, '%20 arttı');

  const unlabeled = buildShareImageModel({
    productId: 'ekmek', date: '2015-01', name: 'Ekmek', unit: '1 adet', price: 1,
    current: { date: '2026-10', price: 10 },
  }, r);
  assert.equal(unlabeled.increaseLabel, 'Değişim');
  assert.equal(unlabeled.increase, '10 katına çıktı');

  const noCurrent = buildShareImageModel({
    productId: 'ekmek', date: '2015-01', name: 'Ekmek', unit: '1 adet', price: 1, current: null,
  }, r);
  assert.equal(noCurrent.increaseLabel, null);
});


test('a model-named question leads with the model and says what it is', () => {
  assert.equal(questionTitle({ productId: 'airpods', name: 'AirPods kablosuz kulaklık (temel model)', label: 'AirPods 5' }), 'AirPods 5 (kablosuz kulaklık, temel model)');
  assert.equal(questionTitle({ productId: 'iphone', name: 'Yeni iPhone', label: 'iPhone 11' }), 'iPhone 11');
  assert.equal(questionTitle({ productId: 'simit', name: 'Simit', label: null }), 'Simit');
});

test('shareImageKey changes with the round and is null without a result', () => {
  const q = { id: 'a', productId: 'p', date: '2015-01' };
  const r = { guess: 4, score: 90 };
  const base = shareImageKey(q, r, { played: 1, total: 90, round: 2 });
  assert.equal(base, shareImageKey(q, { ...r }, { played: 1, total: 90, round: 2 }));
  assert.notEqual(base, shareImageKey(q, { ...r, guess: 5 }, { played: 1, total: 90, round: 2 }));
  assert.notEqual(base, shareImageKey(q, r, { played: 2, total: 180, round: 3 }));
  assert.equal(shareImageKey(q, null), null);
});

test('sessionWrapText stays silent below 3 answers and picks a kind close by average band', () => {
  assert.equal(sessionWrapText(2, 90), '');
  assert.equal(sessionWrapText(0, 0), '');
  assert.equal(sessionWrapText(5, NaN), '');
  assert.match(sessionWrapText(3, 12), /^Bu oturumda 3 soru çözdün, ortalaman 12\. Eski fiyatları/);
  assert.match(sessionWrapText(4, 29.4), /Eski fiyatları/);
  assert.match(sessionWrapText(4, 30), /Fena değil/);
  assert.match(sessionWrapText(4, 59.4), /Fena değil/);
  assert.match(sessionWrapText(7, 63.6), /ortalaman 64\. Gayet iyi!$/);
  assert.match(sessionWrapText(7, 79), /Gayet iyi/);
  assert.match(sessionWrapText(7, 80), /dün gibi aklında/);
});

test('bestGuessText formats period, product title and score, or returns empty on missing data', async () => {
  const { bestGuessText } = await import('../js/share-model.js');
  assert.equal(
    bestGuessText({ productId: 'benzin', name: 'Benzin', date: '2015-01' }, 96),
    'En iyi tahminin 96 puan: Ocak 2015 · Benzin',
  );
  assert.equal(
    bestGuessText({ productId: 'iphone', name: 'Yeni iPhone', label: 'iPhone 11', date: '2019-10' }, 100),
    'En iyi tahminin 100 puan: Ekim 2019 · iPhone 11',
  );
  assert.equal(
    bestGuessText({ productId: 'airpods', name: 'AirPods', label: 'AirPods 5', date: '2025' }, 88),
    'En iyi tahminin 88 puan: 2025 · AirPods 5 (kablosuz kulaklık, temel model)',
  );
  assert.equal(bestGuessText(null, 96), '');
  assert.equal(bestGuessText({ productId: 'benzin', name: 'Benzin', date: '2015-01' }, NaN), '');
});

test('bestGuessBelowSessionBest hides a best guess lower than the shown session best', () => {
  assert.equal(bestGuessBelowSessionBest(80, 95, 6), true);
  assert.equal(bestGuessBelowSessionBest(95, 95, 6), false);
  assert.equal(bestGuessBelowSessionBest(99, 95, 6), false);
  // One question: the menu shows no "en yüksek", so nothing contradicts.
  assert.equal(bestGuessBelowSessionBest(10, 95, 1), false);
  assert.equal(bestGuessBelowSessionBest(10, 0, 5), false);
});
