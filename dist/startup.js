(() => {
  const screen = document.getElementById('startup-screen');
  const bar = document.getElementById('startup-progress');
  const label = document.getElementById('startup-percent');

  const imagePaths = new Set([
    './assets/desktop-wallpaper.webp',
    './assets/editor-avatar.webp',
    './assets/browser-start.webp',
    GAME_CHAT_SELF.avatar,
    ...GAME_CHAT_CONTENT.map(({ avatar }) => avatar).filter(Boolean),
    ...['briefcase-business', 'mail', 'file-pen-line', 'send', 'refresh-cw', 'square-pen', 'reply', 'chevron-left']
      .map((icon) => './assets/mail-icons/' + icon + '.svg'),
  ]);

  function prepareImage(path) {
    const image = new Image();
    image.src = path;
    return image.decode();
  }

  async function prepareBodyFont() {
    try {
      const fonts = await document.fonts.load('16px "Office Fangsong Local"', '图书馆');
      if (fonts.some((font) => font.status === 'loaded')) return;
    } catch {
      // Continue with the bundled font on devices without Fangsong.
    }
    await document.fonts.load('16px "Zhuque Fangsong Web"', '图书馆');
  }

  const ready = new Promise((resolve) => {
    if (document.readyState === 'complete') {
      resolve();
      return;
    }
    document.addEventListener('DOMContentLoaded', resolve, { once: true });
  });
  const tasks = [
    ...[...imagePaths].map(prepareImage),
    ready.then(prepareBodyFont),
    ready.then(() => document.fonts.load('700 22px "Office Xiaobiao Song"', '图书馆')),
  ];

  let settled = 0;
  const progress = Promise.allSettled(tasks.map((task) => task.finally(() => {
    const percent = Math.floor(++settled * 100 / tasks.length);
    bar.value = percent;
    label.textContent = percent + '%';
  })));

  let timer;
  const cutoff = new Promise((resolve) => { timer = setTimeout(resolve, 8000); });
  Promise.all([ready, Promise.race([progress, cutoff])]).then(() => {
    clearTimeout(timer);
    screen.hidden = true;
    document.body.classList.remove('startup-active');
    const lock = document.getElementById('lock-screen');
    if (!lock.hidden && window.matchMedia('(min-width: 761px) and (pointer: fine)').matches) {
      document.getElementById('computer-password').focus({ preventScroll: true });
    }
  });
})();
