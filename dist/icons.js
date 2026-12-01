const iconTray = document.getElementById('desktop-files');
const appDock = document.querySelector('.dock');
const filesDockItem = dockButtons.find((item) => item.dataset.app === 'files');
const iconLayoutKey = 'yubao-office:icons';
let pickedIcon;
let shortcutMenu;
let iconGesture;
let dropClick;

function loadIconLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(iconLayoutKey));
    return {
      positions: saved?.positions ?? {},
      dock: Array.isArray(saved?.dock) ? saved.dock : [],
      shortcuts: saved?.shortcuts ?? {},
      favorites: Array.isArray(saved?.favorites) ? saved.favorites : [],
    };
  } catch {
    return { positions: {}, dock: [], shortcuts: {}, favorites: [] };
  }
}

const iconLayout = loadIconLayout();

function saveIconLayout() {
  try { localStorage.setItem(iconLayoutKey, JSON.stringify(iconLayout)); } catch {}
}

function iconIdentity(item) {
  return item ? (item.dataset.desktopFileKey ? 'file:' + item.dataset.desktopFileKey : 'app:' + item.dataset.desktopIcon) : undefined;
}

function selectDesktopItem(active) {
  pickedIcon = iconIdentity(active);
  for (const item of iconTray.querySelectorAll('.desktop-file')) {
    item.classList.toggle('file-selected', iconIdentity(item) === pickedIcon);
  }
}

function iconBounds(item) {
  return {
    x: Math.max(0, desktop.clientWidth - item.offsetWidth - 7),
    y: Math.max(0, desktop.clientHeight - item.offsetHeight - 64),
  };
}

function positionIcon(item, left, top) {
  const bounds = iconBounds(item);
  const x = between(left, 0, bounds.x);
  const y = between(top, 0, bounds.y);
  item.style.inset = `${y}px auto auto ${x}px`;
  return { x: bounds.x ? x / bounds.x : 0, y: bounds.y ? y / bounds.y : 0 };
}

function layoutDesktopIcons() {
  if (!desktop.clientWidth) return;
  for (const item of iconTray.querySelectorAll('.desktop-file')) {
    const position = item.dataset.desktopFileKey
      ? iconLayout.shortcuts[item.dataset.desktopFileKey]
      : iconLayout.positions[item.dataset.desktopIcon];
    if (!position) continue;
    const bounds = iconBounds(item);
    positionIcon(item, Math.round(bounds.x * position.x), Math.round(bounds.y * position.y));
  }
}

function renderDesktopShortcuts() {
  const container = document.getElementById('desktop-shortcuts');
  if (!container) return;
  const icons = [];
  for (const key of Object.keys(iconLayout.shortcuts)) {
    const file = describeDownloadedFile(key);
    if (!file) continue;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'desktop-file desktop-shortcut';
    item.dataset.desktopFileKey = key;
    item.title = file.name;
    item.setAttribute('aria-label', file.name);
    item.classList.toggle('file-selected', iconIdentity(item) === pickedIcon);
    const glyph = document.createElement('span');
    glyph.className = 'desktop-doc shortcut-' + file.type;
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = { doc: '文', form: '表', txt: '字' }[file.type];
    const label = document.createElement('span');
    label.className = 'desktop-shortcut-name';
    label.textContent = file.name;
    item.append(glyph, label);
    icons.push(item);
  }
  container.replaceChildren(...icons);
  layoutDesktopIcons();
}

function openDesktopItem(item) {
  if (item.dataset.desktopFileKey) openDownloadedFile(item.dataset.desktopFileKey);
  else openWindow(item.dataset.desktopIcon);
}

function takeDesktopFocus(item) {
  frontWindow = undefined;
  updateDesktop();
  selectDesktopItem(item);
}

function hideShortcutMenu() {
  if (!shortcutMenu) return;
  shortcutMenu.remove();
  shortcutMenu = undefined;
}

function removeDesktopShortcut(item) {
  delete iconLayout.shortcuts[item.dataset.desktopFileKey];
  saveIconLayout();
  selectDesktopItem(undefined);
  hideShortcutMenu();
  renderDesktopShortcuts();
}

