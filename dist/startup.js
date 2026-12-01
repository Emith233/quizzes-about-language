const gameAvatarAssets = new Map();

async function decodeGameImage(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

async function loadGameAvatar(path) {
  let objectUrl;
  try {
    const response = await fetch(path, { cache: 'force-cache' });
    if (!response.ok) throw new Error('Cannot load avatar');
    objectUrl = URL.createObjectURL(await response.blob());
    return await decodeGameImage(objectUrl);
  } catch {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    return decodeGameImage(path);
  }
}

function getGameAvatar(path) {
  if (gameAvatarAssets.has(path)) return gameAvatarAssets.get(path);
  const asset = { image: null };
  asset.ready = loadGameAvatar(path).then((image) => {
    asset.image = image;
  }, () => {});
  gameAvatarAssets.set(path, asset);
  return asset;
}

function setGameAvatar(target, path) {
  const asset = getGameAvatar(path);
  if (asset.image) {
    target.src = asset.image.src;
    return;
  }
  asset.ready.then(() => {
    if (asset.image && target.isConnected) target.src = asset.image.src;
  });
}

(() => {
  const screen = document.getElementById('startup-screen');
  const bar = document.getElementById('startup-progress');
  const label = document.getElementById('startup-percent');
  const accountAvatar = './assets/editor-avatar.webp';
  const avatarPaths = new Set([accountAvatar, GAME_CHAT_SELF.avatar, ...GAME_CHAT_CONTENT.map(({ avatar }) => avatar)].filter(Boolean));
  const imagePaths = [
    './assets/desktop-wallpaper.webp',
    './assets/browser-start.webp',
    ...['briefcase-business', 'mail', 'file-pen-line', 'send', 'refresh-cw', 'square-pen', 'reply', 'chevron-left']
      .map((icon) => './assets/mail-icons/' + icon + '.svg'),
  ];
  setGameAvatar(document.getElementById('lock-avatar'), accountAvatar);

  async function prepareFont(localFont, webFont) {
    try {
      const faces = await document.fonts.load(localFont, '图书馆');
      if (faces.some((font) => font.status === 'loaded')) return;
    } catch {
      // The browser may have no access to the requested local font.
    }
    await document.fonts.load(webFont, '图书馆');
  }

  const ready = new Promise((resolve) => {
    if (document.readyState === 'complete') {
      resolve();
      return;
    }
    document.addEventListener('DOMContentLoaded', resolve, { once: true });
  });
  const tasks = [
    ...imagePaths.map(decodeGameImage),
    ...[...avatarPaths].map((path) => getGameAvatar(path).ready),
    ready.then(() => prepareFont('16px "Office Fangsong Local"', '16px "Office Fangsong Web"')),
    ready.then(() => prepareFont('700 22px "Office Xiaobiao Song"', '700 22px "Office Song Title Web"')),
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
