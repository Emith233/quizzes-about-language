const shell = byId('desktop-shell');
const lockScreen = byId('lock-screen');
const loginScreen = byId('computer-login');
const lockHint = byId('lock-hint');
const lockNote = byId('lock-note');
const mailLogin = byId('mail-login-form');

function readSession(key) {
  try { return sessionStorage.getItem(key) === 'yes'; } catch { return false; }
}

function writeSession(key, allowed) {
  try {
    if (allowed) sessionStorage.setItem(key, 'yes');
    else sessionStorage.removeItem(key);
  } catch {
    // Browsers can deny session storage for private contexts.
  }
}

const sessionKeys = { computer: 'yubao:computer', mail: 'yubao:mail' };
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
const timeFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });

function setLockClock() {
  const now = new Date();
  byId('lock-date').textContent = dateFormat.format(now);
  byId('lock-time').textContent = timeFormat.format(now);
  byId('lock-time').dateTime = now.toISOString();
}

function showComputer(allowed, focus = false) {
  shell.hidden = !allowed;
  lockScreen.hidden = allowed;
  if (allowed) layoutDesktopIcons();
  loginScreen.reset();
  lockNote.open = false;
  byId('computer-error').textContent = '';
  if (!allowed) setLockClock();
  if (!focus) return;
  if (allowed) byId('desktop-note').focus({ preventScroll: true });
  else if (window.matchMedia('(min-width: 761px) and (pointer: fine)').matches) {
    byId('computer-code').focus({ preventScroll: true });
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
  writeSession(sessionKeys.mail, allowed);
  setMailAccess(allowed);
  if (allowed) byId('mail-sidebar').querySelector('[aria-current]')?.focus({ preventScroll: true });
}

byId('lock-name').textContent = MAIL_CONTENT.profile.name;
byId('lock-note-title').textContent = MAIL_CONTENT.computer.noteTitle;
byId('mail-note-title').textContent = MAIL_CONTENT.mailbox.noteTitle;
byId('mail-account').textContent = MAIL_CONTENT.profile.address;
byId('lock-note-lines').append(...MAIL_CONTENT.computer.noteLines.map((line) => make('p', '', line)));
byId('mail-note-lines').append(...MAIL_CONTENT.mailbox.noteLines.map((line) => make('p', '', line)));

loginScreen.addEventListener('submit', (event) => checkPassword(
  event, 'computer-code', 'computer-error', MAIL_CONTENT.computer, () => {
    writeSession(sessionKeys.computer, true);
    showComputer(true, true);
  },
));
lockHint.addEventListener('click', () => { lockNote.open = !lockNote.open; });
lockNote.addEventListener('toggle', () => lockHint.setAttribute('aria-expanded', String(lockNote.open)));
byId('computer-code').addEventListener('input', () => { byId('computer-error').textContent = ''; });

for (const id of ['computer-code', 'mail-code']) {
  const input = byId(id);
  const mask = input.nextElementSibling;
  input.addEventListener('input', () => {
    mask.textContent = '•'.repeat(Array.from(input.value).length);
  });
  input.addEventListener('scroll', () => { mask.scrollLeft = input.scrollLeft; });
  input.form.addEventListener('reset', () => { mask.textContent = ''; });
}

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
  authenticateMail(false);
  showComputer(false, true);
});

function renderSystemMenu(menu) {
  if (menu.contains(byId('file-menu'))) {
    const contents = [
      ['打开下载文件夹', () => openWindow('files')],
    ];
    if (frontWindow?.dataset.name === '邮件' && mailboxOpen) {
      contents.push(['收取邮件', () => byId('mail-refresh').click()]);
      contents.push(['退出登录', () => authenticateMail(false)]);
    }
    byId('file-menu').replaceChildren(...contents.map(([label, action]) => button('', label, () => { closeMenus(); action(); })));
  }
  if (menu.contains(byId('window-menu'))) {
    const items = [...windows.values()].filter((panel) => !panel.hidden || panel.dataset.minimized === 'true').map((panel) =>
      button('', panel.querySelector('.window-caption').textContent, () => {
        closeMenus();
        openWindow(panel.dataset.window);
      }),
    );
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
  if (event.key === 'Escape') closeMenus();
});

const computerAccess = readSession(sessionKeys.computer);
showComputer(computerAccess, !computerAccess);
setMailAccess(computerAccess && readSession(sessionKeys.mail));
setLockClock();
setInterval(setLockClock, 15000);
