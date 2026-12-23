// Günün Fişi UI: storage, the menu card, the #gunun-fisi route and the end-of-run receipt card.
// main.js owns `state`; it is read through getters so there is never a second copy.
import { formatPeriod, escapeHTML } from './format.js';
import { FOLLOW_UP_IDS, scoreTier, streakAlive } from './game.js';
import { categoryOf } from './categories.js';
import { questionTitle } from './share-model.js';
import { resetShareBtn, shareTextWithStatus, shareDailyImage } from './share-ui.js';
import { dailyProductIds, dayKey, resolveSavedDaily, dailyQuestions, dailyTitle, dailyShareText, nextReceiptIn, dailyProgressMenuText, reviewNextLine, trimLog, dailyStats, dailyMenuMeta, dailyTotalLine, dailyRowText, dailyReviewTotalLine, dailyProgressDots, dailyMilestoneLine, lastSevenDays, weekStripVisible, dailyBiggestJump, dailyBiggestJumpLine } from './daily.js';
import { dailyIconUrls, preloadIcons } from './icon-preload.js';

const $ = (id) => document.getElementById(id);
let deps = null;
const getState = () => deps.getState();

export function initDailyUi(d) {
  deps = d;
  initDailyReview();
  // One delegated listener per list: rows are re-rendered with innerHTML on every show.
  $('r-card-lines')?.addEventListener('click', onDailyRowClick);
  $('daily-review-lines')?.addEventListener('click', onDailyRowClick);
}

// Runs before the browser follows href="#arsiv", so the archive renders with this product pinned.
function onDailyRowClick(e) {
  const link = e.target.closest('a.daily-row-link');
  if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const fromReview = e.currentTarget.id === 'daily-review-lines';
  // From the menu's review dialog, Back must lead to the menu, not to an old result.
  deps.pinArchive(link.dataset.product, link.dataset.date, !fromReview);
  if (fromReview) {
    // The opener sits on the menu, which the archive is about to hide: don't send focus there.
    // The hash change closes the dialog (closeDailyReview) after it has noted where focus was.
    reviewOpener = null;
  }
}

// True on the turn that shows the daily receipt: the bar button then shares it directly.
let dailyEndTurn = false;
export const isDailyEndTurn = () => dailyEndTurn;
export function setDailyEndTurn(value) {
  dailyEndTurn = value;
}

const DAILY_KEY = 'ne-kadardi-daily';

function loadDaily() {
  try {
    const all = getState().all;
    const valid = all?.length ? new Set(all.map((q) => q.id)) : null;
    return resolveSavedDaily(JSON.parse(localStorage.getItem(DAILY_KEY)), dayKey(), valid);
  } catch(e) {}
  return null;
}

function saveDaily(daily) {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify({
      key: daily.key,
      ids: daily.ids,
      scores: daily.scores,
      ...(daily.guesses ? { guesses: daily.guesses } : {}),
    }));
  } catch(e) {}
  // Both finish paths (5th answer, last skip) save here, so the history is written once per run.
  if (daily.ids.length > 0 && daily.scores.length >= daily.ids.length) recordDailyTotal(daily.key, daily.scores);
}

const DAILY_LOG_KEY = 'ne-kadardi-daily-log';
// One-shot celebration queued when a daily receipt is first logged; consumed once by the summary card.
let pendingMilestone = null;

/** Products of today's Günün Fişi while it is unfinished: other questions must not give them away. */
export function unplayedDailyIds() {
  const saved = loadDaily();
  if (saved?.key === dayKey() && saved.ids.length > 0 && saved.scores.length >= saved.ids.length) return new Set();
  return dailyProductIds(getState().all, dayKey(), categoryOf);
}

export function loadDailyLog() {
  try {
    return trimLog(JSON.parse(localStorage.getItem(DAILY_LOG_KEY)));
  } catch(e) {}
  return {};
}

function recordDailyTotal(key, scores) {
  try {
    const log = loadDailyLog();
    // Exclude today's key so prevBest reflects prior days only and re-logging never double-counts.
    const { [key]: existing, ...prior } = log;
    const prevBest = dailyStats(prior, key).best;
    const total = scores.reduce((s, n) => s + n, 0);
    log[key] = total;
    const trimmed = trimLog(log);
    localStorage.setItem(DAILY_LOG_KEY, JSON.stringify(trimmed));
    if (existing === undefined) {
      const text = dailyMilestoneLine(dailyStats(trimmed, key), total, prevBest);
      pendingMilestone = text ? { key, text } : null;
    }
  } catch(e) {}
}

