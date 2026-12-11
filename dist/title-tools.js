(() => {
  const author = document.getElementById('title-author');
  const preload = document.getElementById('title-preload');
  const start = document.getElementById('start-title-preload');
  const progress = document.getElementById('title-preload-progress');
  const status = document.getElementById('title-preload-status');

  document.getElementById('open-title-author').addEventListener('click', () => author.showModal());
  document.getElementById('open-title-preload').addEventListener('click', () => preload.showModal());
  for (const dialog of [author, preload]) {
    function finishClose() {
      dialog.close();
      dialog.removeAttribute('data-closing');
    }

    function closeDialog() {
      if (!dialog.open || dialog.hasAttribute('data-closing')) return;
      dialog.setAttribute('data-closing', '');
      const animation = dialog.getAnimations().find(({ animationName }) => animationName === 'title-tool-out');
      if (animation) animation.finished.then(finishClose, finishClose);
      else finishClose();
    }

    dialog.querySelector('[data-window-action="close"]').addEventListener('click', closeDialog);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeDialog();
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog();
    });
  }

  start.addEventListener('click', async () => {
    if (location.protocol === 'file:') {
      status.textContent = '图片、音频和字体已随游戏保存在本机。';
      return;
    }

    start.disabled = true;
    const { version, paths } = GAME_PRELOAD;
    let cache;
    let failures = 0;
    let completed = 0;
    progress.max = paths.length;
    progress.value = 0;
    progress.hidden = false;
    status.textContent = '正在下载资源…';

    try {
      if ('serviceWorker' in navigator && 'caches' in window) {
        await navigator.serviceWorker.register('./preload-worker.js', { updateViaCache: 'none' });
        cache = await caches.open('yubao-preload-' + version);
      }
    } catch {
      // Browsers that restrict worker registration can still warm their HTTP cache.
    }

    try {
      for (let offset = 0; offset < paths.length; offset += 6) {
        await Promise.all(paths.slice(offset, offset + 6).map(async (path) => {
          try {
            if (await cache?.match(path)) return;
            const response = await fetch(path, { cache: cache ? 'reload' : 'force-cache' });
            if (!response.ok) throw new Error('Asset request failed');
            if (cache) await cache.put(path, response);
            else await response.blob();
          } catch {
            failures++;
          } finally {
            progress.value = ++completed;
          }
        }));
      }
      status.textContent = failures
        ? '有 ' + failures + ' 项资源未下载，可重新预加载。'
        : '预加载完成 · ' + paths.length + ' 项资源';
    } finally {
      start.disabled = false;
      start.textContent = failures ? '重试' : '重新预加载';
    }
  });
})();
