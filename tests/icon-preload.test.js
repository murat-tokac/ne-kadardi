import { test } from 'node:test';
import assert from 'node:assert/strict';
import { questionIconUrl, preloadIcon } from '../js/icon-preload.js';

test('questionIconUrl returns image.src when present and null otherwise', () => {
  assert.equal(questionIconUrl({ image: { src: 'img/benzin.svg', alt: 'Benzin' } }), 'img/benzin.svg');
  assert.equal(questionIconUrl({ image: null }), null);
  assert.equal(questionIconUrl({ image: { src: '' } }), null);
  assert.equal(questionIconUrl({}), null);
  assert.equal(questionIconUrl(null), null);
});

test('preloadIcon sets src via new Image(), dedupes with the module-level Set, and never throws', () => {
  const created = [];
  class FakeImage {
    constructor() {
      this.src = '';
      created.push(this);
    }
  }

  // Missing Image constructor in Node must be a safe no-op.
  assert.equal(preloadIcon('img/benzin.svg'), false);

  // Uses the default module-level Set across calls.
  assert.equal(preloadIcon('img/test-module-dedupe.svg', { ImageCtor: FakeImage }), true);
  assert.equal(preloadIcon('img/test-module-dedupe.svg', { ImageCtor: FakeImage }), false);
  assert.deepEqual(created.map((i) => i.src), ['img/test-module-dedupe.svg']);

  // Empty/non-string URLs are ignored.
  const seen = new Set();
  assert.equal(preloadIcon('', { seen, ImageCtor: FakeImage }), false);
  assert.equal(preloadIcon(null, { seen, ImageCtor: FakeImage }), false);
  assert.equal(preloadIcon(123, { seen, ImageCtor: FakeImage }), false);

  // Throwing Image constructor or src setter is swallowed safely.
  class ThrowingImage {
    set src(_) { throw new Error('blocked'); }
  }
  assert.equal(preloadIcon('img/dolar.svg', { seen, ImageCtor: ThrowingImage }), false);
  assert.equal(preloadIcon('img/dolar.svg', { seen, ImageCtor: () => { throw new Error('boom'); } }), false);
});
