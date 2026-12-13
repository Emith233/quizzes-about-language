const desktop = document.querySelector('.desktop');
const desktopShell = document.getElementById('desktop-shell');
const windows = new Map([...desktop.querySelectorAll('[data-window]')].map((panel) => [panel.dataset.window, panel]));
const dock = desktopShell.querySelector('.dock');
const dockButtons = [...dock.querySelectorAll('[data-app]')];
const appLaunchers = new Map();
const normalWindowBase = 100;
const pinnedWindowBase = 500;
const runningApps = new Set(['files']);
const narrowDesktop = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const zoomAnimations = new WeakMap();
const titlebarControls = 'button, input, a, label, select, textarea';
const resizeDirections = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
let frontWindow;
let fullScreenWindow;
const windowOrder = [];

function desktopNotificationsAvailable() {
  return !desktopShell.hidden && document.getElementById('lock-screen').hidden;
}

function windowApp(panel) {
  const name = panel?.dataset.window;
  return panel?.dataset.windowApp ?? (name === 'compose' ? 'mail' : name);
}

function isPinnedWindow(panel) {
  return panel.dataset.pinned === 'true';
}

function restackWindows() {
  const ordinary = windowOrder.filter((panel) => !isPinnedWindow(panel));
  const pinned = windowOrder.filter(isPinnedWindow);
  const overflow = Math.max(0, ordinary.length - (pinnedWindowBase - normalWindowBase));
  ordinary.forEach((panel, index) => {
    panel.style.zIndex = normalWindowBase + Math.max(0, index - overflow);
  });
  pinned.forEach((panel, index) => { panel.style.zIndex = pinnedWindowBase + index; });
}

function updateDesktop() {
  document.getElementById('active-app').textContent = frontWindow?.dataset.name ?? '访达';
  for (const panel of windows.values()) {
    panel.classList.toggle('in-front', panel === frontWindow);
  }
  for (const button of dockButtons) {
    const app = button.dataset.app;
    const name = windowApp(frontWindow);
    button.classList.toggle('running', runningApps.has(app));
    button.classList.toggle('active', name === app);
  }
}

function bringToFront(panel) {
  if (!desktop.contains(panel)) return;
  if (frontWindow !== panel || windowOrder.at(-1) !== panel) raiseWindow(panel);
  frontWindow = panel;
  updateDesktop();
}

function raiseWindow(panel) {
  const index = windowOrder.indexOf(panel);
  if (index !== -1) windowOrder.splice(index, 1);
  windowOrder.push(panel);
  restackWindows();
}

function forgetWindow(panel) {
  const index = windowOrder.indexOf(panel);
  if (index !== -1) windowOrder.splice(index, 1);
  windows.delete(panel.dataset.window);
  panel.remove();
  restackWindows();
  updateDesktop();
}

