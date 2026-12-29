import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUND_SIZE, CLOSE_SCORE, addRoundScore, roundSummaryText } from '../js/round-summary.js';

const round = (close) => [...Array(close).fill(CLOSE_SCORE), ...Array(ROUND_SIZE - close).fill(CLOSE_SCORE - 1)];

test('no summary before the round is full', () => {
  let r = [];
  for (let i = 1; i < ROUND_SIZE; i++) {
    const out = addRoundScore(r, 90);
    assert.equal(out.summary, '');
    assert.equal(out.round.length, i);
    r = out.round;
  }
});

test('the tenth answer closes the round and starts a new one', () => {
  const out = addRoundScore(Array(ROUND_SIZE - 1).fill(80), 10);
  assert.equal(out.summary, "Tur bitti: 10 sorudan 9'unu yakın tahmin ettin.");
  assert.deepEqual(out.round, []);
});

test('suffix follows how the number is read', () => {
  const expected = { 1: "1'ini", 2: "2'sini", 3: "3'ünü", 4: "4'ünü", 5: "5'ini", 6: "6'sını", 7: "7'sini", 8: "8'ini", 9: "9'unu" };
  for (const [n, word] of Object.entries(expected)) {
    assert.equal(roundSummaryText(round(Number(n))), `Tur bitti: 10 sorudan ${word} yakın tahmin ettin.`);
  }
});

test('70 counts as close, 69 does not', () => {
  assert.match(roundSummaryText(round(1)), /1'ini/);
});

test('none and all get their own words', () => {
  assert.match(roundSummaryText(round(0)), /hiçbirini yakın tahmin edemedin/);
  assert.equal(roundSummaryText(round(10)), 'Tur bitti: 10 sorudan hepsini yakın tahmin ettin!');
});

test('anything but a full round gives no text', () => {
  assert.equal(roundSummaryText([]), '');
  assert.equal(roundSummaryText(Array(ROUND_SIZE + 1).fill(90)), '');
  assert.equal(roundSummaryText(null), '');
});
