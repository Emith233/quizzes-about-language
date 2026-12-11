const shell = byId('desktop-shell');
const lockScreen = byId('lock-screen');
const loginScreen = byId('computer-login');
const resumeDesktopKey = 'yubao:resume-restored-desktop';
let desktopTransition;
const lockNote = byId('lock-note');
const mailLogin = byId('mail-login-form');
const chatLogin = byId('chat-login-form');
const chatAccount = byId('chat-account');
const chatPassword = byId('chat-password');
const chatLoginError = byId('chat-login-error');

const sessionKeys = { computer: 'yubao:computer', mail: 'yubao:mail', chat: 'yubao:chat' };
const persistentSessionKeys = new Set([
  ...Object.values(sessionKeys), 'yubao:bmail', 'yubao:elephant-notes', 'yubao:treehole', ermianVisitKey,
]);

function readSession(key) {
  if (persistentSessionKeys.has(key)) {
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) return saved === 'yes';
      if (sessionStorage.getItem(key) === 'yes') localStorage.setItem(key, 'yes');
    } catch {}
  }
  try { return sessionStorage.getItem(key) === 'yes'; } catch { return false; }
}

function writeSession(key, allowed) {
  if (persistentSessionKeys.has(key)) {
    try { localStorage.setItem(key, allowed ? 'yes' : 'no'); } catch {}
  }
  try {
    if (allowed) sessionStorage.setItem(key, 'yes');
    else sessionStorage.removeItem(key);
  } catch {}
}

function hasGameProgress() {
  return Boolean(desk.started || desk.ending || readSession(sessionKeys.computer) || desk.mailSignedIn || desk.firstWorkMailAt
    || desk.downloaded.length || desk.rulesDownloaded.length || desk.outbox.length || Object.keys(desk.drafts).length
    || desk.volunteerForm !== undefined || desk.storyInbox.length || desk.records.some((record) => record.marks.length || record.sealed)
    || APP_STORE_CATALOG.some(({ id }) => AppStore.isInstalled(id)) || StickyNotes.isRestored());
}

function refreshLockMenu({ focus = false } = {}) {
  byId('continue-game').disabled = !hasGameProgress();
  if (focus && window.matchMedia('(min-width: 761px) and (pointer: fine)').matches) {
    byId('computer-code').focus({ preventScroll: true });
  }
}

function enterDesktop() {
  NotificationSound.play('unlock');
  const animate = !reducedMotion.matches && !document.documentElement.classList.contains('game-reduce-motion');
  if (!animate) {
    showComputer(true, true);
    return;
  }
  lockScreen.classList.add('title-leaving');
  lockScreen.inert = true;
  showComputer(true, true, { keepTitle: true });
  // Keep the desktop at full opacity so its glass samples the shared wallpaper throughout.
  const fade = lockScreen.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 820, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards',
  });
  desktopTransition = fade;
  fade.finished.then(() => {
    if (desktopTransition !== fade) return;
    desktopTransition = undefined;
    lockScreen.hidden = true;
    fade.cancel();
    lockScreen.inert = false;
    lockScreen.classList.remove('title-leaving');
    window.dispatchEvent(new Event('game:desktop-access'));
  }).catch(() => {});
}

function showComputer(allowed, focus = false, { keepTitle = false, keepDesktop = false } = {}) {
  if (!allowed && desktopTransition) {
    desktopTransition.cancel();
    desktopTransition = undefined;
    lockScreen.inert = false;
    lockScreen.classList.remove('title-leaving');
  }
  shell.hidden = !allowed && !keepDesktop;
  shell.inert = !allowed;
  lockScreen.hidden = allowed && !keepTitle;
  window.dispatchEvent(new Event('game:desktop-access'));
  if (allowed) {
    layoutDesktopIcons();
    StickyNotes.fitAll();
  }
  loginScreen.reset();
  lockNote.open = false;
  byId('computer-error').textContent = '';
  updateClock();
  if (!allowed) {
    refreshLockMenu({ focus });
  }
  if (!focus) return;
  if (allowed) {
    if (frontWindow && !frontWindow.hidden) frontWindow.querySelector('.window-caption')?.focus({ preventScroll: true });
    else focusAppLauncher('app-store');
  }
}

