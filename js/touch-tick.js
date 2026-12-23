// A light tick under the finger when a button is pressed.
// Android has navigator.vibrate. iPhone Safari does not, and since iOS 26.5 a script cannot trigger a tick at
// all: iOS only ticks when the finger itself flips a native switch. So each button gets a see-through label
// tied to a hidden <input switch>; the tap flips the switch (tick) and is passed on to the button.
const HOSTS = 'button, a.mode-card';

export function tickMode(nav = globalThis.navigator, inputProto = globalThis.HTMLInputElement?.prototype) {
  if (typeof nav?.vibrate === 'function') return 'vibrate';
  return inputProto && 'switch' in inputProto && nav?.maxTouchPoints > 0 ? 'switch' : 'none';
}

function addSwitch(host, allowed) {
  if ([...host.children].some((c) => c.classList.contains('touch-tick'))) return;
  const label = document.createElement('label');
  label.className = 'touch-tick';
  label.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  label.append(input);
  // One tap makes two clicks (label, then switch); the button must hear exactly one.
  label.addEventListener('click', (e) => {
    if (e.target === input) return;
    e.stopPropagation();
    if (allowed() && !host.disabled) return; // the browser now flips the switch, which clicks below
    e.preventDefault();
    host.click();
  });
  input.addEventListener('click', (e) => {
    e.stopPropagation();
    host.click();
  });
  // The hidden switch may take the focus on a tap; it belongs to the button (Enter, screen readers).
  input.addEventListener('focus', () => host.focus({ preventScroll: true }));
  host.append(label);
}

/** `allowed` is asked on every tap, so the sound button switches ticks off too. */
export function initTouchTick({ allowed, vibrate }) {
  const mode = tickMode();
  if (mode === 'vibrate') {
    document.addEventListener('click', (e) => {
      if (e.isTrusted && e.target.closest?.(HOSTS) && allowed()) vibrate(8);
    }, true);
  } else if (mode === 'switch') {
    const scan = (root) => {
      if (root.matches?.(HOSTS)) addSwitch(root, allowed);
      for (const el of root.querySelectorAll?.(HOSTS) ?? []) addSwitch(el, allowed);
    };
    scan(document.body);
    // Buttons are created and relabelled all the time; a new textContent also drops the label.
    new MutationObserver((records) => {
      for (const r of records) {
        const host = r.target.closest?.(HOSTS);
        if (host) addSwitch(host, allowed);
        for (const n of r.addedNodes) if (n.nodeType === 1 && !n.classList.contains('touch-tick')) scan(n);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  return mode;
}
