import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isSnowSeason } from '../js/season.js';
import { tickMode } from '../js/touch-tick.js';

test('snow falls from 24 December to 2 January only', () => {
  for (const d of ['2026-12-24', '2026-12-31', '2027-01-01', '2027-01-02']) assert.equal(isSnowSeason(d), true, d);
  for (const d of ['2026-12-23', '2027-01-03', '2026-07-01']) assert.equal(isSnowSeason(d), false, d);
});

test('tick mode: Android vibrates, iPhone uses the native switch, desktop does nothing', () => {
  assert.equal(tickMode({ vibrate() {}, maxTouchPoints: 5 }, { switch: false }), 'vibrate');
  assert.equal(tickMode({ maxTouchPoints: 5 }, { switch: false }), 'switch');
  assert.equal(tickMode({ maxTouchPoints: 5 }, {}), 'none'); // iOS before 17.4
  assert.equal(tickMode({ maxTouchPoints: 0 }, { switch: false }), 'none'); // Safari on a Mac
});
