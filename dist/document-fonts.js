const documentFontSpecs = [
  {
    family: 'Office Xiaobiao Song',
    source: 'local("FZXBSJW--GB1-0"), local("FZXiaoBiaoSong-B05S"), url("./assets/fonts/noto-serif-sc-office-700.woff2") format("woff2")',
    weight: '700',
  },
  {
    family: 'Office Fangsong',
    source: 'local("FangSong_GB2312"), url("./assets/fonts/zhuque-fangsong-office.woff2") format("woff2")',
    weight: '400',
  },
];
const loadedDocumentFonts = new Set();

async function loadDocumentFonts() {
  const status = byId('editor-font-status');
  const retry = byId('retry-document-fonts');
  retry.hidden = true;
  status.textContent = '正在加载公文字体。';
  await Promise.allSettled(documentFontSpecs.map(async ({ family, source, weight }) => {
    if (loadedDocumentFonts.has(family)) return;
    const font = await new FontFace(family, source, { weight }).load();
    document.fonts.add(font);
    loadedDocumentFonts.add(family);
  }));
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
