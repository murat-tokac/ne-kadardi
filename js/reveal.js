// The chart and the purchasing power numbers sit below the fold: their entrance used to play while the
// receipt was still printing, so nobody saw it. They now wait until the player scrolls to them.
import { easeOutCubic } from './count-up.js';

const COUNT_MS = 700;

/** "1.250" -> 1250. Null for small or fractional values, which would only flicker. */
export function countTarget(text) {
  if (!/^\d{1,3}(\.\d{3})*$|^\d+$/.test(text)) return null;
  const n = Number(text.replace(/\./g, ''));
  return n >= 10 ? n : null;
}

/** The number shown at progress t (0..1), grouped like the final text. */
export function countFrame(target, t) {
  return String(Math.round(target * easeOutCubic(t))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

let stopAll = () => {};

/** Stops watching and leaves every number on its real value. */
export function stopReveal() {
  stopAll();
  stopAll = () => {};
}

function countUp(el, onStop) {
  const final = el.textContent;
  const target = countTarget(final);
  if (target === null) return;
  const start = performance.now();
  let raf = null;
  const settle = () => { cancelAnimationFrame(raf); el.textContent = final; };
  const tick = () => {
    const t = (performance.now() - start) / COUNT_MS;
    if (t >= 1) { settle(); return; }
    el.textContent = countFrame(target, t);
    raf = requestAnimationFrame(tick);
  };
  onStop(settle);
  tick();
}

/** Plays each element's entrance once, when it comes into view. */
export function startReveal(chart, context, bar) {
  stopReveal();
  if (typeof IntersectionObserver !== 'function') { chart.classList.add('seen'); return; }
  const settlers = [];
  // The sticky button bar covers the bottom of the screen: what is behind it has not been seen yet.
  const covered = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
  const io = new IntersectionObserver((entries) => {
    for (const { intersectionRatio, target } of entries) {
      // The numbers are in the lower half of their box, so nearly all of it must show; the chart is taller.
      if (intersectionRatio < (target === context ? 0.8 : 0.4)) continue;
      io.unobserve(target);
      target.classList.add('seen');
      for (const el of target.querySelectorAll('.pair-value')) countUp(el, (fn) => settlers.push(fn));
    }
  }, { threshold: [0.4, 0.8], rootMargin: `0px 0px -${covered}px 0px` });
  io.observe(chart);
  io.observe(context);
  stopAll = () => { io.disconnect(); settlers.forEach((fn) => fn()); };
}