function openWindow(name) {
  const launch = appLaunchers.get(name);
  if (launch) return launch();
  const panel = windows.get(name);
  if (!panel) return;
  if (panel.dataset.windowClosing) {
    zoomAnimations.get(panel)?.cancel();
    delete panel.dataset.windowClosing;
  }
  if (fullScreenWindow && fullScreenWindow !== panel && !isPinnedWindow(panel)) leaveFullScreen();
  runningApps.add(windowApp(panel));
  const wasHidden = panel.hidden;
  panel.hidden = false;
  if (panel.classList.contains('window-zoomed')) fitWindow(panel);
  delete panel.dataset.minimized;
  bringToFront(panel);
  if (wasHidden && allowsWindowMotion()) {
    zoomAnimations.set(panel, panel.animate([
      { opacity: 0, transform: 'translateY(9px) scale(.985)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 175, easing: 'cubic-bezier(.2, .72, .28, 1)' }));
  }
  const focusTarget = panel.querySelector('.window-caption') ?? panel;
  if (!focusTarget.hasAttribute('tabindex')) focusTarget.tabIndex = -1;
  focusTarget.focus({ preventScroll: true });
  return panel;
}

function hideWindow(panel, minimized) {
  zoomAnimations.get(panel)?.cancel();
  delete panel.dataset.windowClosing;
  if (fullScreenWindow === panel) leaveFullScreen();
  panel.hidden = true;
  if (minimized) panel.dataset.minimized = 'true';
  else delete panel.dataset.minimized;
  if (frontWindow === panel) {
    const open = windowOrder.filter((item) => !item.hidden && !item.inert);
    frontWindow = open.findLast(isPinnedWindow) ?? open.at(-1);
  }
  updateDesktop();
  focusAppLauncher(windowApp(panel));
}

function allowsWindowMotion() {
  return !reducedMotion.matches && !document.documentElement.classList.contains('game-reduce-motion');
}

function animateWindowClose(panel, minimized) {
  if (!allowsWindowMotion()) {
    hideWindow(panel, minimized);
    return;
  }
  if (panel.dataset.windowClosing) return;
  zoomAnimations.get(panel)?.cancel();
  panel.dataset.windowClosing = 'true';
  const animation = panel.animate([
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: minimized ? 'translateY(24px) scale(.96)' : 'scale(.985)' },
  ], { duration: minimized ? 175 : 130, easing: 'ease-in', fill: 'forwards' });
  zoomAnimations.set(panel, animation);
  animation.finished.then(() => hideWindow(panel, minimized), () => {
    if (zoomAnimations.get(panel) === animation) delete panel.dataset.windowClosing;
  });
}

function focusAppLauncher(app) {
  const launcher = dockButtons.find((button) => button.dataset.app === app && !button.hidden)
    ?? document.querySelector(`[data-desktop-icon="${app}"]`);
  launcher?.focus({ preventScroll: true });
}

function setFullScreenButton(panel, active) {
  const control = panel.querySelector('[data-window-action="maximize"]');
  control.setAttribute('aria-pressed', String(active));
  control.title = active ? '退出全屏' : '全屏';
  control.setAttribute('aria-label', (active ? '退出全屏' : '全屏') + '：' + panel.dataset.name);
}

function leaveFullScreen() {
  if (!fullScreenWindow) return;
  const panel = fullScreenWindow;
  fullScreenWindow = undefined;
  desktopShell.classList.remove('window-fullscreen');
  panel.classList.remove('immersive-window');
  setFullScreenButton(panel, false);
  for (const other of windows.values()) {
    other.inert = false;
    if (other === panel || other.classList.contains('window-zoomed')) fitWindow(other);
  }
}

function toggleFullScreen(panel) {
  if (panel === fullScreenWindow) {
    leaveFullScreen();
    return;
  }
  if (fullScreenWindow) leaveFullScreen();
  bringToFront(panel);
  for (const other of windows.values()) {
    if (!other.dataset.windowClosing) zoomAnimations.get(other)?.cancel();
  }
  fullScreenWindow = panel;
  desktopShell.classList.add('window-fullscreen');
  panel.classList.add('immersive-window');
  setFullScreenButton(panel, true);
  for (const other of windows.values()) other.inert = other !== panel && !isPinnedWindow(other);
}

function deskLimits(reserveDock = false) {
  const frame = desktop.getBoundingClientRect();
  const bottom = reserveDock && dock.getClientRects().length ? dock.getBoundingClientRect().top - frame.top - 5 : desktop.clientHeight;
  return {
    left: 7, top: 6, right: desktop.clientWidth - 7,
    bottom: Math.min(desktop.clientHeight, Math.max(68, bottom)),
  };
}

function between(value, lower, upper) {
  return Math.max(lower, Math.min(upper, value));
}

function limitPosition(panel, left, top) {
  const bounds = deskLimits();
  panel.style.left = between(left, bounds.left, bounds.right - panel.offsetWidth) + 'px';
  panel.style.top = between(top, bounds.top, bounds.bottom - panel.offsetHeight) + 'px';
}

function toggleWindowZoom(panel) {
  if (!desktop.contains(panel) || panel === fullScreenWindow) return;
  bringToFront(panel);
  const start = panel.getBoundingClientRect();
  zoomAnimations.get(panel)?.cancel();
  panel.classList.toggle('window-zoomed');
  fitWindow(panel);
  animateWindowBounds(panel, start);
}

function animateWindowBounds(panel, start) {
  if (!allowsWindowMotion()) return;
  const end = panel.getBoundingClientRect();
  if (!end.width || !end.height) return;
  const move = 'translate(' + (start.left - end.left) + 'px, ' + (start.top - end.top) + 'px)';
  const scale = 'scale(' + start.width / end.width + ', ' + start.height / end.height + ')';
  const animation = panel.animate([
    { transformOrigin: 'top left', transform: move + ' ' + scale },
    { transformOrigin: 'top left', transform: 'none' },
  ], { duration: 220, easing: 'cubic-bezier(.2, .72, .28, 1)' });
  zoomAnimations.set(panel, animation);
}

function fitWindow(panel) {
  if (panel.hidden || !desktop.contains(panel) || fullScreenWindow || !desktop.clientWidth) return;
  if (panel.classList.contains('window-zoomed')) {
    panel.style.setProperty('--zoom-height', deskLimits(true).bottom + 'px');
    return;
  }
  if (!panel.style.left || narrowDesktop.matches || mobileGameDisplay.matches) return;
  const bounds = deskLimits();
  if (panel.classList.contains('window-sized')) {
    panel.style.width = Math.min(panel.offsetWidth, bounds.right - bounds.left) + 'px';
    panel.style.height = Math.min(panel.offsetHeight, bounds.bottom - bounds.top) + 'px';
  }
  limitPosition(panel, panel.offsetLeft, panel.offsetTop);
}

function enableDrag(panel) {
  let origin;
  const endDrag = (event) => {
    if (origin?.id !== event.pointerId) return;
    const { handle, id } = origin;
    origin = undefined;
    if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
  };
  panel.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-drag]');
    if (!handle || !desktop.contains(panel) || event.button !== 0 || event.target.closest(titlebarControls)) return;
    if (narrowDesktop.matches || mobileGameDisplay.matches || panel === fullScreenWindow || panel.classList.contains('window-zoomed')) return;
    origin = { id: event.pointerId, handle, x: event.clientX, y: event.clientY, left: panel.offsetLeft, top: panel.offsetTop, moved: false };
    handle.setPointerCapture(event.pointerId);
  });
  panel.addEventListener('pointermove', (event) => {
    if (origin?.id !== event.pointerId) return;
    if (!(event.buttons & 1)) return endDrag(event);
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (!origin.moved && Math.hypot(dx, dy) < 4) return;
    if (!origin.moved) zoomAnimations.get(panel)?.cancel();
    origin.moved = true;
    limitPosition(panel, origin.left + dx, origin.top + dy);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) panel.addEventListener(type, endDrag);
}

function enableResize(panel) {
  const minimumWidths = { mail: 610, browser: 390, chat: 410, editor: 400, files: 310, 'app-store': 510, achievements: 420 };
  for (const direction of resizeDirections) {
    const handle = document.createElement('div');
    handle.className = 'window-resize window-resize-' + direction;
    handle.setAttribute('aria-hidden', 'true');
    panel.append(handle);
    let origin;
    const endResize = (event) => {
      if (origin?.id !== event.pointerId) return;
      const { id } = origin;
      origin = undefined;
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
      panel.classList.remove('window-resizing');
    };
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || narrowDesktop.matches || mobileGameDisplay.matches || panel === fullScreenWindow || panel.classList.contains('window-zoomed')) return;
      event.preventDefault();
      zoomAnimations.get(panel)?.cancel();
      const left = panel.offsetLeft;
      const top = panel.offsetTop;
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      origin = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        left, top, right: left + width, bottom: top + height,
        minWidth: Math.min(width, minimumWidths[panel.dataset.window] ?? 275),
        minHeight: Math.min(height, panel.dataset.window === 'mail' ? 290 : 180),
        bounds: deskLimits(),
      };
      handle.setPointerCapture(event.pointerId);
      panel.classList.add('window-resizing');
    });
    handle.addEventListener('pointermove', (event) => {
      if (origin?.id !== event.pointerId) return;
      if (!(event.buttons & 1)) return endResize(event);
      const { x, y, minWidth, minHeight, bounds } = origin;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      let { left, right, top, bottom } = origin;
      if (direction.includes('w')) left = between(left + dx, bounds.left, right - minWidth);
      if (direction.includes('e')) right = between(right + dx, left + minWidth, bounds.right);
      if (direction.includes('n')) top = between(top + dy, bounds.top, bottom - minHeight);
      if (direction.includes('s')) bottom = between(bottom + dy, top + minHeight, bounds.bottom);
      Object.assign(panel.style, {
        left: left + 'px', top: top + 'px', width: right - left + 'px', height: bottom - top + 'px',
      });
      panel.classList.add('window-sized');
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, endResize);
  }
}

