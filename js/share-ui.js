// Sharing UI: the send sheet, image preview and the share/ask actions.
// main.js owns `state`; it is read through getters so there is never a second copy.
import { formatPeriod } from './format.js';
import { buildContextLine } from './game.js';
import { buildShareText, buildShareImageModel, shareImageKey, buildShareFileName, questionTitle } from './share-model.js';
import { stampTitle } from './banter.js';
import { buildPriceChart } from './price-chart.js';
import { askUrl, askText } from './ask-link.js';

const $ = (id) => document.getElementById(id);
let deps = null;
const getState = () => deps.getState();

let shareOriginalLabel = '';
let shareTimeoutId = null;

let askTimeoutId = null;

function resetShareBtn() {
  if (shareTimeoutId !== null) {
    clearTimeout(shareTimeoutId);
    shareTimeoutId = null;
  }
  if (askTimeoutId !== null) {
    clearTimeout(askTimeoutId);
    askTimeoutId = null;
  }
  const bar = $('share-btn');
  clearTimeout(bar.restoreTimer);
  if (shareOriginalLabel) {
    bar.textContent = shareOriginalLabel;
    bar.removeAttribute('aria-busy');
  }
  delete bar.dataset.label;
}

// Button labels change silently for screen readers, so mirror transient feedback here.
// Clearing first makes an identical repeated message announce again.
let announceTimeoutId = null;
function announce(text) {
  const el = $('sr-status');
  el.textContent = '';
  clearTimeout(announceTimeoutId);
  announceTimeoutId = setTimeout(() => { el.textContent = text; }, 60);
}

function setBtnStatus(btnId, text) {
  if (shareTimeoutId !== null) clearTimeout(shareTimeoutId);
  announce(text);
  $(btnId).textContent = text;
  $(btnId).removeAttribute('aria-busy');
  shareTimeoutId = setTimeout(() => {
    resetShareBtn();
  }, 2000);
}

// One cached blob promise for the current result; a different key means the player moved on.
let warm = null;

function currentShareKey() {
  const st = getState();
  return shareImageKey(st.question, st.result, { played: st.played, total: st.total, round: st.round });
}

async function buildShareBlob() {
  const q = getState().question;
  const r = getState().result;
  const contextText = buildContextLine(q, getState().all);
  const model = buildShareImageModel(q, r, { contextLine: contextText });
  const t = getState().timelines.find((t) => t.id === q.productId);
  model.chart = t
    ? buildPriceChart(t.rows, { width: 760, height: 260, highlightDate: q.date, refPrice: r.guess, pad: { top: 40, right: 24, bottom: 44, left: 24 } })
    : null;
  // After a few rounds the stamp rates the whole session instead of this one guess.
  if (getState().played >= 3) model.stamp = stampTitle(getState().total / getState().played) ?? model.stamp;
  const { renderShareImage } = await import('./share-image.js');
  return await renderShareImage(model);
}

// Draws the image in idle time after the receipt is handed over, so the share tap has nothing left to wait for.
export function warmShareImage() {
  if (!deps) return;
  const key = currentShareKey();
  if (!key || warm?.key === key) return;
  warm = null;
  // The module itself is worth loading even if the image is skipped later.
  import('./share-image.js').catch(() => {});
  const run = () => {
    if (warm?.key === key || currentShareKey() !== key || $('result-screen').hidden) return;
    const entry = { key, promise: null };
    entry.promise = buildShareBlob().then((b) => {
      if (!b) throw new Error('empty blob');
      return b;
    });
    entry.promise.catch(() => { if (warm === entry) warm = null; });
    warm = entry;
  };
  // Wait for the 0.38 s hand-over slide to finish first: the canvas draw is one long task and landed in
  // the slide's tail (measured ~250 ms at 4x CPU slowdown). Then only in real idle time.
  setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 3000 });
    else setTimeout(run, 300);
  }, 600);
}

