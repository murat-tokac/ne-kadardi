import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, rankText, rankPercent, promotionText, nextRankText } from '../js/rank.js';

const plain = (total) => rankText(total).replaceAll('\u00a0', ' ');

test('rank line names the title and the points left', () => {
  assert.equal(plain(0), 'Unvanın: Çırak\nKasiyer için 250 puan daha');
  assert.equal(plain(250), 'Unvanın: Kasiyer\nBakkal için 750 puan daha');
  assert.equal(plain(3000), 'Unvanın: Pazarcı\nToptancı için 2.000 puan daha');
  assert.equal(plain(99999), 'Unvanın: Enflasyon Profesörü');
  assert.equal(plain(NaN), plain(0));
});

test('promotion shows only on the answer that crosses a threshold', () => {
  assert.equal(promotionText(200, 249), '');
  assert.equal(promotionText(200, 250), 'Terfi ettin! Yeni unvanın: Kasiyer');
  assert.equal(promotionText(250, 350), '');
});

test('rank bar fills between two titles', () => {
  assert.equal(rankPercent(0), 0);
  assert.equal(rankPercent(249), 99);
  assert.equal(rankPercent(250), 0);
  assert.equal(rankPercent(625), 50);
  assert.equal(rankPercent(99999), 100);
  assert.equal(rankPercent(NaN), 0);
});

test('no unbreakable piece is wider than a 320 px phone (about 35 mono letters)', () => {
  for (const total of [0, 1, 250, 1000, 2500, 5000, 10000, 20000, 20001, 40000]) {
    for (const piece of rankText(total).split(/[ \n]/)) assert.ok(piece.length <= 35, piece);
  }
});

test('thresholds rise', () => {
  for (let i = 1; i < RANKS.length; i += 1) assert.ok(RANKS[i].from > RANKS[i - 1].from);
});

test('every title has its own icon; the top title has nothing left to earn', () => {
  assert.equal(new Set(RANKS.map((r) => r.icon)).size, RANKS.length);
  assert.equal(nextRankText(40000), '');
  assert.equal(nextRankText(0).replaceAll('\u00a0', ' '), 'Kasiyer için 250 puan daha');
});
