import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countTarget, countFrame } from '../js/reveal.js';

test('only whole numbers from 10 up are counted', () => {
  assert.equal(countTarget('158'), 158);
  assert.equal(countTarget('1.250'), 1250);
  assert.equal(countTarget('12.345'), 12345);
  for (const text of ['9', '0', '1,5', '12,4', '', 'yok', '1.25']) assert.equal(countTarget(text), null, text);
});

test('the count starts at 0 and lands exactly on the printed text', () => {
  assert.equal(countFrame(1250, 0), '0');
  assert.equal(countFrame(1250, 1), '1.250');
  assert.equal(countFrame(1234567, 1), '1.234.567');
});
