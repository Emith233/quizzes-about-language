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
  const particles = document.querySelector('.lock-particles');
  const dust = document.createDocumentFragment();
  for (let index = 0; index < 48; index++) {
    const mote = document.createElement('span');
    const foreground = index % 7 === 0;
    const size = foreground ? 3 + Math.random() * 2 : 1.1 + Math.random() * 1.65;
    mote.className = foreground ? 'lock-mote lock-mote-near' : 'lock-mote';
    mote.style.cssText = [
      `--x:${((index % 8 + .15 + Math.random() * .7) / 8) * 100}%`,
      `--y:${((Math.floor(index / 8) + .15 + Math.random() * .7) / 6) * 100}%`,
      `--size:${size}px`,
      `--light:${foreground ? .35 + Math.random() * .28 : .3 + Math.random() * .45}`,
      `--drift-x:${(Math.random() - .55) * (foreground ? 48 : 28)}px`,
      `--drift-y:${-(10 + Math.random() * (foreground ? 30 : 20))}px`,
      `--duration:${(foreground ? 8 : 13) + Math.random() * 16}s`,
      `--phase:${-Math.random() * 28}s`,
    ].join(';');
    dust.append(mote);
  }
  particles.append(dust);
  const accountAvatar = './assets/lin-xia-avatar.webp';
  const avatarPaths = new Set([accountAvatar, GAME_CHAT_SELF.avatar, ...GAME_CHAT_CONTENT.map(({ avatar }) => avatar)].filter(Boolean));
  const imagePaths = [
    './assets/shared-office-wallpaper.webp',
    './assets/browser-start.webp',
  ];
  setGameAvatar(document.getElementById('lock-avatar'), accountAvatar);

  const ready = new Promise((resolve) => {
    if (document.readyState === 'complete') {
      resolve();
      return;
    }
    document.addEventListener('DOMContentLoaded', resolve, { once: true });
  });
  const fonts = ready.then(loadDocumentFonts);
  const tasks = [
    ...imagePaths.map(decodeGameImage),
    ...[...avatarPaths].map((path) => getGameAvatar(path).ready),
    fonts,
  ];

  let settled = 0;
  const progress = Promise.allSettled(tasks.map((task) => task.finally(() => {
    const percent = Math.floor(++settled * 100 / tasks.length);
    bar.value = percent;
    label.textContent = percent + '%';
  })));

  let timer;
  const cutoff = new Promise((resolve) => { timer = setTimeout(resolve, 8000); });
  Promise.all([fonts, Promise.race([progress, cutoff])]).then(async () => {
    clearTimeout(timer);
    const lock = document.getElementById('lock-screen');
    const resuming = document.body.classList.contains('resuming-backup');
    const animate = !reducedMotion.matches && !document.documentElement.classList.contains('game-reduce-motion');
    document.body.classList.remove('startup-active');

    let fade;
    if (animate) {
      const easing = 'cubic-bezier(.22, .61, .36, 1)';
      fade = screen.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: resuming ? 200 : 1050, easing, fill: 'forwards',
      });
      const animations = [fade];
      if (!lock.hidden) {
        lock.inert = true;
        const controls = lock.querySelector('.title-layout');
        const clock = lock.querySelector('.lock-clock');
        animations.push(clock.animate(
          [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
          { duration: 850, delay: 80, easing, fill: 'backwards' },
        ), controls.animate(
          [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
          { duration: 900, delay: 210, easing, fill: 'backwards' },
        ));
      }
      await Promise.allSettled(animations.map((animation) => animation.finished));
    }
    screen.hidden = true;
    fade?.cancel();
    lock.inert = false;
    document.body.classList.remove('resuming-backup');
    document.dispatchEvent(new Event('game-ready'));
    if (!document.querySelector('dialog[open]') && !lock.hidden && window.matchMedia('(min-width: 761px) and (pointer: fine)').matches) {
      refreshLockMenu({ focus: true });
    }
  });
})();
