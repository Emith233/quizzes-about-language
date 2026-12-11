const APP_STORE_ACCOUNT = {
  name: '夏',
  email: 'xia@icloud.com',
  paymentStatus: '未绑定支付方式',
};

const APP_STORE_HIDDEN_APPS = [
  { id: 'treehole', name: '树洞', subtitle: '写给自己的日记', hiddenInStore: true,
    iconClass: 'app-treehole', version: 1 },
  { id: 'bmail', name: 'Bmail', subtitle: '您的加密邮件专家', hiddenInStore: true,
    iconClass: 'app-bmail', version: 1 },
  { id: 'elephant-notes', name: '大象笔记', subtitle: '记录灵感与工作笔记', hiddenInStore: true,
    iconClass: 'app-elephant-notes', version: 1 },
  // { id: 'story-tool', name: '工具名称', subtitle: '工具说明',
  //   keywords: ['剧情关键词'], hiddenInStore: true, version: 1,
  //   iconClass: 'app-store-utility', glyph: '文', description: '打开后显示的内容' },
];

const APP_STORE_CATALOG = [
  { id: 'notes', name: '便签', subtitle: '随手记下待办和线索', keywords: ['Stickies', 'iCloud'],
    iconClass: 'app-notes', version: 1 },
  { id: 'mindflow', name: 'MindFlow 思维导图', subtitle: '梳理校对任务和调查线索',
    keywords: ['导图', '线索', 'mind map'], iconClass: 'app-store-mindflow', glyph: '⌘', version: 1 },
  { id: 'achievements', name: '里程碑', subtitle: '查看已解锁的成就与游戏进度',
    keywords: ['成就', '奖章'], iconClass: 'app-achievements', glyph: '', version: 1 },
  { id: 'type-studio', name: '字体工作台', subtitle: '为文稿挑选和预览字体',
    iconClass: 'app-store-type', glyph: 'Aa', price: 68 },
  { id: 'archive-pro', name: '档案管理专业版', subtitle: '为文件建立分类和索引',
    iconClass: 'app-store-archive', glyph: '档', price: 198 },
  ...APP_STORE_HIDDEN_APPS,
];

const STORE_SYMBOLS = {
  explore: '<path d="m12 2 3.1 6.3L22 9.3l-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z"/>',
  installed: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  updates: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
};

function storeSymbol(name) {
  if (!Object.hasOwn(STORE_SYMBOLS, name)) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) {
    svg.setAttribute(name, value);
  }
  svg.innerHTML = STORE_SYMBOLS[name];
  return svg;
}

const STORE_ARTWORK = new Set(['treehole', 'elephant-notes', 'bmail', 'notes', 'mindflow', 'type-studio', 'archive-pro']);

function fillStoreIcon(node, app) {
  if (!STORE_ARTWORK.has(app.id)) {
    node.textContent = app.glyph ?? app.name.slice(0, 1);
    return;
  }

  const artwork = document.createElement('img');
  artwork.src = './assets/app-icons/' + app.id + '.svg';
  artwork.alt = '';
  artwork.draggable = false;
  node.classList.add('artwork-icon');
  node.append(artwork);
}