for (const panel of windows.values()) {
  setFullScreenButton(panel, false);
  panel.addEventListener('pointerdown', () => bringToFront(panel));
  panel.addEventListener('focusin', () => bringToFront(panel));
  panel.querySelector('.window-controls').addEventListener('click', (event) => {
    if (panel.dataset.windowClosing) return;
    const action = event.target.dataset.windowAction;
    if (action === 'maximize') {
      const start = panel.getBoundingClientRect();
      toggleFullScreen(panel);
      animateWindowBounds(panel, start);
    } else if (action === 'close' || action === 'minimize') animateWindowClose(panel, action === 'minimize');
  });
  panel.addEventListener('dblclick', (event) => {
    if (mobileGameDisplay.matches || !event.target.closest('[data-drag], .window-resize') || event.target.closest(titlebarControls)) return;
    toggleWindowZoom(panel);
  });
  enableDrag(panel);
  enableResize(panel);
}

window.addEventListener('resize', () => {
  for (const panel of windows.values()) {
    if (panel.dataset.windowClosing) continue;
    zoomAnimations.get(panel)?.cancel();
    fitWindow(panel);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !fullScreenWindow || event.defaultPrevented || document.querySelector('dialog[open]')) return;
  if (event.target.closest('#mail-login-form input')) return;
  event.preventDefault();
  leaveFullScreen();
});

