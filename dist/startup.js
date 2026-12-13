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
  let particles = document.querySelector('.lock-particles');
  particles.classList.toggle('is-warm', Achievements.hasUnlocked('E-03'));
  window.addEventListener('game:achievement-unlocked', ({ detail }) => {
    if (detail === 'E-03') particles.classList.add('is-warm');
  });
  const motes = document.createDocumentFragment();
  const columns = 9;
  const rows = 8;
  for (let index = 0; index < columns * rows; index++) {
    const mote = document.createElement('span');
    const foreground = index % 7 === 0;
    const size = foreground ? 7 + Math.random() * 5 : 2.5 + Math.random() * 3.5;
    const duration = foreground ? 5 + Math.random() * 5 : 7 + Math.random() * 7;
    mote.className = foreground ? 'lock-mote lock-mote-near' : 'lock-mote';
    mote.style.cssText = [
      `--x:${((index % columns + Math.random()) / columns) * 100}%`,
      `--y:${((Math.floor(index / columns) + Math.random()) / rows) * 110}%`,
      `--size:${size}px`,
      `--light:${foreground ? .8 + Math.random() * .2 : .5 + Math.random() * .4}`,
      `--drift-x:${(Math.random() - .5) * (foreground ? 124 : 82)}px`,
      `--drift-y:${-(foreground ? 76 + Math.random() * 84 : 45 + Math.random() * 70)}px`,
      `--duration:${duration}s`,
      `--phase:${-Math.random() * duration}s`,
    ].join(';');
    motes.append(mote);
  }
  particles.append(motes);

  let particleRefreshTimer;
  function scheduleParticleRefresh() {
    clearTimeout(particleRefreshTimer);
    particleRefreshTimer = setTimeout(() => {
      const animations = particles.getAnimations({ subtree: true });
      if (!animations.length) return;
      const times = animations.map(({ currentTime }) => currentTime);
      // Recreate the masked layer after the viewport settles, retaining its animation phases.
      const replacement = particles.cloneNode(true);
      particles.replaceWith(replacement);
      particles = replacement;
      particles.getAnimations({ subtree: true }).forEach((animation, index) => {
        if (times[index] != null) animation.currentTime = times[index];
      });
    }, 120);
  }
  document.addEventListener('fullscreenchange', scheduleParticleRefresh);
  window.addEventListener('resize', scheduleParticleRefresh);

  const avatarPaths = new Set([GAME_CHAT_SELF.avatar, ...GAME_CHAT_CONTENT.map(({ avatar }) => avatar)].filter(Boolean));
  const imagePaths = [
    './assets/shared-office-wallpaper.webp',
    './assets/browser-start.webp',
  ];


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
    if (bar.value === 100) return;
    bar.value = percent;
    label.textContent = percent + '%';
  })));

  let timer;
  const cutoff = new Promise((resolve) => { timer = setTimeout(resolve, 3000); });
  // Wait for the login handlers, but let slow images and fonts finish in the background.
  Promise.all([ready, Promise.race([progress, cutoff])]).then(async () => {
    clearTimeout(timer);
    if (!document.getElementById('lock-note-lines').childElementCount || typeof refreshLockMenu !== 'function') {
      document.getElementById('startup-status').classList.add('load-failed');
      return;
    }
    bar.value = 100;
    label.textContent = '100%';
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
