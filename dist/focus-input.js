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

const mobileGameDisplay = window.matchMedia('(pointer: coarse) and (max-width: 1024px)');

(() => {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const root = document.documentElement;

  function fitMobileKeyboard() {
    const typing = document.activeElement?.matches(
      'input:is([type="text"], [type="search"], [type="email"], [type="password"], :not([type])), textarea:not([readonly]), [contenteditable="true"]',
    );
    const keyboardVisible = mobileGameDisplay.matches && typing && viewport.scale === 1
      && window.innerHeight - viewport.height > 80;
    root.classList.toggle('mobile-keyboard-visible', Boolean(keyboardVisible));
    if (keyboardVisible) root.style.setProperty('--game-visible-height', Math.floor(viewport.height) + 'px');
    else root.style.removeProperty('--game-visible-height');
  }

  viewport.addEventListener('resize', fitMobileKeyboard);
  document.addEventListener('focusin', fitMobileKeyboard);
  document.addEventListener('focusout', () => requestAnimationFrame(fitMobileKeyboard));
  mobileGameDisplay.addEventListener('change', fitMobileKeyboard);
})();
