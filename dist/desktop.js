const desktop = document.querySelector('.desktop');
const desktopShell = document.getElementById('desktop-shell');
const windows = new Map([...desktop.querySelectorAll('[data-window]')].map((panel) => [panel.dataset.window, panel]));
const dock = desktopShell.querySelector('.dock');
const dockButtons = [...dock.querySelectorAll('[data-app]')];
const runningApps = new Set(['files']);
const narrowDesktop = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const zoomAnimations = new WeakMap();
const resizeDirections = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
let frontWindow;
let fullScreenWindow;
let order = 10;

function updateDesktop() {
  document.getElementById('active-app').textContent = frontWindow?.dataset.name ?? '访达';
  for (const panel of windows.values()) {
    panel.classList.toggle('in-front', panel === frontWindow);
  }
  for (const button of dockButtons) {
    const app = button.dataset.app;
    const name = frontWindow?.dataset.window;
    button.classList.toggle('running', runningApps.has(app));
    button.classList.toggle('active', name === app || (name === 'compose' && app === 'mail'));
  }
}

function bringToFront(panel) {
  if (frontWindow !== panel) panel.style.zIndex = ++order;
  frontWindow = panel;
  updateDesktop();
}

function openWindow(name) {
  const panel = windows.get(name);
  if (!panel) return;
  if (fullScreenWindow && fullScreenWindow !== panel) leaveFullScreen();
  runningApps.add(name === 'compose' ? 'mail' : name);
  panel.hidden = false;
  if (panel.classList.contains('window-zoomed')) fitWindow(panel);
  delete panel.dataset.minimized;
  bringToFront(panel);
  const caption = panel.querySelector('.window-caption');
  if (caption) {
    caption.tabIndex = -1;
    caption.focus({ preventScroll: true });
  }
  return panel;
}

function hideWindow(panel, minimized) {
  zoomAnimations.get(panel)?.cancel();
  if (fullScreenWindow === panel) leaveFullScreen();
  panel.hidden = true;
  if (minimized) panel.dataset.minimized = 'true';
  else delete panel.dataset.minimized;
  if (frontWindow === panel) {
    const open = [...windows.values()].filter((item) => !item.hidden);
    frontWindow = open.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
  }
  updateDesktop();
  const app = panel.dataset.window === 'compose' ? 'mail' : panel.dataset.window;
  dockButtons.find((button) => button.dataset.app === app)?.focus({ preventScroll: true });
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
  for (const other of windows.values()) zoomAnimations.get(other)?.cancel();
  fullScreenWindow = panel;
  desktopShell.classList.add('window-fullscreen');
  panel.classList.add('immersive-window');
  setFullScreenButton(panel, true);
  for (const other of windows.values()) other.inert = other !== panel;
}

function deskLimits() {
  const frame = desktop.getBoundingClientRect();
  const bottom = dock.getBoundingClientRect().top - frame.top - 5;
  return {
    left: 7, top: 6, right: desktop.clientWidth - 7,
    bottom: Math.max(68, Math.min(desktop.clientHeight - 7, bottom)),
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
  if (panel === fullScreenWindow) return;
  bringToFront(panel);
  const start = panel.getBoundingClientRect();
  zoomAnimations.get(panel)?.cancel();
  panel.classList.toggle('window-zoomed');
  fitWindow(panel);
  if (reducedMotion.matches) return;

  const end = panel.getBoundingClientRect();
  const move = 'translate(' + (start.left - end.left) + 'px, ' + (start.top - end.top) + 'px)';
  const scale = 'scale(' + start.width / end.width + ', ' + start.height / end.height + ')';
  const animation = panel.animate([
    { transformOrigin: 'top left', transform: move + ' ' + scale },
    { transformOrigin: 'top left', transform: 'none' },
  ], { duration: 220, easing: 'cubic-bezier(.2, .72, .28, 1)' });
  zoomAnimations.set(panel, animation);
}

function fitWindow(panel) {
  if (panel.hidden || fullScreenWindow || !desktop.clientWidth) return;
  if (panel.classList.contains('window-zoomed')) {
    panel.style.setProperty('--zoom-height', deskLimits().bottom + 'px');
    return;
  }
  if (!panel.style.left || narrowDesktop.matches) return;
  const bounds = deskLimits();
  if (panel.classList.contains('window-sized')) {
    panel.style.width = Math.min(panel.offsetWidth, bounds.right - bounds.left) + 'px';
    panel.style.height = Math.min(panel.offsetHeight, bounds.bottom - bounds.top) + 'px';
  }
  limitPosition(panel, panel.offsetLeft, panel.offsetTop);
}

function enableDrag(panel) {
  const handle = panel.querySelector('[data-drag]');
  let origin;
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button, input, a, label')) return;
    if (narrowDesktop.matches || panel === fullScreenWindow || panel.classList.contains('window-zoomed')) return;
    origin = { id: event.pointerId, x: event.clientX, y: event.clientY, left: panel.offsetLeft, top: panel.offsetTop, moved: false };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', (event) => {
    if (origin?.id !== event.pointerId) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (!origin.moved && Math.hypot(dx, dy) < 4) return;
    if (!origin.moved) zoomAnimations.get(panel)?.cancel();
    origin.moved = true;
    limitPosition(panel, origin.left + dx, origin.top + dy);
  });
  handle.addEventListener('lostpointercapture', () => { origin = undefined; });
}

function enableResize(panel) {
  const minimumWidths = { mail: 610, browser: 390, chat: 410, editor: 400, files: 310 };
  for (const direction of resizeDirections) {
    const handle = document.createElement('div');
    handle.className = 'window-resize window-resize-' + direction;
    handle.setAttribute('aria-hidden', 'true');
    panel.append(handle);
    let origin;
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || narrowDesktop.matches || panel === fullScreenWindow || panel.classList.contains('window-zoomed')) return;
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
    handle.addEventListener('lostpointercapture', () => {
      origin = undefined;
      panel.classList.remove('window-resizing');
    });
  }
}

for (const panel of windows.values()) {
  setFullScreenButton(panel, false);
  panel.addEventListener('pointerdown', () => bringToFront(panel));
  panel.addEventListener('focusin', () => bringToFront(panel));
  panel.querySelector('.window-controls').addEventListener('click', (event) => {
    const action = event.target.dataset.windowAction;
    if (action === 'maximize') toggleFullScreen(panel);
    if (action === 'close' || action === 'minimize') hideWindow(panel, action === 'minimize');
  });
  panel.addEventListener('dblclick', (event) => {
    if (!event.target.closest('[data-drag], .window-resize') || event.target.closest('button, input, a, label')) return;
    toggleWindowZoom(panel);
  });
  enableDrag(panel);
  enableResize(panel);
}

window.addEventListener('resize', () => {
  for (const panel of windows.values()) {
    zoomAnimations.get(panel)?.cancel();
    fitWindow(panel);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !fullScreenWindow || event.defaultPrevented || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  leaveFullScreen();
});

document.querySelectorAll('[data-app]').forEach((button) => {
  button.addEventListener('click', () => openWindow(button.dataset.app));
});

const clock = document.getElementById('clock');
const clockFormat = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
});
function updateClock() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = clockFormat.format(now);
}
updateClock();
setInterval(updateClock, 15000);
updateDesktop();
