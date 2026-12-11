// Keep visible focus indicators for keyboard navigation, including inside the map iframe.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') document.documentElement.setAttribute('data-keyboard-focus', '');
}, { capture: true });

document.addEventListener('pointerdown', () => {
  document.documentElement.removeAttribute('data-keyboard-focus');
}, { capture: true });

(() => {
  const notice = document.getElementById('game-play-notice');

  function showNotice() {
    if (notice && !notice.open) notice.showModal();
  }

  window.addEventListener('keydown', (event) => {
    if (event.key !== 'F12') return;
    event.preventDefault();
    if (event.repeat) return;

    if (window.parent === window) showNotice();
    else window.parent.postMessage({ type: 'game:f12' }, '*');
  }, { capture: true });

  if (!notice) return;
  window.addEventListener('message', (event) => {
    if (event.data?.type !== 'game:f12') return;
    const frame = document.activeElement;
    if (frame?.matches('#mindflow-frame, iframe[data-time-machine], iframe[data-carrot-gaze]')
      && event.source === frame.contentWindow) showNotice();
  });
})();
