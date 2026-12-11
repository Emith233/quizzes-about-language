const ERMIAN_NODE = 'er-mian-v2.onion';
const ERMIAN_ACCESS = 'DM-614';
const ERMIAN_THREADS = [
  {
    slug: 'programmer-rumour', tag: '爆料', title: '前段时间有个程序员在家中被害了 更多现场细节曝光',
    user: '匿名·C81', date: '2026-11-30',
    body: [
      '这人名叫许知白，是个游戏公司的程序员，今年28岁，一个人住在出租屋单间里。当时现场门虚掩着，窗户也关着，许知白就趴在电脑桌上，根据微聊的消息情况以及其他访问记录最终停留的时间，死亡时间预估是发现尸体前两天。',
      '侦办这个案子的罗探长是我的老友，这都是我听他说的。',
    ],
    replies: [
      ['匿名·B08', '凶手还没找到吗 太悲催了我也是程序员 这几天回家都不敢扫共享单车了'],
      ['匿名·150', '我知道他就职的那家公司，他那个同事绝对有问题'],
      ['匿名·397', '不是说是自杀吗'],
      ['匿名·C85', '我去 这个许知白好像是我学长'],
      ['匿名·AB2', '我的图图呢？'],
    ],
  },
  {
    slug: 'orange-book-interview', tag: '交易', title: '有人要小橙书春招真题吗？可走第二面集市',
    user: '匿名·2A6', date: '2026-11-29',
    body: [
      '我高价从机构买的，有需要的话我可以低价在集市卖（电子版哈',
    ],
    replies: [
      ['匿名·CD4', '我去 兄弟这个我真想要 什么岗的啊'],
      ['匿名·74C', '不发张样图 谁知道你说的真的假的'],
      ['匿名·1A2', '还有人信这个呢 都逛第二面了有点智商好吗'],
    ],
  },
  {
    slug: 'mk-jihe-alumni', tag: '交易', title: '收济大毕业生信息，我一定要找出代号MK的真实身份',
    user: '匿名·01F', date: '2026-11-28',
    body: [
      '代号MK这人真是太坏了！我一定要找到他的真实身份😡',
    ],
    replies: [
      ['匿名·5F2', '牛的牛的 来MK信众大本营找MK开盒信息说是'],
      ['匿名·3D9', '我就是代号MK v我50告诉你我家庭住址'],
    ],
  },
  {
    slug: 'feels-like-home', tag: '闲聊', title: '我觉得第二面比外面其他网站干净 来到第二面像是回到家了 有感觉吗',
    user: '匿名·8D0', date: '2026-11-27',
    body: [
      '感觉第二面的大家都很亲切 说话也很好听',
    ],
    replies: [
      ['匿名·195', '我一天不看第二面就会死'],
      ['匿名·5E3', '自从看了第二面 感觉整个人都透彻了 腰不疼了腿也不酸了'],
      ['匿名·TT3', '第二面就是明网 这是我新学的知识'],
    ],
  },
  {
    slug: 'frog-theory', tag: '爆料', title: '最新消息，奶蛙其实是用皮丘卡和小伙龙合成的！',
    user: '匿名·F7C', date: '2026-11-26',
    body: [
      '听说《孜然》周刊上有人发研究报告了',
    ],
    replies: [
      ['匿名·6B0', '我家奶蛙说这是假的'],
      ['匿名·7E1', '不是蒙古丽萨合成的吗'],
      ['匿名·195', '什么是奶蛙'],
      ['匿名·F7C', '我去我以为是ai生成的呢'],
    ],
  },
];

const ERMIAN_GOODS = [
  {
    slug: 'blind-box', tag: '盲盒', title: '暗网盲盒', price: 24, user: '匿名·7E1', image: 'blind-box-riso',
    description: '照片、证件、臭袜子、动物标本等等，应有尽有。',
  },
  {
    slug: 'milk-frog', tag: '杂货', title: '奶蛙立牌', price: 99, user: '匿名·F7C', image: 'milk-frog-fine-riso',
    description: '支持批发。',
  },
  {
    slug: 'warehouse-ledger', tag: '资料', title: '方通物流二号仓台账', price: 58, user: '匿名·A39', image: 'warehouse-ledger-riso',
    description: '方通物流前段时间丢失的二号仓台账，再不买我就要曝光了。',
    searchTerms: ['台账', '二号仓', '方通物流'],
    delivery: '资料摘要：方通物流济河市二号仓，临港作业点。目录含到货、同城转运和原业务网点交接三类记录。库内纸件须与系统流水分开核对。',
  },
  {
    slug: 'recalled-badges', tag: '禁售', title: '字符大厂门禁', price: 35, user: '匿名·B16', image: 'recalled-badges-riso',
    description: '因字符系统更新，卖家暂停出单。',
    unavailable: true,
  },
  {
    slug: 'carrot', tag: '杂货', title: '一根胡萝卜', price: 1, user: '匿名·6B0', image: 'carrot',
    description: '胡萝卜。',
  },
];