function showShortcutMenu(item, x, y) {
  hideShortcutMenu();
  takeDesktopFocus(item);
  const menu = document.createElement('div');
  menu.className = 'desktop-copy-menu';
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', '桌面文件操作');
  const open = document.createElement('button');
  open.type = 'button';
  open.textContent = '打开';
  open.addEventListener('click', () => {
    hideShortcutMenu();
    openDesktopItem(item);
  });
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '从桌面移除';
  remove.addEventListener('click', () => removeDesktopShortcut(item));
  menu.append(open, remove);
  placeFileMenu(menu, x, y);
}

function placeFileMenu(menu, x, y) {
  document.body.append(menu);
  shortcutMenu = menu;
  menu.style.left = between(x, 3, window.innerWidth - menu.offsetWidth - 3) + 'px';
  menu.style.top = between(y, 3, window.innerHeight - menu.offsetHeight - 3) + 'px';
  menu.querySelector('button').focus({ preventScroll: true });
}

iconTray.addEventListener('click', (event) => {
  const item = event.target.closest('.desktop-file');
  if (!item) return;
  takeDesktopFocus(item);
  if (event.detail === 0 || window.matchMedia('(pointer: coarse)').matches) openDesktopItem(item);
});
iconTray.addEventListener('dblclick', (event) => {
  const item = event.target.closest('.desktop-file');
  if (item) openDesktopItem(item);
});
iconTray.addEventListener('contextmenu', (event) => {
  const item = event.target.closest('[data-desktop-file-key]');
  if (!item) return;
  event.preventDefault();
  const bounds = item.getBoundingClientRect();
  showShortcutMenu(item, event.clientX || bounds.right, event.clientY || bounds.top);
});
document.getElementById('file-list').addEventListener('contextmenu', (event) => {
  const item = event.target.closest('[data-file-key]');
  if (!item) return;
  event.preventDefault();
  hideShortcutMenu();
  const key = item.dataset.fileKey;
  const favorite = iconLayout.favorites.includes(key);
  const menu = make('div', 'desktop-copy-menu');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', '下载文件操作');
  menu.append(button('', favorite ? '取消收藏' : '收藏', () => {
    iconLayout.favorites = favorite ? iconLayout.favorites.filter((fileKey) => fileKey !== key) : [...iconLayout.favorites, key];
    saveIconLayout();
    hideShortcutMenu();
    renderFiles();
    const rows = document.getElementById('file-list').querySelectorAll('[data-file-key]');
    ([...rows].find((row) => row.dataset.fileKey === key) ?? document.getElementById('download-favorites')).focus();
  }));
  const bounds = item.getBoundingClientRect();
  placeFileMenu(menu, event.clientX || bounds.left, event.clientY || bounds.top);
});

window.addEventListener('resize', () => {
  layoutDesktopIcons();
  hideShortcutMenu();
});

for (const name of iconLayout.dock) {
  const item = dockButtons.find((button) => button.dataset.app === name);
  if (item && item !== filesDockItem) appDock.append(item);
}
if (filesDockItem) appDock.append(filesDockItem);

function gestureDestination(target) {
  const desktopItem = target.closest('#desktop-files .desktop-file');
  if (desktopItem) return { item: desktopItem, kind: 'desktop' };
  const dockItem = target.closest('.dock [data-app]');
  if (dockItem && dockItem !== filesDockItem) return { item: dockItem, kind: 'dock' };
  const row = target.closest('#file-list [data-file-key]');
  if (row) return { item: row, kind: 'download' };
  return undefined;
}

function showCopyGhost(gesture) {
  const file = describeDownloadedFile(gesture.item.dataset.fileKey);
  if (!file) return;
  if (fullScreenWindow) leaveFullScreen();
  const ghost = document.createElement('span');
  ghost.className = 'file-copy-ghost';
  ghost.textContent = file.name;
  ghost.setAttribute('aria-hidden', 'true');
  document.body.append(ghost);
  desktop.classList.add('dragging-file');
  gesture.ghost = ghost;
}