function closeMenus() {
  for (const menu of document.querySelectorAll('.system-menu[open]')) menu.open = false;
}

function checkPassword(event, input, target, source, onSuccess) {
  event.preventDefault();
  const field = byId(input);
  if (field.value.normalize('NFKC').trim() === source.password) {
    onSuccess();
  } else {
    byId(target).textContent = source.error;
    field.focus();
    field.select();
  }
}

function authenticateMail(allowed) {
  if (allowed) NotificationSound.prepare();
  writeSession(sessionKeys.mail, allowed);
  setMailAccess(allowed);
  if (allowed) byId('mail-sidebar').querySelector('[aria-current]')?.focus({ preventScroll: true });
}

function setChatAccess(allowed, fresh = false) {
  byId('chat-login').hidden = allowed;
  byId('chat-view').hidden = !allowed;
  chatLogin.reset();
  chatLoginError.textContent = '';
  window.dispatchEvent(new CustomEvent('game:chat-access', { detail: { fresh } }));
}

function authenticateChat(allowed) {
  writeSession(sessionKeys.chat, allowed);
  setChatAccess(allowed, allowed);
  const focus = allowed ? byId('chat-view').querySelector('.chat-nav-item[aria-pressed="true"]') : chatAccount;
  focus?.focus({ preventScroll: true });
}

chatLogin.addEventListener('submit', (event) => {
  event.preventDefault();
  const accountMatches = chatAccount.value.normalize('NFKC').trim() === GAME_CHAT_LOGIN.account;
  if (!accountMatches || chatPassword.value !== GAME_CHAT_LOGIN.password) {
    chatLoginError.textContent = '微聊账号或密码不对，再试一次。';
    const field = accountMatches ? chatPassword : chatAccount;
    field.focus();
    field.select();
    return;
  }
  authenticateChat(true);
});
chatLogin.addEventListener('input', () => { chatLoginError.textContent = ''; });

byId('lock-name').textContent = MAIL_CONTENT.profile.name;
byId('lock-note-title').textContent = MAIL_CONTENT.computer.noteTitle;
byId('mail-account').textContent = MAIL_CONTENT.profile.address;
byId('lock-note-lines').append(...MAIL_CONTENT.computer.noteLines.map((line) => make('p', '', line)));

loginScreen.addEventListener('submit', (event) => checkPassword(
  event, 'computer-code', 'computer-error', MAIL_CONTENT.computer, () => {
    writeSession(sessionKeys.computer, true);
    if (!desk.started) {
      desk.started = true;
      saveDesk();
    }
    enterDesktop();
    scheduleEnding();
  },
));
byId('computer-code').addEventListener('input', () => { byId('computer-error').textContent = ''; });

mailLogin.addEventListener('submit', (event) => {
  event.preventDefault();
  const address = byId('game-mailbox');
  const password = byId('mail-code');
  const accountMatches = address.value.normalize('NFKC').trim().toLowerCase() === MAIL_CONTENT.profile.address;
  const passwordMatches = password.value.normalize('NFKC').trim() === MAIL_CONTENT.mailbox.password;
  if (accountMatches && passwordMatches) {
    authenticateMail(true);
    return;
  }
  byId('mail-login-error').textContent = MAIL_CONTENT.mailbox.error;
  const field = accountMatches ? password : address;
  field.focus();
  field.select();
});
for (const field of [byId('game-mailbox'), byId('mail-code')]) {
  field.addEventListener('input', () => { byId('mail-login-error').textContent = ''; });
}
byId('mail-logout').addEventListener('click', () => authenticateMail(false));