const ERMIAN_PAGES = [
  { id: 'ermian', address: ERMIAN_NODE, site: '第二面', title: '第二面 · 讨论区', ermian: 'forum' },
  { id: 'ermian-shop', address: ERMIAN_NODE + '/market', site: '第二面', title: '第二面 · 集市', ermian: 'market' },
  { id: 'ermian-orders', address: ERMIAN_NODE + '/orders', site: '第二面', title: '第二面 · 购物袋与订单', ermian: 'orders' },
  ...ERMIAN_THREADS.map((thread) => ({
    id: 'ermian-thread-' + thread.slug, address: ERMIAN_NODE + '/thread/' + thread.slug,
    site: '第二面', title: thread.title, ermian: 'thread', thread,
  })),
  ...ERMIAN_GOODS.map((good) => ({
    id: 'ermian-item-' + good.slug, address: ERMIAN_NODE + '/item/' + good.slug,
    site: '第二面', title: good.title, ermian: 'item', good,
  })),
];

const ermianVisitKey = 'yubao:ermian-access';
const ermianStateKey = 'yubao:ermian-market';
let ermianMarketQuery = '';

function ermianSessionOpen() {
  if (typeof readSession === 'function') return readSession(ermianVisitKey);
  try {
    return (localStorage.getItem(ermianVisitKey) ?? sessionStorage.getItem(ermianVisitKey)) === 'yes';
  } catch { return false; }
}

function readErmianState() {
  try {
    const saved = JSON.parse(localStorage.getItem(ermianStateKey));
    if (saved && Array.isArray(saved.cart) && Array.isArray(saved.orders)) return saved;
  } catch {}
  return { cart: [], orders: [] };
}

