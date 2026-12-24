// The menu's checkout belt: product icons roll past next to "Başla". Decoration only, and never a price.

/** `count` different product icons in random order. */
export function pickBeltIcons(timelines, count = 9, rng = Math.random) {
  const srcs = [...new Set((timelines ?? []).map((t) => t.image?.src).filter(Boolean))];
  for (let i = srcs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [srcs[i], srcs[j]] = [srcs[j], srcs[i]];
  }
  return srcs.slice(0, count);
}

/** Fills the belt once per visit; coming back to the menu keeps the same products rolling. */
export function renderBelt(el, timelines) {
  if (!el || el.hasChildNodes()) return;
  const icons = pickBeltIcons(timelines);
  if (icons.length < 4) return;
  const track = document.createElement('span');
  track.className = 'belt-track';
  // Two identical halves: moving by exactly one half loops without a jump.
  for (const src of [...icons, ...icons]) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.width = 40;
    img.height = 40;
    img.decoding = 'async';
    img.onerror = () => { img.style.visibility = 'hidden'; };
    track.append(img);
  }
  el.append(track);
}