function takeDailyMilestone(key) {
  if (!pendingMilestone || pendingMilestone.key !== key) return '';
  const text = pendingMilestone.text;
  pendingMilestone = null;
  return text;
}

export function syncSkipBtn() {
  const btn = $('skip-btn');
  if (!btn) return;
  btn.innerHTML = getState().daily
    ? 'Bu soruyu geç <span class="skip-note">(0 puan sayılır)</span>'
    : 'Bu soruyu geç <span class="skip-note">(puanın düşmez)</span>';
}

// Records a scored answer of the running daily receipt (no-op outside a run).
export function recordDailyAnswer(score, guess) {
  const state = getState();
  if (!state.daily) return;
  state.daily.scores.push(score);
  state.daily.guesses?.push(Number.isFinite(guess) ? guess : null);
  state.daily.index = state.daily.scores.length;
  saveDaily(state.daily);
}

// "productId@date" of the next daily question, or null when there is no unfinished run.
export function dailyNextId() {
  const state = getState();
  if (state.daily && state.daily.index < state.daily.ids.length) return state.daily.ids[state.daily.index];
  return null;
}

// Skip button during a daily run. Returns true when it handled the click.
export function skipDaily() {
  const state = getState();
  if (!state.daily) return false;
  state.daily.scores.push(0);
  state.daily.guesses?.push(null);
  state.daily.index = state.daily.scores.length;
  saveDaily(state.daily);
  if (state.daily.index < state.daily.ids.length) {
    const [productId, date] = state.daily.ids[state.daily.index].split('@');
    deps.nextQuestion(productId, date);
    return true;
  }
  // Skipping the last one has no result screen for the card, so show the finished receipt on the menu.
  const finished = { key: state.daily.key, ids: [...state.daily.ids], scores: [...state.daily.scores], guesses: state.daily.guesses ? [...state.daily.guesses] : undefined };
  state.daily = null;
  lastDotsCount = null;
  state.question = null; // otherwise "Fiyat Tahmini" would reopen the skipped daily question
  syncSkipBtn();
  history.replaceState(null, '', '#');
  deps.renderHome();
  openDailyReview(finished);
  return true;
}

// The #gunun-fisi route: shows a finished receipt, otherwise starts or resumes the run.
export function startOrShareDaily() {
  const state = getState();
  const saved = loadDaily();
  // An unfinished run from before midnight keeps its own key, so its receipt is logged under that day.
  const key = saved?.key ?? dayKey();
  if (saved && saved.ids.length > 0 && saved.scores.length >= saved.ids.length) {
    history.replaceState(null, '', '#');
    deps.renderHome();
    openDailyReview(saved);
  } else {
    const ids = saved?.ids.length
      ? saved.ids
      // Everyone compares the same receipt, so it is built from everyday products only.
      : dailyQuestions(state.all.filter((q) => FOLLOW_UP_IDS.includes(q.productId)), key, categoryOf).map((q) => q.id);
    preloadIcons(dailyIconUrls(state.all, ids));
    const scores = saved ? [...saved.scores] : [];
    // A run resumed from an old save has no guesses for its first answers: track none rather than mislabel them as skips.
    const guesses = !saved || scores.length === 0 ? [] : saved.guesses && [...saved.guesses];
    state.daily = { key, ids, index: scores.length, scores, guesses: guesses ?? null };
    lastDotsCount = scores.length;
    const [productId, date] = (ids[state.daily.index] ?? '').split('@');
    // The address stays #gunun-fisi during the run, so a reload picks the run up from storage.
    deps.nextQuestion(productId, date);
  }
}

// Rows with date, product, real price, score and colour tier; shared by the end-of-run card and the review dialog.
export function dailyLines(all, ids, scores, guesses) {
  return ids.map((id, i) => {
    const raw = scores?.[i];
    const score = Number.isFinite(raw) ? raw : 0;
    // Same colour as the shared squares: a 0-point row is red there too (🟥).
    const tier = scoreTier(score);
    const dq = all.find((x) => x.id === id);
    if (!dq) return { label: 'Soru', detail: `${score} puan`, guessPart: '', scorePart: `${score} puan`, tier };
    // productId + date let the UI link the row to the archive, pinned at the question's date.
    return { ...dailyRowText({ date: dq.date, title: questionTitle(dq), price: dq.price, score, guess: guesses?.[i] }), tier, productId: dq.productId, date: dq.date };
  });
}