byId('lock-computer').addEventListener('click', () => {
  closeMenus();
  writeSession(sessionKeys.computer, false);
  if (reducedMotion.matches || document.documentElement.classList.contains('game-reduce-motion')) {
    showComputer(false, true);
    return;
  }
  showComputer(false, false, { keepDesktop: true });
  lockScreen.inert = true;
  const reveal = lockScreen.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 900, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both',
  });
  desktopTransition = reveal;
  reveal.finished.then(() => {
    if (desktopTransition !== reveal) return;
    desktopTransition = undefined;
    shell.hidden = true;
    lockScreen.inert = false;
    reveal.cancel();
    refreshLockMenu({ focus: true });
  }).catch(() => {});
});

const returnToGreeting = byId('return-to-greeting');
returnToGreeting.addEventListener('click', () => {
  if (!canReturnToGreeting()) return;
  closeMenus();
  showEndingCheckpoint();
});

function renderSystemMenu(menu) {
  if (menu === returnToGreeting.closest('details')) {
    returnToGreeting.hidden = !canReturnToGreeting();
  }
  if (menu.contains(byId('file-menu'))) {
    const contents = [
      ['打开下载文件夹', () => openWindow('files')],
    ];
    if (windowApp(frontWindow) === 'notes') {
      contents.push(['新建便签', () => StickyNotes.createNote()]);
      contents.push(['便签总览', () => StickyNotes.openOverview()]);
      const action = StickyNotes.activeNoteAction();
      if (action) contents.push(action);
    }
    if (frontWindow?.dataset.name === '邮件' && mailboxOpen) {
      contents.push(['收取邮件', () => byId('mail-refresh').click()]);
      contents.push(['退出登录', () => authenticateMail(false)]);
    }
    if (frontWindow?.dataset.window === 'chat' && !byId('chat-view').hidden) {
      contents.push(['退出登录', () => authenticateChat(false)]);
    }
    byId('file-menu').replaceChildren(...contents.map(([label, action]) => button('', label, () => { closeMenus(); action(); })));
  }
  if (menu.contains(byId('window-menu'))) {
    const items = [...windows.values()].filter((panel) => !panel.hidden || panel.dataset.minimized === 'true').map((panel) => {
      const title = panel.dataset.windowTitle || panel.querySelector('.window-caption')?.textContent.trim() || panel.dataset.name;
      const item = button('', title, () => {
        closeMenus();
        if (panel.dataset.window.startsWith('sticky:')) StickyNotes.reopen(panel.dataset.window.slice('sticky:'.length));
        else openWindow(panel.dataset.window);
      });
      if (frontWindow === panel) item.setAttribute('aria-current', 'true');
      if (panel.dataset.minimized === 'true') item.append(make('span', 'window-menu-state', '已最小化'));
      return item;
    });
    byId('window-menu').replaceChildren(...(items.length ? items : [make('p', '', '没有打开的窗口')]));
  }
}

document.querySelectorAll('.system-menu').forEach((menu) => {
  menu.addEventListener('click', (event) => {
    if (event.target.closest('summary')) {
      document.querySelectorAll('.system-menu[open]').forEach((other) => {
        if (other !== menu) other.open = false;
      });
      renderSystemMenu(menu);
    }
    if (event.target.closest('[data-app]')) closeMenus();
  });
});
document.addEventListener('pointerdown', (event) => {
  if (!event.target.closest('.system-menu')) closeMenus();
  if (event.target === desktop) {
    selectDesktopItem(undefined);
    frontWindow = undefined;
    updateDesktop();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  closeMenus();
  if (!lockScreen.hidden && lockNote.open && !document.querySelector('dialog[open]')) {
    lockNote.open = false;
    lockNote.querySelector('summary').focus();
  }
});

byId('continue-game').addEventListener('click', () => {
  if (readSession(sessionKeys.computer)) {
    enterDesktop();
    scheduleEnding();
  } else {
    byId('computer-code').focus();
  }
});
const resumingBackup = readSession(resumeDesktopKey) && readSession(sessionKeys.computer);
writeSession(resumeDesktopKey, false);
if (resumingBackup) {
  document.body.classList.add('resuming-backup');
  showComputer(true);
  document.addEventListener('game-ready', () => scheduleEnding(), { once: true });
} else {
  showComputer(false);
}
setMailAccess(readSession(sessionKeys.mail));
setChatAccess(readSession(sessionKeys.chat));
