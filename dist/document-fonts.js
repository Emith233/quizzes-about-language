const documentFontSpecs = [
  {
    family: 'Office Xiaobiao Song',
    label: '方正小标宋',
    names: ['FZXBSJW--GB1-0', 'FZXiaoBiaoSong-B05S'],
    weight: '700',
  },
  {
    family: 'Office Fangsong',
    label: '仿宋 GB2312',
    names: ['FangSong_GB2312'],
    weight: '400',
  },
];
const loadedDocumentFonts = new Set();

async function loadDocumentFont(spec, source) {
  const font = await new FontFace(spec.family, source, { weight: spec.weight }).load();
  if (loadedDocumentFonts.has(spec)) return;
  document.fonts.add(font);
  loadedDocumentFonts.add(spec);
}

function updateDocumentFonts(message = '') {
  const missing = documentFontSpecs.filter((spec) => !loadedDocumentFonts.has(spec));
  document.documentElement.classList.toggle('document-fonts-ready', missing.length === 0);
  byId('editor-font-status').textContent = missing.length
    ? [message, '请提供' + missing.map((spec) => spec.label).join('、') + '。字体文件仅在当前页面读取。'].filter(Boolean).join(' ')
    : '';
  renderDraft();
}

async function loadLocalDocumentFonts() {
  byId('editor-font-status').textContent = '正在检查方正小标宋和仿宋 GB2312。';
  await Promise.allSettled(documentFontSpecs.map((spec) => {
    const source = spec.names.map((name) => 'local("' + name + '")').join(', ');
    return loadDocumentFont(spec, source);
  }));
  updateDocumentFonts();
}

function fontPostScriptNames(buffer) {
  const view = new DataView(buffer);
  const tableCount = view.getUint16(4);
  for (let i = 0; i < tableCount; i++) {
    const table = 12 + i * 16;
    if (view.getUint32(table) !== 0x6e616d65) continue; // OpenType name table.
    const offset = view.getUint32(table + 8);
    const count = view.getUint16(offset + 2);
    const strings = offset + view.getUint16(offset + 4);
    const names = [];
    for (let j = 0; j < count; j++) {
      const record = offset + 6 + j * 12;
      if (view.getUint16(record + 6) !== 6) continue; // PostScript name.
      const platform = view.getUint16(record);
      const length = view.getUint16(record + 8);
      const start = strings + view.getUint16(record + 10);
      const encoding = platform === 0 || platform === 3 ? 'utf-16be' : 'utf-8';
      names.push(new TextDecoder(encoding).decode(new Uint8Array(buffer, start, length)));
    }
    return names;
  }
  return [];
}

byId('editor-font-files').addEventListener('change', async ({ currentTarget: input }) => {
  const files = [...input.files];
  if (!files.length) return;
  input.disabled = true;
  const results = await Promise.allSettled(files.map(async (file) => {
    const data = await file.arrayBuffer();
    const names = fontPostScriptNames(data);
    const spec = documentFontSpecs.find(({ names: accepted }) => accepted.some((name) => names.includes(name)));
    if (!spec) throw new Error('Unexpected document font');
    await loadDocumentFont(spec, data);
  }));
  input.value = '';
  input.disabled = false;
  const failed = results.some(({ status }) => status === 'rejected');
  updateDocumentFonts(failed ? '部分文件无法加载，或字体名称与所需字体不符。' : '');
  if (document.documentElement.classList.contains('document-fonts-ready')) {
    byId('document-title').focus({ preventScroll: true });
  }
});
