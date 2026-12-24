// The player's name badge: drops in on a promotion, and opens from the menu's title line with the whole ladder.
import { RANKS, rankIndex, rankPercent, nextRankText } from './rank.js';

const $ = (id) => document.getElementById(id);

/** `celebrate`: the promotion moment (badge only). Otherwise the menu view, with every title listed. */
export function openBadge(total, { celebrate = false } = {}) {
  const dlg = $('badge');
  if (!dlg || typeof dlg.showModal !== 'function' || document.querySelector('dialog[open]')) return false;
  const i = rankIndex(total);
  $('badge-kicker').textContent = celebrate ? 'Terfi ettin!' : 'Unvanın';
  $('badge-icon').textContent = RANKS[i].icon;
  $('badge-name').textContent = RANKS[i].name;
  $('badge-next').textContent = nextRankText(total) || 'En yüksek unvan sende.';
  $('badge-bar').style.setProperty('--rank', `${rankPercent(total)}%`);
  const list = $('badge-ladder');
  list.hidden = celebrate;
  list.replaceChildren(...(celebrate ? [] : RANKS.map((r, n) => {
    const li = document.createElement('li');
    li.className = n < i ? 'done' : n === i ? 'now' : 'later';
    if (n === i) li.setAttribute('aria-current', 'step');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = r.icon;
    const name = document.createElement('span');
    name.textContent = r.name;
    const from = document.createElement('small');
    from.textContent = n < i ? '✓' : `${r.from.toLocaleString('tr-TR')} puan`;
    if (n < i) from.setAttribute('aria-label', 'kazandın');
    li.append(icon, name, from);
    return li;
  })));
  $('badge-close').textContent = celebrate ? 'Devam et' : 'Kapat';
  dlg.classList.toggle('celebrate', celebrate);
  dlg.showModal();
  dlg.scrollTop = 0;
  return true;
}

export function closeBadge() {
  if ($('badge')?.open) $('badge').close();
}

export function initBadge() {
  const dlg = $('badge');
  $('badge-close')?.addEventListener('click', closeBadge);
  // A tap beside the card closes it, like other sheets.
  dlg?.addEventListener('click', (e) => { if (!e.target.closest('.badge-card')) closeBadge(); });
}
