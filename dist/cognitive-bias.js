(() => {
  const variants = new Map([
    ['assets/zhou-ping-profile.webp', 1],
    ['assets/canglan-museum.webp', 2],
    ['assets/jihe-campus.webp', 3],
    ['assets/web/tang-shu.webp', 4],
    ['assets/zhou-ping-doctor.webp', 5],
    ['assets/web/baidu-old-shop.jpg', 6],
    ['assets/web/boluo-classroom.jpg', 7],
    ['assets/web/boluo-winter-event.jpg', 8],
    ['assets/web/fangtong-home.jpg', 9],
    ['assets/web/jiahe-drama-still.jpg', 10],
    ['assets/web/jiheke-contest.jpg', 11],
    ['assets/canglan-light.webp', 13],
    ['assets/mizu-campus-mysteries.webp', 15],
    ['assets/resume-zhang-kai.webp', 16],
    ['assets/yunting-hotel.webp', 17],
  ]);
  const originalSources = new WeakMap();
  let active;

  function syncImage(image) {
    const source = originalSources.get(image) ?? image.getAttribute('src');
    const variant = source && variants.get(source.replace(/^\.\//, ''));
    if (!variant) return;

    originalSources.set(image, source);
    const nextSource = active ? `./assets/carrot-bias/${variant}.webp` : source;
    if (image.getAttribute('src') !== nextSource) image.src = nextSource;
  }

  function syncMode() {
    const next = desk.carrotTrial?.bias === true;
    if (next === active) return;
    active = next;

    const root = document.documentElement;
    root.classList.toggle('cognitive-bias-active', active);
    const style = root.style;
    if (active) style.setProperty('--browser-start-art', 'url("./assets/carrot-bias/14.webp")');
    else style.removeProperty('--browser-start-art');

    document.querySelectorAll('img[src]').forEach(syncImage);
  }

  syncMode();
  window.addEventListener('game:desk-change', syncMode);
  new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node instanceof HTMLImageElement) syncImage(node);
        else node.querySelectorAll('img[src]').forEach(syncImage);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