function moveIcon(event) {
  const gesture = iconGesture;
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.moved && Math.hypot(dx, dy) < (gesture.kind === 'download' ? 10 : 6)) return;
  if (!gesture.moved) {
    gesture.moved = true;
    gesture.item.setPointerCapture(event.pointerId);
    gesture.item.classList.add('dragging-icon');
    if (gesture.kind === 'desktop') takeDesktopFocus(gesture.item);
    if (gesture.kind === 'download') showCopyGhost(gesture);
  }
  const { item, kind } = gesture;
  if (kind === 'desktop') {
    gesture.position = positionIcon(item, gesture.left + dx, gesture.top + dy);
  } else if (kind === 'dock') {
    const limit = (filesDockItem?.offsetLeft ?? appDock.clientWidth) - item.offsetWidth;
    item.style.translate = between(dx, -item.offsetLeft, limit - item.offsetLeft) + 'px 0';
  } else if (gesture.ghost) {
    gesture.ghost.style.left = Math.min(event.clientX, window.innerWidth - gesture.ghost.offsetWidth - 12) + 'px';
    gesture.ghost.style.top = event.clientY + 'px';
  }
}

function copyToDesktop(event, item) {
  const frame = desktop.getBoundingClientRect();
  const dock = appDock.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  if (x < frame.left || x >= frame.right || y < frame.top || y >= frame.bottom) return;
  if (x >= dock.left && x <= dock.right && y >= dock.top && y <= dock.bottom) return;
  const key = item.dataset.fileKey;
  iconLayout.shortcuts[key] = { x: 0, y: 0 };
  renderDesktopShortcuts();
  const copy = [...iconTray.querySelectorAll('[data-desktop-file-key]')].find((entry) => entry.dataset.desktopFileKey === key);
  if (!copy) return;
  iconLayout.shortcuts[key] = positionIcon(copy, x - frame.left - copy.offsetWidth / 2, y - frame.top - copy.offsetHeight / 2);
  selectDesktopItem(copy);
}

function finishIcon(event) {
  const gesture = iconGesture;
  if (gesture?.id !== event.pointerId) return;
  iconGesture = undefined;
  if (!gesture.moved) return;
  const { item, kind } = gesture;
  dropClick = { item, time: performance.now() };
  item.classList.remove('dragging-icon');
  if (kind === 'desktop') {
    if (event.type === 'pointercancel') {
      item.style.inset = gesture.initialInset;
      return;
    }
    if (item.dataset.desktopFileKey) iconLayout.shortcuts[item.dataset.desktopFileKey] = gesture.position;
    else iconLayout.positions[item.dataset.desktopIcon] = gesture.position;
  } else if (kind === 'dock') {
    item.style.translate = '';
    if (event.type === 'pointercancel') return;
    const siblings = dockButtons.filter((button) => button !== item && button !== filesDockItem);
    const destination = [...appDock.children].filter((button) => siblings.includes(button)).find((button) => {
      const rect = button.getBoundingClientRect();
      return event.clientX < rect.left + rect.width / 2;
    });
    appDock.insertBefore(item, destination ?? filesDockItem ?? null);
    iconLayout.dock = [...appDock.children].map((button) => button.dataset.app);
  } else {
    gesture.ghost?.remove();
    desktop.classList.remove('dragging-file');
    if (event.type === 'pointercancel' || !gesture.ghost) return;
    copyToDesktop(event, item);
  }
  saveIconLayout();
}

document.addEventListener('pointerdown', (event) => {
  if (shortcutMenu && !shortcutMenu.contains(event.target)) hideShortcutMenu();
  if (event.button !== 0 || event.defaultPrevented || iconGesture) return;
  const target = gestureDestination(event.target);
  if (!target) return;
  const { item } = target;
  iconGesture = {
    ...target, id: event.pointerId, x: event.clientX, y: event.clientY,
    left: item.offsetLeft, top: item.offsetTop, initialInset: item.style.inset, moved: false,
  };
});
window.addEventListener('pointermove', moveIcon);
window.addEventListener('pointerup', finishIcon);
window.addEventListener('pointercancel', finishIcon);
for (const type of ['click', 'dblclick']) {
  document.addEventListener(type, (event) => {
    if (!dropClick || event.detail === 0 || performance.now() - dropClick.time > 260 || !dropClick.item.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true });
}
document.addEventListener('keydown', (event) => {
  if (shortcutMenu && event.key === 'Escape') {
    hideShortcutMenu();
    return;
  }
  if (event.key !== 'Delete' && event.key !== 'Backspace') return;
  if (desktopShell.hidden || frontWindow || event.target.matches('input, textarea, select, [contenteditable]')) return;
  const item = iconTray.querySelector('.file-selected[data-desktop-file-key]');
  if (!item) return;
  event.preventDefault();
  removeDesktopShortcut(item);
});
