const desktop = document.querySelector('.desktop');
const windows = new Map([...desktop.querySelectorAll('[data-window]')].map((panel) => [panel.dataset.window, panel]));
const dockButtons = [...document.querySelectorAll('.dock [data-app]')];
const runningApps = new Set(['files']);
let frontWindow;
let order = 10;

function updateDesktop() {
  document.getElementById('active-app').textContent = frontWindow?.dataset.name ?? '档案';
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
  runningApps.add(name === 'compose' ? 'mail' : name);
  panel.hidden = false;
  delete panel.dataset.minimized;
  bringToFront(panel);
  const caption = panel.querySelector('.window-caption');
  caption.tabIndex = -1;
  caption.focus({ preventScroll: true });
  return panel;
}

function hideWindow(panel, minimized) {
  panel.hidden = true;
  if (minimized) panel.dataset.minimized = 'true';
  else {
    delete panel.dataset.minimized;
    panel.classList.remove('maximized');
  }
  if (frontWindow === panel) {
    const open = [...windows.values()].filter((item) => !item.hidden);
    frontWindow = open.sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
  }
  updateDesktop();
  const app = panel.dataset.window === 'compose' ? 'mail' : panel.dataset.window;
  dockButtons.find((button) => button.dataset.app === app)?.focus({ preventScroll: true });
}

function limitPosition(panel, left, top) {
  if (window.matchMedia('(max-width: 720px)').matches) return;
  const maxX = Math.max(8, desktop.clientWidth - panel.offsetWidth - 8);
  const maxY = Math.max(6, desktop.clientHeight - 96 - panel.offsetHeight);
  panel.style.left = Math.max(8, Math.min(left, maxX)) + 'px';
  panel.style.top = Math.max(6, Math.min(top, maxY)) + 'px';
}

function enableDrag(panel) {
  const handle = panel.querySelector('[data-drag]');
  let origin;
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button') || panel.classList.contains('maximized')) return;
    if (window.matchMedia('(max-width: 720px)').matches) return;
    origin = { id: event.pointerId, x: event.clientX - panel.offsetLeft, y: event.clientY - panel.offsetTop };
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', (event) => {
    if (origin?.id !== event.pointerId) return;
    limitPosition(panel, event.clientX - origin.x, event.clientY - origin.y);
  });
  handle.addEventListener('lostpointercapture', () => { origin = undefined; });
}

for (const panel of windows.values()) {
  panel.addEventListener('pointerdown', () => bringToFront(panel));
  panel.addEventListener('focusin', () => bringToFront(panel));
  panel.querySelector('.window-controls').addEventListener('click', (event) => {
    const action = event.target.dataset.windowAction;
    if (action === 'maximize') panel.classList.toggle('maximized');
    if (action === 'close' || action === 'minimize') hideWindow(panel, action === 'minimize');
  });
  enableDrag(panel);
}

window.addEventListener('resize', () => {
  for (const panel of windows.values()) {
    if (panel.hidden || !panel.style.left || panel.classList.contains('maximized')) continue;
    limitPosition(panel, panel.offsetLeft, panel.offsetTop);
  }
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
