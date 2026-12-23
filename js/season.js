// New Year mood: light snow behind the menu, 24 December to 2 January.

export function isSnowSeason(todayKey) {
  const md = String(todayKey).slice(5);
  return md >= '12-24' || (md >= '01-01' && md <= '01-02');
}

export function renderSnow(todayKey, count = 18) {
  const old = document.getElementById('snow');
  if (!isSnowSeason(todayKey)) { old?.remove(); return; }
  if (old) return;
  const layer = document.createElement('div');
  layer.id = 'snow';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i += 1) {
    const flake = document.createElement('span');
    const size = 4 + Math.random() * 5;
    const seconds = 9 + Math.random() * 9;
    flake.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${seconds}s;animation-delay:-${Math.random() * seconds}s`;
    flake.style.setProperty('--drift', `${(Math.random() - 0.5) * 80}px`);
    layer.append(flake);
  }
  document.body.prepend(layer);
}
