// Keep visible focus indicators for keyboard navigation, including inside the map iframe.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') document.documentElement.setAttribute('data-keyboard-focus', '');
}, { capture: true });

document.addEventListener('pointerdown', () => {
  document.documentElement.removeAttribute('data-keyboard-focus');
}, { capture: true });
