const iconTray = document.getElementById('desktop-files');
const desktopIcons = [...iconTray.querySelectorAll('[data-desktop-icon]')];
const appDock = document.querySelector('.dock');
const iconLayoutKey = 'yubao-office:icons';

function loadIconLayout() {
  try {
    return JSON.parse(localStorage.getItem(iconLayoutKey)) ?? { positions: {}, dock: [] };
  } catch {
    return { positions: {}, dock: [] };
  }
}

const iconLayout = loadIconLayout();

function saveIconLayout() {
  try { localStorage.setItem(iconLayoutKey, JSON.stringify(iconLayout)); } catch {}
}

function selectDesktopItem(active) {
  for (const item of desktopIcons) item.classList.toggle('file-selected', item === active);
}

function iconBounds(item) {
  return {
    x: Math.max(0, desktop.clientWidth - item.offsetWidth - 10),
    y: Math.max(0, desktop.clientHeight - item.offsetHeight - 64),
  };
}

function layoutDesktopIcons() {
  if (!desktop.clientWidth) return;
  for (const icon of desktopIcons) {
    const position = iconLayout.positions[icon.dataset.desktopIcon];
    if (!position) continue;
    const bounds = iconBounds(icon);
    icon.style.inset = Math.round(bounds.y * position.y) + 'px auto auto ' + Math.round(bounds.x * position.x) + 'px';
  }
}

function draggableIcon(item, move, commit) {
  let drag;
  let lastDrag = -Infinity;
  item.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: item.offsetLeft, top: item.offsetTop, moved: false };
  });
  window.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      item.setPointerCapture(event.pointerId);
      item.classList.add('dragging-icon');
    }
    move(event, drag, dx, dy);
  });
  const finish = (event) => {
    if (drag?.id !== event.pointerId) return;
    const previous = drag;
    drag = undefined;
    if (!previous.moved) return;
    lastDrag = performance.now();
    item.classList.remove('dragging-icon');
    commit(event, previous);
  };
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', finish);
  for (const type of ['click', 'dblclick']) {
    item.addEventListener(type, (event) => {
      if (event.detail === 0 || performance.now() - lastDrag > 280) return;
      event.stopImmediatePropagation();
      event.preventDefault();
    }, { capture: true });
  }
}

for (const item of desktopIcons) {
  draggableIcon(item, (_event, start, dx, dy) => {
    const bounds = iconBounds(item);
    selectDesktopItem(item);
    const left = Math.min(bounds.x, Math.max(0, start.left + dx));
    const top = Math.min(bounds.y, Math.max(0, start.top + dy));
    item.style.inset = top + 'px auto auto ' + left + 'px';
  }, () => {
    const bounds = iconBounds(item);
    iconLayout.positions[item.dataset.desktopIcon] = {
      x: bounds.x ? item.offsetLeft / bounds.x : 0,
      y: bounds.y ? item.offsetTop / bounds.y : 0,
    };
    saveIconLayout();
  });
  item.addEventListener('click', (event) => {
    selectDesktopItem(item);
    if (event.detail === 0 || window.matchMedia('(pointer: coarse)').matches) openWindow(item.dataset.desktopIcon);
  });
  item.addEventListener('dblclick', () => openWindow(item.dataset.desktopIcon));
}

for (const name of iconLayout.dock) {
  const item = dockButtons.find((button) => button.dataset.app === name);
  if (item) appDock.append(item);
}
for (const item of dockButtons) {
  draggableIcon(item, (_event, _start, dx) => {
    const limit = appDock.clientWidth - item.offsetWidth;
    const delta = Math.min(limit - item.offsetLeft, Math.max(-item.offsetLeft, dx));
    item.style.translate = delta + 'px 0';
  }, (event) => {
    item.style.translate = '';
    const siblings = [...appDock.children].filter((button) => button !== item);
    const destination = siblings.find((button) => {
      const rect = button.getBoundingClientRect();
      return event.clientX < rect.left + rect.width / 2;
    });
    if (event.type === 'pointerup') appDock.insertBefore(item, destination ?? null);
    iconLayout.dock = [...appDock.children].map((button) => button.dataset.app);
    saveIconLayout();
  });
}

window.addEventListener('resize', layoutDesktopIcons);
