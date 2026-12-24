// Animated first-visit intro: pure data helpers (introRows, rewindYear, rewindPrice) plus the stage runner (playIntro).
import { formatPrice, escapeHTML } from './format.js';

export const INTRO_NAMES = Object.freeze({
  'big-mac': 'Big Mac',
  benzin: '1 litre benzin',
  dolar: '1 dolar',
});

/**
 * Pick the oldest verified row and the current (or last) row for each requested product id
 * from the archive timelines. Skips missing products or timelines without two distinct rows.
 */
export function introRows(timelines, ids = ['big-mac', 'benzin', 'dolar']) {
  if (!Array.isArray(timelines) || !Array.isArray(ids)) return [];
  const out = [];
  for (const id of ids) {
    const t = timelines.find((x) => x && x.id === id);
    const rows = t?.rows;
    if (!Array.isArray(rows) || rows.length < 2) continue;
    const first = rows[0];
    const current = rows.find((r) => r && r.isCurrent) ?? rows[rows.length - 1];
    if (!first || !current || first === current) continue;
    const fromYear = Number(String(first.date ?? '').slice(0, 4));
    const toYear = Number(String(current.date ?? '').slice(0, 4));
    if (!Number.isFinite(fromYear) || !Number.isFinite(toYear)) continue;
    if (!(first.price > 0) || !(current.price > 0)) continue;
    out.push({
      name: INTRO_NAMES[id] || t.name || id,
      fromYear,
      toYear,
      from: first.price,
      to: current.price,
      // Every sourced price, so the receipt can show each year's real price as the year rolls.
      history: rows.filter((r) => r && r.price > 0).map((r) => ({ year: Number(String(r.date).slice(0, 4)), price: r.price })),
    });
  }
  return out;
}

/** The real price shown for `year`: the newest sourced price on or before it (the first one before the series starts). No interpolation, so every number on the receipt is a sourced price. */
export function priceInYear(row, year) {
  const known = (row?.history ?? []).filter((h) => h.year <= year);
  return known.length ? known[known.length - 1].price : row?.from;
}

// Time runs backwards: today's prices print first, then the years rewind and each price falls through its
// real history until it turns into a "?". The old order (2010 -> today) printed the answers of the very
// first questions a few seconds before asking them.
export const REWIND_START_MS = 1150;
export const REWIND_MS = 1500;
// Prices hide this many years before the oldest one, so no early price is readable on the way down.
const HIDE_YEARS = 3;

/** The year on the dial `elapsed` ms into the intro: today, then an accelerating and braking run back. */
export function rewindYear(elapsed, fromYear, toYear) {
  const t = Math.min(1, Math.max(0, (elapsed - REWIND_START_MS) / REWIND_MS));
  const eased = t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2;
  return Math.round(toYear - eased * (toYear - fromYear));
}

/** Text of a price while the dial shows `year`; "?" once the year is close to the row's oldest price. */
export function rewindPrice(row, year) {
  if (year >= row.toYear) return formatPrice(row.to);
  if (year < row.fromYear + HIDE_YEARS) return '₺?';
  return formatPrice(priceInYear(row, year));
}

/**
 * Populate or update the intro dialog stage and run the ~3.5 s sequence.
 * Returns a `finish({ moveFocus })` function that jumps straight to the final resting state.
 */
