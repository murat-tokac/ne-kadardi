// Product icon preloading: warms the browser cache via `new Image().src = url` without touching the DOM.
const preloaded = new Set();

/** Icon URL for a question or timeline entry (matching nextQuestion's `q.image.src`), or null. */
export function questionIconUrl(q) {
  const src = q?.image?.src;
  return typeof src === 'string' && src ? src : null;
}

/**
 * Preload a single icon URL via `new Image().src = url` (no DOM insertion).
 * Deduplicates with a module-level Set and never throws.
 */
export function preloadIcon(url, { seen = preloaded, ImageCtor = globalThis.Image } = {}) {
  try {
    if (typeof url !== 'string' || !url || seen.has(url)) return false;
    if (typeof ImageCtor !== 'function') return false;
    const img = new ImageCtor();
    img.src = url;
    seen.add(url);
    return true;
  } catch {
    return false;
  }
}