document.querySelectorAll('[data-app]').forEach((button) => {
  button.addEventListener('click', () => openWindow(button.dataset.app));
});

const clock = document.getElementById('clock');
const clockDate = clock.querySelector('.menu-clock-date');
const clockTime = clock.querySelector('.menu-clock-time');
const lockClock = document.getElementById('lock-system-time');
const lockDate = document.getElementById('lock-date');
const lockDateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long', timeZone: gameTimeZone });
const clockDateFormat = new Intl.DateTimeFormat('zh-CN', {
  month: 'long', day: 'numeric', weekday: 'short', timeZone: gameTimeZone,
});
let lastGameCycle = gameCycleIndex();
function updateClock() {
  const stamp = Date.now();
  const now = gameDate(stamp);
  clock.dateTime = now.toISOString();
  clockDate.textContent = clockDateFormat.formatToParts(now)
    .map(({ type, value }) => type === 'weekday' ? ' ' + value : value).join('');
  clockTime.textContent = gameHourFormat.format(now);
  lockClock.dateTime = clock.dateTime;
  lockClock.textContent = gameHourFormat.format(now);
  lockDate.dateTime = clock.dateTime.slice(0, 10);
  lockDate.textContent = lockDateFormat.format(now);
  const cycle = gameCycleIndex(stamp);
  if (lastGameCycle !== cycle) {
    lastGameCycle = cycle;
    document.dispatchEvent(new Event('game:cycle-change'));
  }
}
updateClock();
setInterval(updateClock, 1000);
updateDesktop();
