const documentFontSpecs = [
  {
    family: 'Office Title Serif',
    source: 'url("./assets/fonts/noto-serif-sc-office-700.woff2?v=2") format("woff2")',
    weight: '700',
  },
  {
    family: 'Office Fangsong',
    source: 'local("FangSong"), local("仿宋"), local("FangSong_GB2312"), local("仿宋_GB2312"), url("./assets/fonts/fandol-fang-regular.otf") format("opentype")',
    weight: '400',
  },
];
const loadedDocumentFonts = new Set();

async function loadDocumentFonts() {
  const status = byId('editor-font-status');
  const retry = byId('retry-document-fonts');
  retry.hidden = true;
  status.textContent = '正在加载公文字体。';
  const requiredFonts = documentFontSpecs.map(async ({ family, source, weight }) => {
    if (loadedDocumentFonts.has(family)) return;
    const font = await new FontFace(family, source, { weight }).load();
    document.fonts.add(font);
    loadedDocumentFonts.add(family);
  });
  await Promise.allSettled([
    ...requiredFonts,
    document.fonts.load('700 1em "Office Xiaobiao Song"'),
    document.fonts.load('400 1em "Office Latin"', 'A'),
    document.fonts.load('700 1em "Office Latin"', 'A'),
  ]);
  const ready = loadedDocumentFonts.size === documentFontSpecs.length;
  document.documentElement.classList.toggle('document-fonts-ready', ready);
  retry.hidden = ready;
  status.textContent = ready ? '' : '公文字体加载失败，请重试。';
  renderDraft();
  if (ready && !byId('editor-window').hidden && !byId('editor-document').hidden) {
    byId('document-title').focus({ preventScroll: true });
  }
}

byId('retry-document-fonts').addEventListener('click', loadDocumentFonts);
