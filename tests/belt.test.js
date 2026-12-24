import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickBeltIcons } from '../js/belt.js';

test('the belt shows different icons and skips products without one', () => {
  const t = [...'abcdef'].map((x) => ({ image: { src: `img/${x}.svg` } }));
  const icons = pickBeltIcons([...t, t[0], { image: null }, {}], 5);
  assert.equal(icons.length, 5);
  assert.equal(new Set(icons).size, 5);
  assert.equal(pickBeltIcons([...t, t[0]], 20).length, 6);
  assert.deepEqual(pickBeltIcons(null), []);
});