async function prepareShareImage(btnId) {
  const btn = $(btnId);
  if (btn.hasAttribute('aria-busy')) return null;

  const key = currentShareKey();
  if (warm && warm.key === key) {
    // A ready (or nearly ready) warm image skips the "Hazırlanıyor…" flash; a failed one falls back below.
    const entry = warm;
    try {
      return await entry.promise;
    } catch {
      if (warm === entry) warm = null;
    }
  }

  btn.setAttribute('aria-busy', 'true');
  btn.textContent = 'Hazırlanıyor…';
  announce('Hazırlanıyor…');

  // Everything after the busy mark sits in the try, so a failure never leaves the button stuck on "Hazırlanıyor…".
  // Record the in-flight render in `warm` so a pending idle warm run sees `warm.key === key` and skips.
  let entry = null;
  try {
    const promise = buildShareBlob();
    if (key) {
      entry = { key, promise };
      warm = entry;
    }
    const blob = await promise;
    if (!blob && warm === entry) warm = null;
    return blob;
  } catch (err) {
    if (warm === entry) warm = null;
    console.warn('Görsel hazırlanamadı', err);
    return null;
  }
}

function canShareImageFiles() {
  try {
    return Boolean(navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] }));
  } catch {
    return false;
  }
}

async function share() {
  const q = getState().question;
  const r = getState().result;
  const text = buildShareText(q, r, location.origin + location.pathname);
  if ($('share-btn').hasAttribute('aria-busy')) return;

  // Only draw the image when the browser can actually share files (mostly phones).
  const filesSupported = canShareImageFiles();
  const blob = filesSupported ? await prepareShareImage('share-btn') : null;

  if (blob) {
    const file = new File([blob], buildShareFileName(q), { type: 'image/png' });
    if (navigator.canShare({ files: [file] })) {
      resetShareBtn();
      try {
        await navigator.share({ files: [file], text });
      } catch (err) {
        // Slow image rendering can consume the tap's user activation; the blob stays cached in `warm`
        // so a second tap shares immediately.
        if (err?.name === 'NotAllowedError') {
          setBtnStatus('share-btn', 'Hazır, bir daha dokun');
        } else if (err?.name !== 'AbortError') {
          console.warn(err);
        }
      }
      return;
    }
  }

  // Text fallback: share sheet without files, or copy to the clipboard.
  try {
    if (navigator.share) {
      resetShareBtn();
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      setBtnStatus('share-btn', filesSupported ? 'Görsel hazırlanamadı, metin kopyalandı.' : 'Metin kopyalandı ✓');
    }
  } catch (err) {
    if (err?.name !== 'AbortError') console.warn(err);
    resetShareBtn();
  }
}

// The send sheet asks with the player's score.
// Feedback shows on the button the player pressed (the sheet is closed, so its opener).
async function askFriend({ btn }) {
  const q = getState().question;
  if (!q) return;
  const score = getState().result ? getState().result.score : null;
  const base = location.origin + location.pathname;
  const text = askText(formatPeriod(q.date), questionTitle(q), score);
  const url = askUrl(q, base, score);
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
    } catch (err) {
      if (err.name !== 'AbortError') console.warn(err);
    }
    return;
  }
  const setAskStatus = (msg) => {
    if (askTimeoutId !== null) clearTimeout(askTimeoutId);
    announce(msg);
    btn.textContent = msg;
    askTimeoutId = setTimeout(() => {
      askTimeoutId = null;
      if (btn.dataset.label) btn.textContent = btn.dataset.label;
      else resetShareBtn();
    }, 2000);
  };
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    setAskStatus('Bağlantı kopyalandı ✓');
  } catch {
    setAskStatus('Kopyalanamadı');
  }
}

let previewUrl = null;
let previewFile = null;

function closePreview() {
  const dlg = $('share-preview');
  if (dlg?.open) dlg.close();
  // Also close the send sheet so browser Back (onHashChange) never leaves it open over the next screen.
  const sheet = $('send-sheet');
  if (sheet?.open) sheet.close();
}

function cleanupPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
  previewFile = null;
  $('share-preview-img').alt = 'Paylaşılacak sonuç görseli';
  $('share-preview-img').removeAttribute('src');
}

function saveFromPreview() {
  if (!previewUrl) return;
  const a = document.createElement('a');
  a.href = previewUrl;
  a.download = previewFile.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  announce('İndiriliyor…');
}

async function sharePreviewFile() {
  if (!previewFile) return;
  const text = buildShareText(getState().question, getState().result, location.origin + location.pathname);
  try {
    if (navigator.canShare({ files: [previewFile] })) await navigator.share({ files: [previewFile], text });
  } catch (err) {
    if (err.name !== 'AbortError') console.warn(err);
  }
}

// "Resmi telefona kaydet" first shows what will be saved, so players know the image before it leaves the page.
async function downloadImage() {
  const btn = $('share-btn');
  if (btn.hasAttribute('aria-busy')) return;

  const blob = await prepareShareImage('share-btn');
  if (!blob) {
    setBtnStatus('share-btn', 'Görsel hazırlanamadı.');
    return;
  }
  resetShareBtn();
  // The player may have left the result while the image was drawn.
  if ($('result-screen').hidden) return;

  cleanupPreview();
  previewFile = new File([blob], buildShareFileName(getState().question), { type: 'image/png' });
  previewUrl = URL.createObjectURL(blob);
  const dlg = $('share-preview');
  if (typeof dlg.showModal !== 'function') {
    // Very old browsers have no <dialog>: download straight away as before.
    saveFromPreview();
    cleanupPreview();
    return;
  }
  $('share-preview-img').src = previewUrl;
  $('share-preview-share').hidden = !canShareImageFiles();
  dlg.showModal();
  $('share-preview-save').focus();
  announce('Görsel hazır.'); // replaces "Hazırlanıyor…" for screen readers
}

// One bar button, three jobs: the sheet lets the player choose what to send.
function initSendSheet() {
  const dlg = $('send-sheet');
  const opener = $('share-btn');
  const choose = (fn) => () => {
    if (dlg.open) dlg.close();
    // Called in the same click task, so navigator.share still has the tap's user activation.
    fn();
  };
  $('send-result').addEventListener('click', choose(share));
  $('send-ask').addEventListener('click', choose(() => askFriend({ btn: opener })));
  $('send-save').addEventListener('click', choose(downloadImage));
  $('send-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.addEventListener('close', () => {
    // Closed by a button, Escape or the backdrop: drop the history entry the sheet added, so Back later
    // leaves the result as before. (Closed by Back itself: that entry is already gone.)
    if (history.state?.sendSheet) history.back();
    if (!$('result-screen').hidden) opener.focus();
  });
  // On a phone, Back should close the sheet and stay on the result instead of leaving the screen.
  window.addEventListener('popstate', () => { if (dlg.open) dlg.close(); });
  opener.addEventListener('click', (e) => {
    if (opener.hasAttribute('aria-busy')) return;
    if (typeof dlg.showModal !== 'function') { share(); return; }
    dlg.showModal();
    // Same URL, so no hashchange: Back only pops this entry (see popstate above).
    history.pushState({ sendSheet: true }, '', location.href);
    $('send-result').focus();
  });
}

function initSharePreview() {
  const dlg = $('share-preview');
  $('share-preview-save').addEventListener('click', saveFromPreview);
  $('share-preview-share').addEventListener('click', sharePreviewFile);
  $('share-preview-close').addEventListener('click', closePreview);
  // Backdrop clicks target the dialog itself, but so do clicks on its padding: check the box.
  dlg.addEventListener('click', (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePreview();
  });
  dlg.addEventListener('close', () => {
    cleanupPreview();
    if (!$('result-screen').hidden) $('share-btn').focus();
  });
}

// `deps`: { getState } so main.js keeps ownership of its state.
export function initShareUi(d) {
  deps = d;
  shareOriginalLabel = $('share-btn').textContent;
  initSendSheet();
  initSharePreview();
}

export { resetShareBtn, closePreview };
