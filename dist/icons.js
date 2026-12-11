const iconTray = document.getElementById('desktop-files');
const appDock = document.querySelector('.dock');
const appButtons = new Map(dockButtons.map((item) => [item.dataset.app, item]));
const iconLayoutKey = 'yubao-office:icons';
let pickedIcon;
let shortcutMenu;
let iconGesture;
let dropClick;
const dockMotion = new WeakMap();

const badgeMotion = new WeakMap();
const appAttention = new WeakMap();

function setNotificationBadge(badge, count, { dot = false, label = '' } = {}) {
  const previous = Number(badge.dataset.badgeCount ?? 0);
  const icon = badge.closest('.app-icon');
  const launcher = icon?.closest('button');
  if (launcher) {
    launcher.setAttribute('aria-label', count && label ? launcher.title + '，' + label : launcher.title);
  } else if (label) {
    badge.setAttribute('aria-label', label);
  }
  if (previous === count) return;

  const animate = !reducedMotion.matches && !document.documentElement.classList.contains('game-reduce-motion')
    && (icon ?? badge.parentElement).getClientRects().length > 0;
  const opacity = badge.hidden ? 0 : Number(getComputedStyle(badge).opacity);
  const currentTransform = badge.hidden ? 'scale(.68)' : getComputedStyle(badge).transform;
  badge.dataset.badgeCount = String(count);
  badge.setAttribute('aria-hidden', String(!count || Boolean(icon) || dot));
  badgeMotion.get(badge)?.cancel();
  if (count && !dot) badge.textContent = count > 99 ? '99+' : String(count);

  if (!animate) {
    badge.hidden = !count;
    return;
  }

  badge.hidden = false;
  const arrived = count > previous;
  if (arrived && icon && appAttention.get(icon)?.playState !== 'running') {
    const lift = icon.getBoundingClientRect().width < 38 ? 5 : 7;
    appAttention.set(icon, icon.animate([
      { transform: 'translateY(0) scale(1)' },
      { transform: 'translateY(-' + lift + 'px) scale(1.045)', offset: .35 },
      { transform: 'translateY(1px) scale(.988)', offset: .73 },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: 370, easing: 'cubic-bezier(.25,.7,.3,1)', composite: 'add' }));
  }

  const frames = !count
    ? [{ opacity, transform: currentTransform }, { opacity: 0, transform: 'scale(.74)' }]
    : arrived
      ? [{ opacity, transform: currentTransform }, { opacity: 1, transform: 'scale(1.13)', offset: .63 }, { opacity: 1, transform: 'scale(1)' }]
      : [{ opacity, transform: currentTransform }, { opacity: 1, transform: 'scale(1)' }];
  const animation = badge.animate(frames, {
    duration: arrived ? 270 : 160, delay: arrived && icon ? 40 : 0, fill: 'both',
    easing: 'cubic-bezier(.22,.68,.33,1)',
  });
  badgeMotion.set(badge, animation);
  animation.finished.then(() => {
    if (badgeMotion.get(badge) !== animation) return;
    badgeMotion.delete(badge);
    badge.hidden = !count;
    animation.cancel();
  }, () => {});
}

function loadIconLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(iconLayoutKey));
    return {
      positions: saved?.positions ?? {},
      appLocations: saved?.appLocations ?? {},
      dock: Array.isArray(saved?.dock) ? saved.dock : [],
      shortcuts: saved?.shortcuts ?? {},
      favorites: Array.isArray(saved?.favorites) ? saved.favorites : [],
    };
  } catch {
    return { positions: {}, appLocations: {}, dock: [], shortcuts: {}, favorites: [] };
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
  const desktopApps = [...iconTray.querySelectorAll('[data-desktop-icon]')];
  desktopApps.forEach((item, index) => {
    const position = iconLayout.positions[item.dataset.desktopIcon];
    const bounds = iconBounds(item);
    if (position) {
      positionIcon(item, Math.round(bounds.x * position.x), Math.round(bounds.y * position.y));
    } else {
      const x = bounds.x - 8 - Math.floor(index / Math.max(1, Math.floor(bounds.y / 70))) * (item.offsetWidth + 6);
      positionIcon(item, x, 15 + index % Math.max(1, Math.floor(bounds.y / 70)) * 70);
    }
  });
  for (const item of iconTray.querySelectorAll('[data-desktop-file-key]')) {
    const position = iconLayout.shortcuts[item.dataset.desktopFileKey];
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
    const label = document.createElement('span');
    label.className = 'desktop-shortcut-name';
    label.textContent = file.name;
    item.append(downloadedFileIcon(file.type), label);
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

function desktopAppIcon(name) {
  const source = appButtons.get(name);
  const icon = document.createElement('button');
  icon.type = 'button';
  icon.className = 'desktop-file desktop-app';
  icon.dataset.desktopIcon = name;
  icon.title = source.title;
  icon.setAttribute('aria-label', source.getAttribute('aria-label'));
  const artwork = source.querySelector('.app-icon').cloneNode(true);
  const unread = artwork.querySelector('[data-app-unread]');
  if (unread) {
    unread.removeAttribute('id');
    unread.hidden = !Number(unread.dataset.badgeCount);
  }
  icon.append(artwork, source.querySelector('.dock-label').cloneNode(true));
  iconTray.insertBefore(icon, document.getElementById('desktop-shortcuts'));
  return icon;
}

for (const name of iconLayout.dock) {
  const item = appButtons.get(name);
  if (item) appDock.append(item);
}
if (!iconLayout.dock.length) appDock.append(appButtons.get('files'));
for (const [name, item] of appButtons) {
  const onDesktop = iconLayout.appLocations[name] === 'desktop';
  item.hidden = onDesktop;
  if (onDesktop) desktopAppIcon(name);
}
layoutDesktopIcons();

function registerStoreLauncher(app, launch, newlyInstalled = false) {
  if (appButtons.has(app.id)) return;
  const item = document.createElement('button');
  item.type = 'button';
  item.dataset.app = app.id;
  item.title = app.name;
  item.setAttribute('aria-label', app.name);
  const glyph = document.createElement('span');
  glyph.className = 'app-icon ' + app.iconClass;
  glyph.setAttribute('aria-hidden', 'true');
  fillStoreIcon(glyph, app);
  const label = document.createElement('span');
  label.className = 'dock-label';
  label.textContent = app.name;
  item.append(glyph, label);
  if (app.id === 'bmail' || app.id === 'mindflow') {
    const badge = document.createElement('span');
    badge.className = 'dock-badge';
    badge.dataset.appUnread = app.id;
    if (app.id === 'mindflow') {
      badge.classList.add('mindflow-dot');
      badge.setAttribute('aria-label', '思维导图有新进度');
    }
    badge.hidden = true;
    glyph.append(badge);
  }
  item.addEventListener('click', launch);
  appButtons.set(app.id, item);
  dockButtons.push(item);
  const destination = newlyInstalled ? appButtons.get('files') : [...appDock.children].find((sibling) => {
    const targetRank = iconLayout.dock.indexOf(app.id);
    const siblingRank = iconLayout.dock.indexOf(sibling.dataset.app);
    return targetRank >= 0 && siblingRank > targetRank;
  });
  appDock.insertBefore(item, destination ?? appButtons.get('files'));
  if (newlyInstalled) {
    delete iconLayout.appLocations[app.id];
    item.classList.add('store-dock-bounce');
    item.addEventListener('animationend', () => item.classList.remove('store-dock-bounce'), { once: true });
    iconLayout.dock = [...appDock.children].filter((button) => !button.hidden).map((button) => button.dataset.app);
    saveIconLayout();
  } else if (iconLayout.appLocations[app.id] === 'desktop') {
    item.hidden = true;
    desktopAppIcon(app.id);
    layoutDesktopIcons();
  }
  updateDesktop();
}

function containsPoint(rect, event) {
  return event.clientX >= rect.left && event.clientX < rect.right &&
    event.clientY >= rect.top && event.clientY < rect.bottom;
}

function isDesktopDrop(event) {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  return desktop.contains(target) && !target.closest('[data-window]');
}

function dockDropBefore(item, clientX) {
  const dockLeft = appDock.getBoundingClientRect().left;
  return [...appDock.children].find((button) => button !== item && !button.hidden &&
    clientX < dockLeft + button.offsetLeft + button.offsetWidth / 2);
}

function previewDockDrop(gesture, event) {
  const inside = containsPoint(appDock.getBoundingClientRect(), event);
  appDock.classList.toggle('app-drop-target', inside);
  if (reducedMotion.matches || gesture.item.parentElement !== appDock) return;
  const buttons = [...appDock.children].filter((button) => !button.hidden);
  const before = inside ? dockDropBefore(gesture.item, event.clientX) : undefined;
  const order = inside ? buttons.filter((button) => button !== gesture.item) : buttons;
  if (inside) order.splice(before ? order.indexOf(before) : order.length, 0, gesture.item);
  order.forEach((button, index) => {
    if (button === gesture.item) return;
    button.style.setProperty('--dock-shift', buttons[index].offsetLeft - button.offsetLeft + 'px');
  });
}

function animateDockDrop(previous, destination, ghostRect) {
  if (reducedMotion.matches) return;
  for (const [button, previousRect] of previous) {
    if (button.hidden || button === destination) continue;
    dockMotion.get(button)?.cancel();
    const rect = button.getBoundingClientRect();
    const dx = previousRect.left - rect.left;
    if (Math.abs(dx) < 1) continue;
    dockMotion.set(button, button.animate(
      [{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }],
      { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' },
    ));
  }

  const icon = destination.querySelector('.app-icon');
  if (!icon || !ghostRect.width) return;
  dockMotion.get(icon)?.cancel();
  const rect = icon.getBoundingClientRect();
  if (!rect.width) return;
  const scale = ghostRect.width / rect.width;
  const dx = ghostRect.left + ghostRect.width / 2 - rect.left - rect.width / 2;
  const dy = ghostRect.top + ghostRect.height / 2 - rect.top - rect.height / 2;
  dockMotion.set(icon, icon.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
    { transform: 'none' },
  ], { duration: 280, easing: 'cubic-bezier(.2,.82,.27,1)' }));
}

function placeAppInDock(name, event) {
  const item = appButtons.get(name);
  const destination = dockDropBefore(item, event.clientX);
  item.hidden = false;
  appDock.insertBefore(item, destination ?? null);
  iconLayout.appLocations[name] = 'dock';
  iconLayout.dock = [...appDock.children].filter((button) => !button.hidden).map((button) => button.dataset.app);
  updateDesktop();
  return item;
}

function placeAppOnDesktop(name, event) {
  appButtons.get(name).hidden = true;
  iconLayout.appLocations[name] = 'desktop';
  const item = desktopAppIcon(name);
  const frame = desktop.getBoundingClientRect();
  iconLayout.positions[name] = positionIcon(item, event.clientX - frame.left - item.offsetWidth / 2,
    event.clientY - frame.top - item.offsetHeight / 2);
  selectDesktopItem(item);
  return item;
}

function gestureDestination(target) {
  const desktopItem = target.closest('#desktop-files .desktop-file');
  if (desktopItem?.dataset.desktopIcon) return { item: desktopItem, kind: 'app', name: desktopItem.dataset.desktopIcon };
  if (desktopItem) return { item: desktopItem, kind: 'desktop' };
  const dockItem = target.closest('.dock [data-app]');
  if (dockItem) return { item: dockItem, kind: 'app', name: dockItem.dataset.app };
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

function showAppGhost(gesture) {
  const icon = gesture.item.querySelector('.app-icon');
  const ghost = icon.cloneNode(true);
  ghost.style.width = icon.offsetWidth + 'px';
  ghost.style.height = icon.offsetHeight + 'px';
  ghost.classList.add('app-drag-ghost');
  document.body.append(ghost);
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
    if (gesture.item.dataset.desktopIcon || gesture.kind === 'desktop') takeDesktopFocus(gesture.item);
    if (gesture.kind === 'download') showCopyGhost(gesture);
    if (gesture.kind === 'app') showAppGhost(gesture);
  }
  const { item, kind } = gesture;
  if (kind === 'desktop') {
    gesture.position = positionIcon(item, gesture.left + dx, gesture.top + dy);
  } else if (kind === 'app') {
    gesture.ghost.style.left = event.clientX + 'px';
    gesture.ghost.style.top = event.clientY + 'px';
    previewDockDrop(gesture, event);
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
    iconLayout.shortcuts[item.dataset.desktopFileKey] = gesture.position;
  } else if (kind === 'app') {
    const ghostRect = gesture.ghost.getBoundingClientRect();
    const buttons = [...appDock.children].filter((button) => !button.hidden && button !== item);
    const previous = new Map(buttons.map((button) => [button, button.getBoundingClientRect()]));
    gesture.ghost.remove();
    appDock.classList.add('dock-settling');
    appDock.classList.remove('app-drop-target');
    for (const button of buttons) button.style.removeProperty('--dock-shift');
    const onDesktop = Boolean(item.dataset.desktopIcon);
    const canceled = event.type !== 'pointerup';
    if (!canceled && containsPoint(appDock.getBoundingClientRect(), event)) {
      const launcher = placeAppInDock(gesture.name, event);
      if (onDesktop) {
        item.remove();
        selectDesktopItem(undefined);
      }
      dropClick.destination = launcher;
    } else if (!canceled && isDesktopDrop(event)) {
      if (onDesktop) {
        iconLayout.positions[gesture.name] = positionIcon(item, gesture.left + event.clientX - gesture.x,
          gesture.top + event.clientY - gesture.y);
        selectDesktopItem(item);
      } else {
        dropClick.destination = placeAppOnDesktop(gesture.name, event);
      }
    }
    animateDockDrop(previous, dropClick.destination ?? item, ghostRect);
    appDock.classList.remove('dock-settling');
    if (canceled) return;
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
window.addEventListener('lostpointercapture', (event) => {
  if (iconGesture?.kind === 'app') finishIcon(event);
});
for (const type of ['click', 'dblclick']) {
  document.addEventListener(type, (event) => {
    if (!dropClick || event.detail === 0 || performance.now() - dropClick.time > 260 || !(dropClick.item.contains(event.target) || dropClick.destination?.contains(event.target))) return;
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