// Tracks how many daily scores were already shown as dots so only a newly answered or skipped dot pops.
let lastDotsCount = null;

/** Renders the question screen's Günün Fişi progress row with 5 tier-coloured/ring dots. */
export function renderDailyRound(el) {
  const daily = getState().daily;
  if (!el || !daily) return;
  const total = daily.ids.length;
  const dots = dailyProgressDots(daily.scores, total);
  const done = dots.filter((d) => d.status === 'done').length;
  const step = Math.min(done + 1, total);
  const popIndex = lastDotsCount !== null && done > lastDotsCount ? done - 1 : -1;
  lastDotsCount = done;

  const dotsHtml = dots.map((d, i) => {
    if (d.status === 'done') {
      const pop = i === popIndex ? ' daily-dot-pop' : '';
      return `<span class="tally-dot${pop}" data-tier="${escapeHTML(d.tier)}" title="${d.score} puan"></span>`;
    }
    const cls = d.status === 'current' ? 'daily-dot-current' : 'daily-dot-upcoming';
    return `<span class="tally-dot ${cls}"></span>`;
  }).join('');

  el.classList.add('is-daily');
  el.innerHTML = `<span>Günün fişi · ${step}/${total}</span><span class="daily-dots" aria-hidden="true">${dotsHtml}</span>`;
  el.querySelector('.daily-dot-pop')?.addEventListener('animationend', (e) => {
    e.currentTarget.classList.remove('daily-dot-pop');
  }, { once: true });
}

// Each " · " part stays on one line; the dot stays with the part before it so a wrapped line never starts with "·".
function detailHtml(text) {
  const parts = String(text).split(' · ');
  return parts.map((p, i) => `<span class="nw">${escapeHTML(p)}${i === parts.length - 1 ? '' : ' ·'}</span>`).join(' ');
}

// Splits "86 puan" into the number and unit so the right-aligned badge can stack them.
function scoreBadgeHtml(scorePart, tierAttr) {
  const text = String(scorePart ?? '').trim();
  const space = text.indexOf(' ');
  const pts = space > 0 ? text.slice(0, space) : text;
  const unit = space > 0 ? text.slice(space + 1) : '';
  return `<span class="daily-row-score"${tierAttr}><strong class="daily-row-pts">${escapeHTML(pts)}</strong>`
    + (unit ? `<span class="daily-row-unit">${escapeHTML(unit)}</span>` : '')
    + '</span>';
}

function renderDailyRows(lines) {
  return lines.map((l, i) => {
    const tierAttr = l.tier ? ` data-tier="${escapeHTML(l.tier)}"` : '';
    const dot = `<span class="tally-dot"${tierAttr} aria-hidden="true"></span>`;
    const labelHtml = `<span class="daily-row-label">${dot}${escapeHTML(l.label)}</span>`;
    const guessHtml = l.guessPart ? `<span class="daily-row-guess">${detailHtml(l.guessPart)}</span>` : '';
    const badgeHtml = scoreBadgeHtml(l.scorePart ?? l.detail, tierAttr);
    if (!l.productId) {
      return `<li class="daily-row-plain" style="--row-i:${i}">${labelHtml}${guessHtml}${badgeHtml}</li>`;
    }
    // The whole row is the tap target; the arrow is decoration, the aria-label says where it goes.
    const aria = escapeHTML(`${l.label}, ${l.detail}. Fiyat geçmişini aç`);
    return `<li style="--row-i:${i}"><a class="daily-row-link" href="#arsiv" data-product="${escapeHTML(l.productId)}" data-date="${escapeHTML(l.date)}" aria-label="${aria}">`
      + `${labelHtml}${guessHtml}${badgeHtml}<span class="daily-row-go" aria-hidden="true">→</span></a></li>`;
  }).join('');
}

// Finished receipt from the menu: show the five rows again; sharing stays one tap away inside.
let reviewOpener = null;
// Kept for the share button: after midnight loadDaily() returns null and the tap would do nothing.
let reviewSaved = null;
// Day the dialog was opened on: only a day change after that closes it (a run that crossed midnight opens as yesterday's).
let reviewDay = null;

// A lapsed streak (every receipt skipped) must not be advertised as a live one.
function reviewStreak() {
  const streak = getState().streak;
  return streakAlive(streak, dayKey()) ? streak.count ?? 0 : 0;
}

