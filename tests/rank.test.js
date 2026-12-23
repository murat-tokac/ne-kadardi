import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, rankText, promotionText } from '../js/rank.js';

const plain = (total) => rankText(total).replaceAll('\u00a0', ' ');

test('rank line names the title and the points left', () => {
  assert.equal(plain(0), 'Unvanın: Çırak · Kasiyer için 250 puan daha');
  assert.equal(plain(250), 'Unvanın: Kasiyer · Bakkal için 750 puan daha');
  assert.equal(plain(3000), 'Unvanın: Pazarcı · Toptancı için 2.000 puan daha');
  assert.equal(plain(99999), 'Unvanın: Enflasyon Profesörü');
  assert.equal(plain(NaN), plain(0));
});

test('promotion shows only on the answer that crosses a threshold', () => {
  assert.equal(promotionText(200, 249), '');
  assert.equal(promotionText(200, 250), 'Terfi ettin! Yeni unvanın: Kasiyer');
  assert.equal(promotionText(250, 350), '');
});

test('thresholds rise', () => {
  for (let i = 1; i < RANKS.length; i += 1) assert.ok(RANKS[i].from > RANKS[i - 1].from);
});
