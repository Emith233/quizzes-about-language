(() => {
  const author = document.getElementById('title-author');
  const preload = document.getElementById('title-preload');
  const start = document.getElementById('start-title-preload');
  const progress = document.getElementById('title-preload-progress');
  const status = document.getElementById('title-preload-status');
  const size = document.getElementById('title-preload-size');
  const { version, assets } = GAME_PRELOAD;
  const downloads = Object.entries(assets).sort((a, b) => b[1] - a[1]);
  const totalBytes = downloads.reduce((sum, [, bytes]) => sum + bytes, 0);
  const formatSize = bytes => (bytes / 1e6).toFixed(1) + ' MB';
  const totalSizeLabel = formatSize(totalBytes);
  size.textContent = '资源总大小 ' + totalSizeLabel;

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
    let cache;
    let failures = 0;
    let downloadedBytes = 0;
    let nextDownload = 0;
    let drawPending = false;
    progress.max = totalBytes;
    progress.value = 0;
    progress.hidden = false;
    status.textContent = '正在下载资源…';

    function renderProgress() {
      drawPending = false;
      const percent = Math.floor(downloadedBytes / totalBytes * 100);
      progress.value = downloadedBytes;
      size.textContent = percent + '% · ' + formatSize(downloadedBytes) + ' / ' + totalSizeLabel;
    }

    renderProgress();
    try {
      if ('serviceWorker' in navigator && 'caches' in window) {
        await navigator.serviceWorker.register('./preload-worker.js', { updateViaCache: 'none' });
        cache = await caches.open('yubao-preload-' + version);
      }
    } catch {
      // Browsers that restrict worker registration can still warm their HTTP cache.
    }

    async function loadResources() {
      while (nextDownload < downloads.length) {
        const [path, bytes] = downloads[nextDownload++];
        let credited = 0;
        const report = (received) => {
          downloadedBytes += received - credited;
          credited = received;
          if (drawPending) return;
          drawPending = true;
          requestAnimationFrame(renderProgress);
        };
        try {
          if (!await cache?.match(path)) {
            const response = await fetch(path, { cache: cache ? 'no-cache' : 'default' });
            if (!response.ok) throw new Error('Asset request failed');
            const results = await Promise.allSettled([
              cache?.put(path, response.clone()),
              countResponseBytes(response, size => report(Math.min(size, Math.max(0, bytes - 1)))),
            ]);
            if (results.some(result => result.status === 'rejected')) throw new Error('Asset download failed');
          }
          report(bytes);
        } catch {
          failures++;
          report(0);
        }
      }
    }

    try {
      await Promise.all(Array.from({ length: 12 }, loadResources));
      renderProgress();
      status.textContent = failures
        ? '有 ' + failures + ' 项资源未下载，可重新预加载。'
        : '预加载完成 · ' + downloads.length + ' 项资源';
    } finally {
      start.disabled = false;
      start.textContent = failures ? '重试' : '重新预加载';
    }
  });

  async function countResponseBytes(response, report) {
    if (!response.body) {
      report((await response.arrayBuffer()).byteLength);
      return;
    }
    const reader = response.body.getReader();
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      bytes += value.byteLength;
      report(bytes);
    }
  }
})();