export function playIntro(dialogEl, rows, { sound = null } = {}) {
  if (!dialogEl) return () => {};
  const list = Array.isArray(rows) ? rows : [];
  const fromYear = list.length ? Math.min(...list.map((r) => r.fromYear)) : 2010;
  const toYear = list.length ? Math.max(...list.map((r) => r.toYear)) : 2026;
  ensureStage(dialogEl, list, fromYear, toYear);

  const stage = dialogEl.querySelector('.intro-stage');
  const finalEl = dialogEl.querySelector('.intro-final');
  const skipBtn = dialogEl.querySelector('#intro-skip');
  const playBtn = dialogEl.querySelector('#intro-play');
  const yearValue = dialogEl.querySelector('.intro-year-value');
  const priceEls = [...dialogEl.querySelectorAll('.intro-row-price')];
  // Keep invisible CTA buttons out of tab order and activation until the animation ends.
  if (finalEl) finalEl.inert = true;

  const timers = [];
  let rafId = null;
  let finished = false;

  const clearScheduled = () => {
    while (timers.length) clearTimeout(timers.pop());
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    for (const name of ['print', 'stamp']) sound?.stop?.(name);
  };

  const onStageClick = (e) => {
    if (finished) return;
    // Let the final action buttons handle their own clicks once reached.
    if (e.target?.closest?.('#intro-play, #intro-close')) return;
    e.preventDefault();
    finish({ moveFocus: true });
  };

  const onKeyDown = (e) => {
    if (finished) return;
    if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') return;
    // Let Enter or Space activate the action buttons once reached, instead of skipping.
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') && e.target?.closest?.('#intro-play, #intro-close')) return;
    e.preventDefault();
    finish({ moveFocus: true });
  };

  function cleanupListeners() {
    stage?.removeEventListener('click', onStageClick);
    dialogEl.removeEventListener('keydown', onKeyDown);
  }

  function finish({ moveFocus = true } = {}) {
    if (finished) {
      clearScheduled();
      cleanupListeners();
      if (finalEl) finalEl.inert = false;
      return;
    }
    finished = true;
    clearScheduled();
    cleanupListeners();

    if (yearValue) {
      yearValue.textContent = String(fromYear);
      yearValue.classList.remove('tick');
    }
    list.forEach((r, i) => {
      const el = priceEls[i];
      if (!el) return;
      el.textContent = '₺?';
      el.classList.add('landed');
    });
    stage?.classList.remove('is-running', 'is-rewinding', 'shake');
    stage?.classList.add('is-printed', 'is-past', 'is-stamped', 'is-done');
    if (finalEl) finalEl.inert = false;
    if (skipBtn) skipBtn.hidden = true;
    if (moveFocus) playBtn?.focus?.({ preventScroll: true });
  }

  if (typeof requestAnimationFrame !== 'function') {
    finish({ moveFocus: true });
    return finish;
  }

  // Initial animated frame: this year, today's prices, skip visible & focused.
  if (skipBtn) {
    skipBtn.hidden = false;
    skipBtn.focus?.({ preventScroll: true });
  }
  if (yearValue) yearValue.textContent = String(toYear);
  // Screen readers get the question once while an aria-hidden span rolls through the years.
  const rollEls = list.map((r, i) => {
    const el = priceEls[i];
    if (!el) return null;
    el.classList.remove('landed');
    const roll = document.createElement('span');
    roll.setAttribute('aria-hidden', 'true');
    roll.textContent = formatPrice(r.to);
    const sr = document.createElement('span');
    sr.className = 'visually-hidden';
    sr.textContent = 'kaç liraydı?';
    el.replaceChildren(roll, sr);
    return roll;
  });

  stage?.classList.remove('is-printed', 'is-rewinding', 'is-past', 'is-stamped', 'is-done', 'shake');
  void stage?.offsetWidth;
  stage?.classList.add('is-running');

  stage?.addEventListener('click', onStageClick);
  dialogEl.addEventListener('keydown', onKeyDown);

  // 0.2 s: receipt slides out of the printer slot.
  timers.push(setTimeout(() => {
    if (finished) return;
    stage?.classList.add('is-printed');
    sound?.play?.('print');
  }, 200));

  const nowFn = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const startMs = nowFn();
  let lastYearShown = toYear;
  let lastTickMs = 0;
  const landMs = REWIND_START_MS + REWIND_MS + 60;

  const step = () => {
    if (finished) return;
    const elapsed = nowFn() - startMs;
    if (elapsed >= REWIND_START_MS) stage?.classList.add('is-rewinding');

    const y = rewindYear(elapsed, fromYear, toYear);
    if (yearValue && y !== lastYearShown) {
      lastYearShown = y;
      yearValue.textContent = String(y);
      yearValue.classList.remove('tick');
      void yearValue.offsetWidth;
      yearValue.classList.add('tick');
      // Mid-rewind several years pass per frame; a tick at most every 45 ms stays a rattle, not noise.
      if (elapsed - lastTickMs > 45) {
        lastTickMs = elapsed;
        sound?.play?.('key', { volume: 0.7, rate: 0.75 + 0.5 * ((y - fromYear) / Math.max(1, toYear - fromYear)) });
      }
    }

    list.forEach((r, i) => {
      const el = priceEls[i];
      if (!el || el.classList.contains('landed')) return;
      if (rollEls[i]) rollEls[i].textContent = rewindPrice(r, lastYearShown);
      // The question marks land 110 ms apart: one, two, three.
      if (lastYearShown <= fromYear && elapsed > landMs + i * 110) {
        el.textContent = '₺?';
        el.classList.add('landed');
        sound?.play?.('key', { rate: 0.8 + i * 0.12 });
      }
    });
    if (lastYearShown <= fromYear) {
      stage?.classList.remove('is-rewinding');
      stage?.classList.add('is-past');
    }

    rafId = elapsed < landMs + list.length * 110 + 60 ? requestAnimationFrame(step) : null;
  };
  rafId = requestAnimationFrame(step);

  // 3.1 s: rubber stamp slams onto the receipt and shakes it.
  timers.push(setTimeout(() => {
    if (finished) return;
    sound?.stop?.('print');
    sound?.play?.('stamp');
    stage?.classList.add('is-stamped', 'shake');
  }, 3100));

  // 3.55 s: final CTA card slides up under the receipt and takes focus.
  timers.push(setTimeout(() => {
    if (finished) return;
    finish({ moveFocus: true });
  }, 3550));

  return finish;
}