function renderErmian(page, visit, reload) {
  const root = make('article', 'ermian');
  const frame = make('div', 'ermian-frame');
  const state = readErmianState();
  const go = (id) => visit(ERMIAN_PAGES.find((entry) => entry.id === id));
  const tab = (label, id, active) => {
    const control = button('ermian-link', displayMkClue(label), () => go(id));
    if (active) control.setAttribute('aria-current', 'page');
    return control;
  };
  const submitButton = (label) => {
    const control = make('button', 'ermian-action', label);
    control.type = 'submit';
    return control;
  };
  const title = (text) => {
    const heading = make('h1', '', displayMkClue(text));
    heading.tabIndex = -1;
    return heading;
  };
  const copy = (text) => make('p', '', displayMkClue(text));
  const header = make('header', 'ermian-header');
  const masthead = make('div', 'ermian-masthead');
  masthead.append(make('strong', '', '第二面'), make('span', '', ERMIAN_NODE));
  const headerBar = make('div', 'ermian-header-bar');
  headerBar.append(masthead);
  header.append(headerBar);
  root.append(header, frame);
  if (!ermianSessionOpen()) {
    const login = make('section', 'ermian-gate');
    const form = make('form', 'ermian-key-form');
    const label = make('label', '', '接入密钥');
    const field = make('input', '');
    field.id = 'ermian-key';
    field.placeholder = '输入接入密钥';
    field.type = 'password';
    field.autocomplete = 'off';
    field.required = true;
    label.htmlFor = field.id;
    const status = make('p', 'ermian-error');
    status.setAttribute('role', 'status');
    form.append(label, field, submitButton('接入'), status);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (field.value.normalize('NFKC').trim().toUpperCase() !== ERMIAN_ACCESS) {
        status.textContent = '接入密钥不匹配。';
        field.select();
        return;
      }
      writeSession(ermianVisitKey, true);
      if (!ermianSessionOpen()) {
        status.textContent = '接入会话未能保存，请重试。';
        return;
      }
      reload();
      byId('browser-view').querySelector('.ermian h1')?.focus({ preventScroll: true });
    });
    login.append(title('节点接入'), copy('请输入通用接入密钥。'), form);
    frame.append(login);
    return root;
  }

  const nav = make('nav', 'ermian-nav');
  nav.setAttribute('aria-label', '第二面分区');
  nav.append(tab('讨论区', 'ermian', ['forum', 'thread'].includes(page.ermian)),
    tab('集市', 'ermian-shop', ['market', 'item'].includes(page.ermian)),
    tab('购物袋' + (state.cart.length ? '（' + state.cart.length + '）' : ''), 'ermian-orders', page.ermian === 'orders'));
  headerBar.append(nav);

  const makePhoto = (name, alt) => {
    const image = make('img', '');
    image.src = 'assets/web/ermian-' + name + '.webp';
    image.alt = alt;
    return image;
  };
  const saveSite = ({ redraw = true } = {}) => {
    try {
      localStorage.setItem(ermianStateKey, JSON.stringify(state));
    } catch {
      const status = make('p', 'ermian-error', '操作未能保存在本机，请重新载入后重试。');
      status.setAttribute('role', 'status');
      frame.prepend(status);
      return;
    }
    if (redraw) reload();
    return true;
  };

  if (page.ermian === 'forum') {
    const toolbar = make('div', 'ermian-forum-toolbar');
    const filters = make('div', 'ermian-filters');
    const list = make('ul', 'ermian-threads');
    function filterThreads(filter) {
      for (const control of filters.children) control.setAttribute('aria-pressed', String(control.textContent === filter));
      list.replaceChildren(...ERMIAN_THREADS.filter((thread) => filter === '全部' || thread.tag === filter).map((thread) => {
        const row = make('li', 'ermian-thread');
        const click = tab(thread.title, 'ermian-thread-' + thread.slug);
        const count = thread.replies.length + (state.replies?.[thread.slug]?.length ?? 0);
        const meta = make('span', 'ermian-meta', thread.user + ' · ' + thread.date + ' · ' + count + ' 回复');
        row.append(make('span', 'ermian-tag', thread.pinned ? '置顶' : thread.tag), click, meta);
        return row;
      }));
    }
    filters.append(...['全部', '爆料', '交易', '闲聊'].map((filter) => button('ermian-filter', filter, () => filterThreads(filter))));
    filterThreads('全部');
    toolbar.append(title('讨论区'), filters);
    frame.append(toolbar, list);
  } else if (page.ermian === 'thread') {
    const { thread } = page;
    frame.classList.add('ermian-thread-view');
    const post = make('section', 'ermian-panel');
    post.append(title(thread.title), make('p', 'ermian-meta', thread.tag + ' · ' + thread.user + ' · ' + thread.date), ...thread.body.map(copy));
    frame.append(tab('‹ 返回讨论区', 'ermian'), post);
    const replies = [...thread.replies, ...(state.replies?.[thread.slug] ?? []).map((message) => ['匿名访客', message])];
    for (const [user, message] of replies) {
      const reply = make('div', 'ermian-reply');
      reply.append(make('span', 'ermian-meta', user), copy(message));
      frame.append(reply);
    }
    if (thread.archived) frame.append(make('p', 'ermian-meta', '历史归档分区 · 只读'));
    else {
      const form = make('form', 'ermian-reply-form');
      const field = make('textarea', '');
      field.id = 'ermian-message';
      field.placeholder = '输入匿名回复';
      field.maxLength = 500;
      field.required = true;
      field.rows = 3;
      const label = make('label', '', '匿名回复');
      label.htmlFor = field.id;
      form.append(label, field, submitButton('发送回复'));
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const message = field.value.trim();
        if (!message) return;
        state.replies ??= {};
        (state.replies[thread.slug] ??= []).push(message);
        saveSite();
      });
      frame.append(form);
    }
  } else if (page.ermian === 'market') {
    const form = make('form', 'ermian-market-search');
    const field = make('input', '');
    field.type = 'search';
    field.placeholder = '输入商品关键词';
    field.setAttribute('aria-label', '搜索商品');
    field.value = ermianMarketQuery;
    form.append(field, submitButton('搜索'));
    const grid = make('div', 'ermian-goods');
    const empty = make('p', 'ermian-meta', '没有找到相关商品。');
    empty.setAttribute('role', 'status');
    function renderGoods() {
      const query = ermianMarketQuery.normalize('NFKC').trim().toLowerCase();
      const goods = ERMIAN_GOODS.filter((good) => good.searchTerms
        ? good.searchTerms.some((term) => query.includes(term))
        : !query || good.title.toLowerCase().includes(query));
      if (!state.ledgerFound && goods.some((good) => good.searchTerms)) {
        state.ledgerFound = true;
        if (saveSite({ redraw: false })) window.dispatchEvent(new Event('game:ermian-ledger-found'));
        else state.ledgerFound = false;
      }
      empty.hidden = goods.length > 0;
      grid.replaceChildren(...goods.map((good) => {
        const card = make('article', 'ermian-good');
        const image = makePhoto(good.image, good.title);
        const itemId = 'ermian-item-' + good.slug;
        let photo = image;
        let link = tab(good.title, itemId);
        if (good.slug === 'milk-frog') {
          const openFrog = () => {
            Achievements.unlock('milk-frog');
            go(itemId);
          };
          photo = button('ermian-product-photo', '', openFrog);
          photo.append(image);
          link = button('ermian-link', good.title, openFrog);
        }
        card.append(photo, make('span', 'ermian-tag', good.tag),
          link, make('strong', 'ermian-price', good.unavailable ? '暂停出单' : good.price + ' 站内点数'),
          make('span', 'ermian-meta', good.user));
        return card;
      }));
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      ermianMarketQuery = field.value;
      renderGoods();
    });
    field.addEventListener('input', () => {
      if (field.value) return;
      ermianMarketQuery = '';
      renderGoods();
    });
    frame.append(title('集市'), form, grid, empty);
    renderGoods();
  } else if (page.ermian === 'item') {
    const { good } = page;
    const hadOrder = state.orders.some((order) => order.goods.includes(good.slug)) || state.cart.includes(good.slug);
    if (good.searchTerms && !state.ledgerFound && !hadOrder) {
      frame.append(tab('‹ 返回集市', 'ermian-shop'), copy('请在集市中搜索此商品。'));
      return root;
    }
    const listing = make('section', 'ermian-panel ermian-listing');
    const detail = make('div', '');
    detail.append(title(good.title), make('p', 'ermian-meta', '卖家 ' + good.user),
      make('p', 'ermian-price', good.unavailable ? '暂停出单' : good.price + ' 站内点数'), copy(good.description));
    if (!good.unavailable) {
      const added = state.cart.includes(good.slug);
      detail.append(button('ermian-action', added ? '查看购物袋' : '加入购物袋', () => {
        if (added) go('ermian-orders');
        else {
          state.cart.push(good.slug);
          saveSite();
        }
      }));
    }
    listing.append(makePhoto(good.image, good.title), detail);
    frame.append(tab('‹ 返回集市', 'ermian-shop'), listing);
  } else {
    const selected = ERMIAN_GOODS.filter((good) => !good.unavailable && state.cart.includes(good.slug));
    const basket = make('section', 'ermian-panel');
    basket.append(title('购物袋'));
    for (const good of selected) {
      const row = make('div', 'ermian-order-row');
      row.append(tab(good.title, 'ermian-item-' + good.slug), make('span', '', good.price + ' 点'),
        button('ermian-filter', '移除', () => {
          state.cart = state.cart.filter((slug) => slug !== good.slug);
          saveSite();
        }));
      basket.append(row);
    }
    if (selected.length) {
      const total = selected.reduce((sum, good) => sum + good.price, 0);
      basket.append(button('ermian-action', '站内下单 · ' + total + ' 点', () => {
        state.orders.unshift({ goods: selected.map((good) => good.slug) });
        state.cart = [];
        saveSite();
      }));
    } else basket.append(copy('购物袋为空。'));
    const orders = make('section', 'ermian-panel');
    orders.append(make('h2', '', '站内订单'));
    if (!state.orders.length) orders.append(copy('暂无订单。'));
    for (const [index, order] of state.orders.entries()) {
      const receipt = make('div', 'ermian-receipt');
      receipt.append(make('p', 'ermian-meta', '订单 ' + String(state.orders.length - index).padStart(3, '0')));
      for (const slug of order.goods) {
        const good = ERMIAN_GOODS.find((entry) => entry.slug === slug);
        if (good) receipt.append(tab(good.title, 'ermian-item-' + slug), copy(good.delivery ?? '订单已登记，等待匿名卖家确认。'));
      }
      orders.append(receipt);
    }
    frame.append(basket, orders);
  }
  return root;
}
