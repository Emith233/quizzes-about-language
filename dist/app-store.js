(() => {
  const STORAGE_KEY = 'yubao-office:app-store';
  const DOWNLOAD_KEY = 'yubao-office:app-store-downloads';
  const DOWNLOAD_TIME = 1500;
  const catalog = new Map(APP_STORE_CATALOG.map((app) => [app.id, app]));
  const installed = new Map();
  const downloads = new Map();

  try {
    for (const [id, version] of Object.entries(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {})) {
      const app = catalog.get(id);
      if (app && !app.price && Number.isFinite(version)) installed.set(id, version);
    }
  } catch {}

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(installed)));
      return true;
    } catch {
      return false;
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(className, text, action) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function accountAvatar() {
    const avatar = element('img', 'store-account-image');
    avatar.src = './assets/lin-xia-avatar.webp';
    avatar.alt = '';
    return avatar;
  }

  function dialog(symbol, title, body) {
    const panel = document.getElementById('store-dialog');
    panel.querySelector('.store-dialog-symbol').replaceChildren(symbol);
    panel.querySelector('h2').textContent = title;
    panel.querySelector('p').textContent = body;
    if (!panel.open) panel.showModal();
  }

  function emit(type, app) {
    window.dispatchEvent(new CustomEvent('appstore:' + type, { detail: { id: app.id, app } }));
  }

  function openApp(app) {
    if (!installed.has(app.id)) return;
    emit('open', app);
    if (appLaunchers.has(app.id) || windows.has(app.id)) {
      openWindow(app.id);
      return;
    }
    const panel = windows.get('store-tool');
    panel.dataset.windowApp = app.id;
    panel.dataset.name = app.name;
    panel.querySelector('.window-caption').textContent = app.name;
    if (!toolViews.has(app.id)) toolViews.set(app.id, toolContent(app));
    document.getElementById('store-tool-content').replaceChildren(toolViews.get(app.id));
    openWindow('store-tool');
  }

  const toolViews = new Map();

  function toolContent(app) {
    const view = element('div', 'store-tool-view');
    view.append(element('p', '', app.description ?? app.subtitle));
    return view;
  }

  function register(app, newlyInstalled = false) {
    registerStoreLauncher(app, () => openApp(app), newlyInstalled);
  }

  function saveDownloads() {
    try {
      const pending = Object.fromEntries([...downloads].map(([id, { due }]) => [id, due]));
      localStorage.setItem(DOWNLOAD_KEY, JSON.stringify(pending));
    } catch {}
  }

  function download(app, due = Date.now() + DOWNLOAD_TIME) {
    if (downloads.has(app.id)) return;
    NotificationSound.prepare();
    const remaining = Math.min(DOWNLOAD_TIME, Math.max(0, due - Date.now()));
    const progress = { started: performance.now() - (DOWNLOAD_TIME - remaining), due };
    downloads.set(app.id, progress);
    saveDownloads();
    render();
    progress.timer = setTimeout(() => {
      const previous = installed.get(app.id);
      const firstInstall = previous === undefined;
      downloads.delete(app.id);
      saveDownloads();
      installed.set(app.id, app.version ?? 1);
      if (!save()) {
        if (firstInstall) installed.delete(app.id);
        else installed.set(app.id, previous);
        render();
        status.textContent = '未能保存 ' + app.name + '，请重试。';
        return;
      }
      NotificationSound.play('download');
      if (firstInstall) {
        register(app, true);
        emit('install', app);
      }
      const focused = document.activeElement?.dataset.downloadApp === app.id;
      render();
      if (focused) content.querySelector(`[data-store-action="${CSS.escape(app.id)}"]`)?.focus();
      status.textContent = app.name + (firstInstall ? '已安装' : '已更新');
    }, remaining);
  }

  const root = document.getElementById('store-view');
  const sidebar = element('aside', 'store-sidebar');
  const search = element('input', 'store-search');
  search.type = 'search';
  search.placeholder = '输入应用名称';
  search.setAttribute('aria-label', '搜索应用');
  const navigation = element('nav', 'store-nav');
  navigation.setAttribute('aria-label', '商店导航');
  const views = { explore: '探索', installed: '已安装', updates: '更新' };
  const controls = new Map();
  let activeView = 'explore';
  for (const [id, title] of Object.entries(views)) {
    const item = button('store-nav-button', '', () => {
      search.value = '';
      activeView = id;
      render();
    });
    item.append(storeSymbol(id), element('span', '', title), element('small', 'store-nav-count'));
    controls.set(id, item);
    navigation.append(item);
  }
  const account = button('store-account', '', () => {
    dialog(accountAvatar(), APP_STORE_ACCOUNT.name, APP_STORE_ACCOUNT.email + ' · ' + APP_STORE_ACCOUNT.paymentStatus);
  });
  const accountCopy = element('span', 'store-account-name');
  accountCopy.append(element('strong', '', APP_STORE_ACCOUNT.name), element('small', '', 'Carrot ID'));
  const accountIcon = element('span', 'store-avatar');
  accountIcon.append(accountAvatar());
  account.append(accountIcon, accountCopy);
  const searchWrap = element('div', 'store-search-wrap');
  searchWrap.append(storeSymbol('search'), search);
  sidebar.append(searchWrap, navigation, account);
  const content = element('div', 'store-content');
  const status = element('div', 'visually-hidden');
  status.setAttribute('role', 'status');
  root.append(sidebar, content, status);

  const normalize = (text) => text.normalize('NFKC').trim().toLocaleLowerCase();

  function matches(app, query) {
    return [app.name, app.subtitle, ...(app.keywords ?? [])].some((value) => value && normalize(value) === query);
  }

  function actionButton(app, updating) {
    const progress = downloads.get(app.id);
    if (progress) {
      const ring = element('span', 'store-ring');
      ring.setAttribute('role', 'progressbar');
      ring.setAttribute('aria-label', '正在下载 ' + app.name);
      ring.tabIndex = -1;
      ring.dataset.downloadApp = app.id;
      ring.style.animationDelay = '-' + Math.min(DOWNLOAD_TIME, performance.now() - progress.started) + 'ms';
      return ring;
    }
    const isInstalled = installed.has(app.id);
    const label = updating ? '更新' : isInstalled ? '打开' : app.price ? '¥' + app.price : '获取';
    const action = button('store-pill', label, () => {
      if (app.price) dialog('!', '无法完成购买', '此账户未绑定支付方式');
      else if (isInstalled && !updating) openApp(app);
      else {
        download(app);
        content.querySelector(`[data-download-app="${CSS.escape(app.id)}"]`)?.focus();
      }
    });
    action.dataset.storeAction = app.id;
    action.setAttribute('aria-label', label + ' ' + app.name);
    return action;
  }

  function appRow(app, updating) {
    const row = element('article', 'store-app-row');
    const icon = element('span', 'app-icon ' + app.iconClass);
    icon.setAttribute('aria-hidden', 'true');
    fillStoreIcon(icon, app);
    const copy = element('div', 'store-app-copy');
    copy.append(element('h3', '', app.name), element('p', '', app.subtitle));
    row.append(icon, copy, actionButton(app, updating));
    return row;
  }

  function render() {
    const query = normalize(search.value);
    for (const [id, item] of controls) {
      if (!query && id === activeView) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    const visible = APP_STORE_CATALOG.filter((app) => !app.hiddenInStore);
    const saved = APP_STORE_CATALOG.filter((app) => installed.has(app.id));
    const updates = saved.filter((app) => installed.get(app.id) < (app.version ?? 1));
    controls.get('installed').lastElementChild.textContent = String(saved.length);
    controls.get('updates').lastElementChild.textContent = updates.length ? String(updates.length) : '';
    const title = element('h1', '', query ? '搜索结果' : views[activeView]);
    content.replaceChildren(title);
    const addList = (apps, empty, updating = false, featured = false) => {
      if (!apps.length) content.append(element('p', 'store-empty', empty));
      else {
        const list = element('div', featured ? 'store-app-list store-app-grid' : 'store-app-list');
        list.append(...apps.map((app) => appRow(app, updating)));
        content.append(list);
      }
    };
    if (query) addList(APP_STORE_CATALOG.filter((app) => matches(app, query)), '没有找到匹配的应用，请输入完整名称、副标题或关键词。');
    else if (activeView === 'installed') addList(saved, '还没有安装应用。');
    else if (activeView === 'updates') addList(updates, '所有应用均为最新版本。', true);
    else {
      const featured = catalog.get('notes');
      if (featured && !featured.hiddenInStore) {
        const hero = element('section', 'store-hero');
        const description = element('div', 'store-hero-copy');
        description.append(element('h2', '', '把线索留在手边'), element('p', '', '经典桌面便签工具，随时在桌面上贴一张彩色便签，记录关键密码、临时线索或待办事项。'));
        hero.append(description, appRow(featured, false));
        content.append(hero);
      }
      content.append(element('h2', 'store-section-title', '实用推荐'));
      addList(visible.filter((app) => !app.price && app !== featured), '暂无可下载的应用。', false, true);
      content.append(element('h2', 'store-section-title', '付费精选'));
      addList(visible.filter((app) => app.price), '暂无付费应用。', false, true);
    }
  }

  search.addEventListener('input', () => { render(); content.scrollTop = 0; });
  for (const id of installed.keys()) register(catalog.get(id));
  try {
    const pending = JSON.parse(localStorage.getItem(DOWNLOAD_KEY)) ?? {};
    for (const [id, due] of Object.entries(pending)) {
      const app = catalog.get(id);
      if (app && !app.price && Number.isFinite(due) && (installed.get(id) ?? 0) < (app.version ?? 1)) {
        download(app, due);
      }
    }
  } catch {}
  render();

  function cancelDownloads() {
    for (const { timer } of downloads.values()) clearTimeout(timer);
    downloads.clear();
  }

  window.AppStore = { isInstalled: (id) => installed.has(id), cancelDownloads };
  window.DesktopDebug = {
    resetStoreAndStickies() {
      cancelDownloads();
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(DOWNLOAD_KEY);
      StickyNotes.clearArchive();
      for (const { id } of APP_STORE_CATALOG) {
        delete iconLayout.appLocations[id];
        delete iconLayout.positions[id];
        iconLayout.dock = iconLayout.dock.filter((name) => name !== id);
      }
      saveIconLayout();
      location.reload();
    },
  };
})();