// Tier comes from the per-question average so a 500-point day uses the same scale as one answer.
function renderWeekStrip(days) {
  const box = $('daily-review-week');
  const list = $('daily-review-week-days');
  if (!weekStripVisible(days)) {
    box.hidden = true;
    list.innerHTML = '';
    return;
  }
  const last = days.length - 1;
  list.innerHTML = days.map((d, i) => {
    const tier = d.total === null ? '' : ` data-tier="${scoreTier(Math.round(d.total / 5))}"`;
    const current = i === last ? ' aria-current="date"' : '';
    const total = d.total === null
      ? '<span class="daily-week-total" aria-hidden="true">–</span><span class="daily-week-sr">oynanmadı</span>'
      : `<span class="daily-week-total">${d.total}</span>`;
    return `<li class="daily-week-day"${tier}${current}><span class="daily-week-label">${escapeHTML(d.label)}</span>${total}</li>`;
  }).join('');
  box.hidden = false;
}

function openDailyReview(saved) {
  const state = getState();
  const dlg = $('daily-review');
  reviewSaved = saved;
  reviewDay = dayKey();
  const total = saved.scores.reduce((s, n) => s + n, 0);
  const milestone = takeDailyMilestone(saved.key);
  $('daily-review-title').textContent = dailyTitle(saved.key).replace(' · ', ' · '); // '· 19 KASIM' never starts a line
  $('daily-review-lines').innerHTML = renderDailyRows(dailyLines(state.all, saved.ids, saved.scores, saved.guesses));
  $('daily-review-total').textContent = dailyReviewTotalLine(total, reviewStreak());
  const milestoneEl = $('daily-review-milestone');
  if (milestoneEl) {
    milestoneEl.textContent = milestone;
    milestoneEl.hidden = !milestone;
  }
  const jumpText = dailyBiggestJumpLine(dailyBiggestJump(state.all, saved.ids));
  const jumpEl = $('daily-review-jump');
  if (jumpEl) {
    jumpEl.textContent = jumpText;
    jumpEl.hidden = !jumpText;
  }
  renderWeekStrip(lastSevenDays(loadDailyLog(), saved.key));
  $('daily-review-next').textContent = reviewNextLine(saved.key, dayKey());
  // A fresh open must not inherit "kopyalandı" from a share made just before closing.
  const shareBtn = $('daily-review-share');
  clearTimeout(shareBtn.restoreTimer);
  shareBtn.textContent = 'Fişini paylaş';
  shareBtn.dataset.label = 'Fişini paylaş';
  if (typeof dlg.showModal !== 'function') return;
  if (!dlg.open) {
    reviewOpener = document.activeElement;
    dlg.showModal();
  }
  if (milestone) {
    // One-shot gold ring matching new session records; never replays when reopening the review card.
    dlg.querySelector('.report-card')?.animate?.(
      [{ boxShadow: '0 0 0 0 rgba(224,160,32,.55)' }, { boxShadow: '0 0 0 8px rgba(224,160,32,0)' }],
      { duration: 900, easing: 'ease-out', delay: 180, fill: 'backwards' },
    );
  }
  shareBtn.focus();
}

// Called on every hash change: Back or a new route must not leave the modal over another screen.
export function closeDailyReview() {
  const dlg = document.getElementById('daily-review');
  if (dlg?.open) dlg.close();
}

// Minute tick while the dialog is open: refresh the countdown, close once the receipt is not today's.
function refreshDailyReview() {
  const dlg = document.getElementById('daily-review');
  if (!dlg?.open) return;
  if (!reviewSaved || reviewDay !== dayKey()) { dlg.close(); return; }
  $('daily-review-next').textContent = reviewNextLine(reviewSaved.key, dayKey());
}

export function initDailyReview() {
  const dlg = $('daily-review');
  $('daily-review-close').addEventListener('click', () => dlg.close());
  // Back on a phone should close the dialog first; a same-hash history step fires popstate but no hashchange.
  window.addEventListener('popstate', () => { if (dlg.open) dlg.close(); });
  $('daily-review-share').addEventListener('click', async () => {
    const saved = reviewSaved;
    if (!saved || saved.ids.length === 0) return;
    // Image preview first; the text share stays the fallback when the image cannot be drawn.
    if (await shareDailyImage({ key: saved.key, ids: saved.ids, scores: saved.scores, streak: reviewStreak(), btn: $('daily-review-share') })) return;
    shareTextWithStatus(dailyShareText({
      key: saved.key,
      scores: saved.scores,
      url: `${location.origin}${location.pathname}#gunun-fisi`, // a friend lands on the same five questions
      streak: reviewStreak(),
    }), $('daily-review-share'));
  });
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.addEventListener('close', () => {
    // The event is async: a close-then-reopen in one task (same-hash route) must not wipe the new state.
    if (dlg.open) return;
    const opener = reviewOpener;
    reviewOpener = null;
    reviewSaved = null;
    reviewDay = null;
    // Touch or URL opens leave no useful opener; fall back to the menu's daily card.
    if (opener && opener !== document.body && opener.isConnected && opener.offsetParent !== null) opener.focus();
    else if (!$('home-screen').hidden) document.querySelector('a.mode-daily')?.focus();
  });
}