function ensureStage(dialogEl, list, fromYear, toYear) {
  let stage = dialogEl.querySelector('.intro-stage');
  if (!stage) {
    // Keep the existing #intro-play and #intro-close buttons so listeners wired in initIntro() stay attached.
    const playBtn = dialogEl.querySelector('#intro-play');
    const closeBtn = dialogEl.querySelector('#intro-close');
    dialogEl.innerHTML = `
      <div class="intro-stage">
        <button type="button" id="intro-skip" class="intro-skip" aria-label="Tanıtımı atla">Tanıtımı atla</button>
        <div class="intro-year" aria-hidden="true">
          <span class="intro-year-label">YIL</span>
          <span class="intro-year-slot"><span class="intro-year-value">${escapeHTML(String(toYear))}</span></span>
        </div>
        <div class="intro-printer" aria-hidden="true"></div>
        <div class="intro-receipt-clip">
          <div class="receipt-card result-receipt intro-receipt">
            <p class="receipt-head">*** NE KADARDI? ***</p>
            <ul class="intro-rows"></ul>
            <p class="intro-stamp" aria-hidden="true">SEN HATIRLIYOR MUSUN?</p>
          </div>
        </div>
        <div class="intro-final">
          <h2 id="intro-title" class="intro-tagline">Geçmişin fiyatlarını tahmin et.</h2>
          <p class="intro-trust-line"><span class="intro-check" aria-hidden="true">✓</span> Her fiyatın kaynağı var</p>
          <p class="intro-trust-line"><span class="intro-check" aria-hidden="true">✓</span> Yılı ve ürünü gör, o günkü fiyatı tahmin et</p>
          <div class="intro-actions"></div>
        </div>
      </div>`;
    const actions = dialogEl.querySelector('.intro-actions');
    if (playBtn) actions.appendChild(playBtn);
    if (closeBtn) actions.appendChild(closeBtn);
    stage = dialogEl.querySelector('.intro-stage');
  }

  const rowsUl = dialogEl.querySelector('.intro-rows');
  if (rowsUl) {
    rowsUl.innerHTML = list.map((r, i) => `
      <li class="intro-row" style="--row-i:${i}">
        <div class="intro-row-left">
          <span class="intro-row-name">${escapeHTML(r.name)}</span>
          <span class="intro-row-years">${escapeHTML(`bugün ${formatPrice(r.to)}`)}</span>
        </div>
        <span class="intro-row-price">${escapeHTML(formatPrice(r.to))}</span>
      </li>`).join('');
  }
  const yearValue = dialogEl.querySelector('.intro-year-value');
  if (yearValue) yearValue.textContent = String(toYear);
}