// Report card branch for a daily run. Returns true when it handled the turn.
export function renderDailyCard() {
  const state = getState();
  if (!state.daily) return false;
  if (state.daily.scores.length < state.daily.ids.length) return true;
  const { key, ids, scores, guesses } = state.daily;
  state.daily = null;
  lastDotsCount = null;
  syncSkipBtn();
  // The run is over: a reload now should not reopen #gunun-fisi (that would share again).
  if (location.hash === '#gunun-fisi') history.replaceState(null, '', '#tahmin');
  const lines = dailyLines(state.all, ids, scores, guesses ?? undefined);
  const total = scores.reduce((s, n) => s + n, 0);
  state.reportCard = { daily: true, key, scores, ids };
  const milestone = takeDailyMilestone(key);
  $('r-card-title').textContent = dailyTitle(key);
  $('r-card-lines').innerHTML = renderDailyRows(lines);
  $('r-card-avg').textContent = dailyTotalLine(total, dailyStats(loadDailyLog(), key).yesterday);
  const milestoneEl = $('r-card-milestone');
  if (milestoneEl) {
    milestoneEl.textContent = milestone;
    milestoneEl.hidden = !milestone;
  }
  const jump = dailyBiggestJump(state.all, ids);
  const lastQ = state.all.find((x) => x.id === ids[ids.length - 1]);
  // The last question's receipt (with its own change line) is right above the card.
  const jumpText = jump && lastQ && jump.title === questionTitle(lastQ) ? '' : dailyBiggestJumpLine(jump);
  const jumpEl = $('r-card-jump');
  if (jumpEl) {
    jumpEl.textContent = jumpText;
    jumpEl.hidden = !jumpText;
  }
  // The bar button shares the receipt on this turn, so the card's own link would be a second button for it.
  dailyEndTurn = true;
  resetShareBtn();
  // The receipt is done: say that the next tap leaves it, instead of a plain "Sonraki soru".
  $('next-btn').textContent = 'Sonraki soru →';
  $('r-card').hidden = false;
  return true;
}

// The countdown text goes stale on a long-open menu; refresh it while the menu is visible.
let menuTimer = null;
function watchDailyMenu() {
  if (menuTimer) return;
  const menu = () => document.getElementById('home-screen');
  const refresh = () => {
    refreshDailyReview();
    if (document.visibilityState === 'visible' && menu() && !menu().hidden) renderDailyMenu();
  };
  document.addEventListener('visibilitychange', refresh);
  menuTimer = setInterval(refresh, 60000);
}

// Menu card: leaving a daily run for the menu ends it; the card picks the run up from storage.
export function endDailyDetour() {
  const state = getState();
  if (!state.daily) return;
  state.daily = null;
  lastDotsCount = null;
  state.question = null;
  syncSkipBtn();
}

export function renderDailyMenu() {
  endDailyDetour();
  watchDailyMenu();
  const daily = loadDaily();
  const dailyDone = daily && daily.ids.length > 0 && daily.scores.length >= daily.ids.length;
  const dailyInProgress = daily && daily.scores.length > 0 && daily.scores.length < daily.ids.length;
  $('m-daily').textContent = dailyDone
    // The countdown wraps as one piece ("Yeni fiş 17 saat sonra"), never "Yeni fiş" alone at a line end.
    ? `Bugünkü fişin ${daily.scores.reduce((s, n) => s + n, 0)}/500 · ${nextReceiptIn().replaceAll(' ', '\u00a0')}`
    : dailyInProgress ? dailyProgressMenuText(daily, dayKey())
      : dailyMenuMeta(dailyStats(loadDailyLog(), dayKey()));
  const dailyGo = dailyDone ? 'Fişini gör →' : dailyInProgress ? 'Devam et →' : '5 soruya başla →'; // tells it apart from the endless "Fiyat Tahmini"
  $('m-daily-go').textContent = dailyGo;
  $('m-daily-go').dataset.label = dailyGo;
}
