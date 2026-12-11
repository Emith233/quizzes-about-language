(() => {
  function readState(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveState(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The current window remains usable when storage is unavailable.
    }
  }

  function normalize(text) {
    return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('zh-CN');
  }

  function appButton(className, label, icon, action) {
    const control = button(className + ' ui-icon-button', '', action);
    control.append(makeUiIcon(icon));
    control.title = label;
    control.setAttribute('aria-label', label);
    return control;
  }

  const browserRoot = byId('browser-view');
  const browserPanel = byId('browser-window');
  let lastVisibleRoute;
  const browserStorageKey = 'yubao:browser:v1';
  const browserPages = new Map(GAME_BROWSER_CONTENT.pages.map((page) => [page.id, page]));
  const browserState = restoreTabs(readState(browserStorageKey, {}));
  const browserToolbar = make('div', 'browser-toolbar');
  const browserTabs = make('nav', 'browser-tabs');
  browserToolbar.setAttribute('data-drag', '');
  browserTabs.setAttribute('aria-label', '浏览器标签页');
  const tabsList = make('div', 'browser-tabs-list');
  const newTab = appButton('browser-control browser-tab-new', '新建标签页', 'plus', addTab);
  const tabsOverview = make('div', 'browser-tabs-overview');
  tabsOverview.id = 'browser-tabs-overview';
  tabsOverview.hidden = true;
  tabsOverview.setAttribute('role', 'region');
  tabsOverview.setAttribute('aria-label', '所有标签页');
  const overviewToggle = appButton('browser-control browser-tabs-toggle', '所有标签页', 'chevron-down', () => {
    setTabsOverview(tabsOverview.hidden);
    if (!tabsOverview.hidden) tabsOverview.querySelector('.browser-tab-item.active .browser-tab-pick')?.focus();
  });
  overviewToggle.setAttribute('aria-controls', tabsOverview.id);
  overviewToggle.setAttribute('aria-expanded', 'false');
  overviewToggle.hidden = true;
  let visibleTabCount;
  let firstVisibleTab = 0;
  browserTabs.append(tabsList, overviewToggle, newTab, tabsOverview);
  new ResizeObserver(() => {
    if (tabCapacity() !== visibleTabCount) renderTabs();
  }).observe(browserTabs);
  document.addEventListener('pointerdown', (event) => {
    if (!tabsOverview.hidden && !tabsOverview.contains(event.target) && !overviewToggle.contains(event.target)) {
      setTabsOverview(false);
    }
  });
  browserTabs.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || tabsOverview.hidden) return;
    event.stopPropagation();
    setTabsOverview(false);
    overviewToggle.focus();
  });
  const browserBody = make('div', 'browser-body');
  let diaryReadingDeadline;
  let diaryReadingTimer;

  function cancelDiaryReading() {
    if (diaryReadingDeadline === undefined) return;
    diaryReadingDeadline = undefined;
    clearTimeout(diaryReadingTimer);
    GameAudio.setSecretEnding(false);
  }

  function finishDiaryReading() {
    clearTimeout(diaryReadingTimer);
    if (diaryReadingDeadline === undefined) return;
    const readingInForeground = !document.hidden && !desktopShell.inert && !browserPanel.hidden
      && frontWindow === browserPanel;
    GameAudio.setSecretEnding(readingInForeground);
    const remaining = diaryReadingDeadline - Date.now();
    if (remaining > 0) {
      diaryReadingTimer = setTimeout(finishDiaryReading, remaining);
      return;
    }
    if (!readingInForeground) return;
    const shown = showSecretEnding(() => {
      if (activeTab().index > 0) travel(-1);
      else navigate({ type: 'start' });
    });
    if (shown) diaryReadingDeadline = undefined;
  }

  new MutationObserver(finishDiaryReading).observe(browserPanel, { attributes: true, attributeFilter: ['class', 'hidden'] });
  document.addEventListener('visibilitychange', finishDiaryReading);
  window.addEventListener('game:desktop-access', finishDiaryReading);
  window.addEventListener('message', (event) => {
    const frame = browserBody.querySelector('iframe[data-time-machine]');
    if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
    const { type, signedIn, open } = event.data ?? {};
    if (type === 'time-machine:ready') {
      frame.contentWindow.postMessage({
        type: 'time-machine:session', signedIn: desk.timeMachineSignedIn === true,
      }, '*');
    } else if (type === 'time-machine:session' && typeof signedIn === 'boolean') {
      desk.timeMachineSignedIn = signedIn;
      saveDesk();
    } else if (type === 'time-machine:secret-opened' && desk.timeMachineSignedIn === true && typeof open === 'boolean') {
      if (!open) {
        cancelDiaryReading();
        return;
      }
      const openedAt = Date.now();
      diaryReadingDeadline = openedAt + 5000;
      finishDiaryReading();
      Achievements.unlock('E-03');
      if (desk.timeMachineSecretOpenedAt === undefined) {
        desk.timeMachineSecretOpenedAt = openedAt;
        saveDesk();
      }
    }
  });
  window.addEventListener('message', (event) => {
    const frame = browserBody.querySelector('iframe[data-carrot-gaze]');
    if (!frame || event.source !== frame.contentWindow || event.origin !== 'null') return;
    const { type, state } = event.data ?? {};
    if (type === 'carrot-gaze:ready') {
      frame.contentWindow.postMessage({ type: 'carrot-gaze:restore', state: desk.carrotTrial }, '*');
    } else if (type === 'carrot-gaze:save' && validCarrotTrial(state)) {
      desk.carrotTrial = state;
      saveDesk();
    }
  });
  const workspace = make('div', 'browser-workspace');
  const overlayHost = make('div', 'browser-overlay-host');
  const bookmarks = make('nav', 'browser-bookmarks');
  bookmarks.id = 'browser-bookmarks';
  bookmarks.inert = true;
  bookmarks.setAttribute('aria-label', '个人收藏');
  const bookmarkList = make('ul', 'browser-bookmarks-list');
  const bookmarkEmpty = make('p', 'browser-bookmarks-empty', '暂无收藏');
  const bookmarkContent = make('div', 'browser-bookmarks-content');
  bookmarkContent.append(make('h2', '', '个人收藏'), bookmarkList, bookmarkEmpty);
  bookmarks.append(bookmarkContent);
  workspace.append(bookmarks, browserBody, overlayHost);
  const sidebarToggle = appButton('browser-control browser-sidebar-toggle', '显示收藏侧栏', 'menu', () => {
    const open = workspace.classList.toggle('bookmarks-open');
    bookmarks.inert = !open;
    sidebarToggle.setAttribute('aria-expanded', String(open));
    sidebarToggle.title = open ? '隐藏收藏侧栏' : '显示收藏侧栏';
    sidebarToggle.setAttribute('aria-label', sidebarToggle.title);
  });
  sidebarToggle.setAttribute('aria-controls', bookmarks.id);
  sidebarToggle.setAttribute('aria-expanded', 'false');
  browserBody.addEventListener('submit', (event) => {
    if (!event.target.matches('[data-page-search]')) return;
    event.preventDefault();
    openAddress(event.target.querySelector('input').value);
  });
  browserBody.addEventListener('click', (event) => {
    if (event.target.closest('[data-mizu-download]')) {
      downloadMizuAnswers();
      return;
    }
    const pageLink = event.target.closest('[data-page-address]');
    if (pageLink) {
      openAddress(pageLink.dataset.pageAddress);
      return;
    }
    const control = event.target.closest('[data-page-section]');
    if (!control) return;
    const anchor = browserBody.querySelector('[data-page-anchor="' + control.dataset.pageSection + '"]');
    if (!anchor) return;
    const top = anchor.getBoundingClientRect().top - browserBody.getBoundingClientRect().top + browserBody.scrollTop;
    anchor.focus({ preventScroll: true });
    browserBody.scrollTo({ top, behavior: 'instant' });
  });
  const addressForm = make('form', 'browser-address-form');
  const address = make('input', 'browser-address');
  address.placeholder = '搜索或输入网址';
  address.autocomplete = 'off';
  address.spellcheck = false;
  address.setAttribute('aria-label', '搜索或输入网址');
  const back = appButton('browser-control browser-back', '后退', 'chevron-left', () => travel(-1));
  const forward = appButton('browser-control browser-forward', '前进', 'chevron-right', () => travel(1));
  const favorite = appButton('browser-control browser-favorite', '收藏此网页', 'bookmark', toggleFavorite);
  const refresh = appButton('browser-control browser-refresh', '重新载入', 'refresh-cw', renderBrowser);
  const home = appButton('browser-control browser-home', '打开起始页', 'house', () => navigate({ type: 'start' }));
  const go = appButton('browser-control browser-go', '前往', 'arrow-right', submitAddress);
  addressForm.append(address, go);
  browserToolbar.append(sidebarToggle, back, forward, addressForm, favorite, refresh, home);
  browserRoot.append(browserToolbar, browserTabs, workspace);
  addressForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitAddress();
  });

  function tabWithHistory(id, history = {}) {
    const entries = Array.isArray(history.entries) && history.entries.length
      ? history.entries.map((route) => route?.type === 'search' && typeof route.text === 'string' ? searchRoute(route.text) : route)
      : [{ type: 'start' }];
    const index = Number.isInteger(history.index) ? Math.min(Math.max(history.index, 0), entries.length - 1) : 0;
    return { id, entries, index };
  }

  function restoreTabs(saved) {
    const tabs = [];
    if (Array.isArray(saved.tabs)) {
      for (const entry of saved.tabs) {
        if (Number.isSafeInteger(entry?.id) && entry.id > 0 && !tabs.some(({ id }) => id === entry.id)) {
          tabs.push(tabWithHistory(entry.id, entry));
        }
      }
    }
    if (!tabs.length) tabs.push(tabWithHistory(1, saved));
    const activeId = tabs.some(({ id }) => id === saved.activeId) ? saved.activeId : tabs[0].id;
    const lastId = tabs.reduce((max, { id }) => Math.max(max, id), 0);
    const nextId = Number.isSafeInteger(saved.nextId) && saved.nextId > lastId ? saved.nextId : lastId + 1;
    const bookmarks = new Set(Array.isArray(saved.bookmarks) ? saved.bookmarks.filter((id) => browserPages.has(id)) : []);
    return { tabs, activeId, nextId, bookmarks: [...bookmarks] };
  }

  function activeTab() {
    return browserState.tabs.find(({ id }) => id === browserState.activeId);
  }

  function addTab() {
    const previousPositions = tabPositions();
    setTabsOverview(false);
    const tab = tabWithHistory(browserState.nextId++);
    browserState.tabs.push(tab);
    browserState.activeId = tab.id;
    renderBrowser();
    animateTabReflow(previousPositions);
    tabsList.querySelector('.browser-tab-item.active')?.classList.add('browser-tab-enter');
    browserBody.querySelector('.browser-start-search input')?.focus({ preventScroll: true });
  }

  function closeTab(id) {
    const index = browserState.tabs.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    const previousPositions = tabPositions();
    const closing = previousPositions && tabsList.querySelector(`[data-tab-id="${id}"]`);
    const closingBounds = closing?.getBoundingClientRect();
    const closingCopy = closing?.cloneNode(true);
    const wasActive = browserState.activeId === id;
    browserState.tabs.splice(index, 1);
    if (!browserState.tabs.length) {
      addTab();
      return;
    }
    if (wasActive) {
      browserState.activeId = browserState.tabs[Math.min(index, browserState.tabs.length - 1)].id;
      renderBrowser();
      tabsList.querySelector('.browser-tab-item.active')?.classList.add('browser-tab-select');
    } else {
      renderTabs();
      saveState(browserStorageKey, browserState);
    }
    if (closingCopy) {
      closingCopy.classList.add('browser-tab-exit');
      closingCopy.inert = true;
      const stripBounds = tabsList.getBoundingClientRect();
      closingCopy.style.left = (closingBounds.left - stripBounds.left) + 'px';
      closingCopy.style.width = closingBounds.width + 'px';
      closingCopy.addEventListener('animationend', () => closingCopy.remove(), { once: true });
      closingCopy.addEventListener('animationcancel', () => closingCopy.remove(), { once: true });
      tabsList.append(closingCopy);
    }
    animateTabReflow(previousPositions);
    const focusList = tabsOverview.hidden ? tabsList : tabsOverview;
    focusList.querySelector('[aria-pressed="true"]')?.focus();
  }

  function tabTitle(tab) {
    const route = tab.entries[tab.index];
    if (route?.type === 'page') return displayMkClue(browserPages.get(route.id)?.title ?? '起始页');
    if (route?.type === 'search' || route?.type === 'missing') return route.text;
    return '起始页';
  }

  function browserTabMotion() {
    return !matchMedia('(prefers-reduced-motion: reduce)').matches
      && !document.documentElement.classList.contains('game-reduce-motion');
  }

  function tabPositions() {
    if (!browserTabMotion()) return null;
    return new Map([...tabsList.querySelectorAll('[data-tab-id]:not(.browser-tab-exit)')]
      .map((item) => [item.dataset.tabId, item.getBoundingClientRect().left]));
  }

  function animateTabReflow(previousPositions) {
    if (!previousPositions) return;
    for (const item of tabsList.querySelectorAll('[data-tab-id]:not(.browser-tab-exit)')) {
      const before = previousPositions.get(item.dataset.tabId);
      if (before === undefined) continue;
      const shift = before - item.getBoundingClientRect().left;
      if (Math.abs(shift) < 1) continue;
      item.animate([{ transform: `translateX(${shift}px)` }, { transform: 'none' }],
        { duration: 175, easing: 'cubic-bezier(.2, .72, .28, 1)' });
    }
  }

  function tabCapacity() {
    const style = getComputedStyle(browserTabs);
    const gap = parseFloat(style.columnGap);
    const tabWidth = parseFloat(style.getPropertyValue('--browser-tab-min'));
    const controlWidth = parseFloat(style.getPropertyValue('--browser-tab-control-width'));
    const available = browserTabs.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const capacity = Math.floor((available - controlWidth) / (tabWidth + gap));
    if (browserState.tabs.length <= capacity) return capacity;
    return Math.max(1, Math.floor((available - 2 * controlWidth - gap) / (tabWidth + gap)));
  }

  function setTabsOverview(open) {
    tabsOverview.hidden = !open;
    overviewToggle.setAttribute('aria-expanded', String(open));
    if (open) tabsOverview.replaceChildren(...browserState.tabs.map(renderTab));
  }

  function renderTab(tab) {
    const active = tab.id === browserState.activeId;
    const item = make('div', 'browser-tab-item');
    item.dataset.tabId = String(tab.id);
    item.classList.toggle('active', active);
    const title = tabTitle(tab);
    const pick = button('browser-tab-pick', '', () => {
      const changed = browserState.activeId !== tab.id;
      setTabsOverview(false);
      if (changed) {
        browserState.activeId = tab.id;
        renderBrowser();
        tabsList.querySelector('.browser-tab-item.active')?.classList.add('browser-tab-select');
      }
      tabsList.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    });
    pick.append(make('span', 'browser-tab-title', title));
    pick.title = title;
    pick.setAttribute('aria-pressed', String(active));
    const close = appButton('browser-tab-close', '关闭标签页：' + title, 'close', () => closeTab(tab.id));
    item.append(pick, close);
    return item;
  }

  function renderTabs() {
    const focusWasInStrip = tabsList.contains(document.activeElement);
    const focusWasInOverview = tabsOverview.contains(document.activeElement) || document.activeElement === overviewToggle;
    visibleTabCount = tabCapacity();
    const overflow = browserState.tabs.length > visibleTabCount;
    const activeIndex = browserState.tabs.findIndex(({ id }) => id === browserState.activeId);
    const earliestStart = Math.max(0, activeIndex - visibleTabCount + 1);
    const latestStart = Math.min(activeIndex, Math.max(0, browserState.tabs.length - visibleTabCount));
    firstVisibleTab = Math.min(latestStart, Math.max(earliestStart, firstVisibleTab));
    tabsList.replaceChildren(...browserState.tabs.slice(firstVisibleTab, firstVisibleTab + visibleTabCount).map(renderTab));
    overviewToggle.hidden = !overflow;
    setTabsOverview(overflow && !tabsOverview.hidden);
    if (focusWasInStrip || (!overflow && focusWasInOverview)) {
      tabsList.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    } else if (focusWasInOverview && !tabsOverview.hidden && document.activeElement !== overviewToggle) {
      tabsOverview.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  }

  function canonicalAddress(value) {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
      return url.host.toLowerCase() + url.pathname.replace(/\/$/, '') + url.search;
    } catch {
      return null;
    }
  }

  function submitAddress() {
    openAddress(address.value);
  }

  function openAddress(value) {
    const text = value.trim();
    if (!text) {
      navigate({ type: 'start' });
      return;
    }
    if (/^https?:\/\/|^[^\s/]+\.[^\s/]+/i.test(text)) {
      const key = canonicalAddress(text);
      const page = key && GAME_BROWSER_CONTENT.pages.find((item) => canonicalAddress(item.address) === key);
      navigate(page ? { type: 'page', id: page.id } : { type: 'missing', text });
      return;
    }
    const route = searchRoute(text);
    const knownMk = hasSearchedMk();
    recordMindflowRoutes([route]);
    if (!knownMk && hasSearchedMk()) {
      renderBookmarks();
      window.dispatchEvent(new Event('game:mk-searched'));
    }
    navigate(route);
    if (route.id === 'carrot-gaze') Achievements.unlock('carrot');
  }

  function searchRule(text) {
    const keyword = normalize(text);
    return GAME_BROWSER_CONTENT.searches.find(({ keywords }) => keywords.some((key) => normalize(key) === keyword));
  }

  function searchRoute(text) {
    const directPage = searchRule(text)?.directPage;
    return directPage ? { type: 'page', id: directPage } : { type: 'search', text };
  }

  function navigate(next) {
    const browserHistory = activeTab();
    const active = browserHistory.entries[browserHistory.index];
    if (JSON.stringify(active) !== JSON.stringify(next)) {
      browserHistory.entries.splice(browserHistory.index + 1, Infinity, next);
      if (browserHistory.entries.length > 80) browserHistory.entries.shift();
      browserHistory.index = browserHistory.entries.length - 1;
    }
    renderBrowser();
  }

  function travel(delta) {
    const browserHistory = activeTab();
    const next = browserHistory.index + delta;
    if (next < 0 || next >= browserHistory.entries.length) return;
    browserHistory.index = next;
    renderBrowser();
  }

  function visit(page) {
    navigate({ type: 'page', id: page.id });
  }

  function syncFavorite(page) {
    const saved = Boolean(page && browserState.bookmarks.includes(page.id));
    const label = saved ? '取消收藏此网页' : '收藏此网页';
    favorite.disabled = !page;
    favorite.title = label;
    favorite.setAttribute('aria-label', label);
    favorite.setAttribute('aria-pressed', String(saved));
  }

  function updateBookmark(page, saved) {
    browserState.bookmarks = browserState.bookmarks.filter((id) => id !== page.id);
    if (saved) browserState.bookmarks.push(page.id);
    const tab = activeTab();
    syncFavorite(browserPages.get(tab.entries[tab.index]?.id));
    renderBookmarks();
    saveState(browserStorageKey, browserState);
  }

  function toggleFavorite() {
    const tab = activeTab();
    const route = tab.entries[tab.index];
    const page = route?.type === 'page' && browserPages.get(route.id);
    if (page) updateBookmark(page, !browserState.bookmarks.includes(page.id));
  }

  function renderBookmarks() {
    const items = browserState.bookmarks.map((id, index) => {
      const page = browserPages.get(id);
      const item = make('li', 'browser-bookmark');
      const link = pageLink(page, 'browser-bookmark-link');
      link.title = displayMkClue(page.searchTitle ?? page.title);
      const remove = appButton('browser-bookmark-remove', '移除收藏：' + link.title, 'close', () => {
        updateBookmark(page, false);
        const remaining = bookmarkList.querySelectorAll('.browser-bookmark-remove');
        (remaining[Math.min(index, remaining.length - 1)] ?? sidebarToggle).focus();
      });
      item.append(link, remove);
      return item;
    });
    bookmarkList.replaceChildren(...items);
    bookmarkEmpty.hidden = items.length > 0;
  }

  function pageLink(page, className = 'browser-link', onOpen) {
    const title = displayMkClue(page.searchTitle ?? page.title);
    if (page.externalUrl) {
      const link = make('a', className, title);
      link.href = page.externalUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      return link;
    }
    return button(className, title, () => {
      visit(page);
      onOpen?.();
    });
  }

  const startDateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long', timeZone: gameTimeZone });

  function updateStartClock() {
    const time = browserBody.querySelector('.browser-start-time');
    if (!time) return;
    const now = gameDate();
    time.dateTime = now.toISOString();
    time.textContent = gameHourFormat.format(now);
    browserBody.querySelector('.browser-start-date').textContent = startDateFormat.format(now);
  }

  function renderStart() {
    const content = make('section', 'browser-start');
    content.setAttribute('aria-label', '起始页');
    const center = make('div', 'browser-start-center');
    const time = make('time', 'browser-start-time');
    const date = make('p', 'browser-start-date');
    const quickSearch = make('form', 'browser-start-search');
    const field = make('input', '');
    field.type = 'search';
    field.autocomplete = 'off';
    field.placeholder = '搜索或输入网址';
    field.setAttribute('aria-label', '在起始页搜索');
    const submit = make('button', 'browser-start-submit');
    submit.type = 'submit';
    submit.setAttribute('aria-label', '搜索');
    const glass = make('span', 'browser-search-glass');
    glass.setAttribute('aria-hidden', 'true');
    submit.append(glass);
    quickSearch.append(field, submit);
    quickSearch.addEventListener('submit', (event) => {
      event.preventDefault();
      if (field.value.trim()) openAddress(field.value);
    });
    center.append(time, date, quickSearch);
    content.append(center);
    return content;
  }

  setInterval(updateStartClock, 1000);

  const browserDateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'UTC' });

  function browserDate(date) {
    const time = make('time', '', browserDateFormat.format(new Date(date)));
    time.dateTime = date;
    return time;
  }

  const searchExcerptLimit = 90;
  const sentenceSegments = new Intl.Segmenter('zh-CN', { granularity: 'sentence' });

  function searchExcerpt(page) {
    const provided = page.cachedExcerpt ?? page.description;
    if (provided !== undefined) return provided;
    if (!page.view) return page.body?.[0] ?? '';
    const excerpt = byId('browser-template-' + page.view).content.querySelector('[data-search-excerpt]');
    const blocks = excerpt.querySelectorAll('p');
    const text = (blocks.length ? [...blocks].map((block) => block.textContent.trim()).join(' ') : excerpt.textContent).trim();
    return Array.from(sentenceSegments.segment(text), ({ segment }) => segment).slice(0, 3).join('').trim();
  }

  function renderSearch(text) {
    const content = make('section', 'browser-page browser-results');
    const rule = searchRule(text);
    content.append(make('h1', '', '搜索结果'));
    const pages = (rule?.results ?? []).map((id) => browserPages.get(id)).filter(Boolean);
    if (!pages.length) {
      content.append(make('p', 'browser-muted', '未找到与「' + text + '」相关的页面。'));
    }
    for (const page of pages) {
      const result = make('article', 'browser-result');
      const heading = make('h2', '');
      heading.append(pageLink(page, 'browser-link', page.onSearchOpen));
      const summary = make('p', '');
      if (page.snippetDate) summary.append(browserDate(page.snippetDate), ' — ');
      const keyword = rule.highlight;
      const characters = Array.from(searchExcerpt(page));
      const excerpt = characters.length > searchExcerptLimit
        ? characters.slice(0, searchExcerptLimit).join('').trimEnd().replace(/[.…]+$/, '') + '……'
        : characters.join('');
      const parts = keyword ? excerpt.split(keyword) : [excerpt];
      for (const [index, part] of parts.entries()) {
        if (index > 0) summary.append(make('strong', '', keyword));
        summary.append(part);
      }
      result.append(make('p', 'browser-result-domain', page.address), heading, summary);
      content.append(result);
    }
    return content;
  }

  function renderPage(page) {
    if (page.ermian) return renderErmian(page, visit, renderBrowser);
    if (page.style) return renderStoryBrowserPage(page, browserDate);
    if (page.view) {
      const view = byId('browser-template-' + page.view).content.cloneNode(true);
      if (MK_BROWSER_PAGES.includes(page) && !hasSearchedMk()) {
        const textNodes = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
        while (textNodes.nextNode()) {
          textNodes.currentNode.nodeValue = displayMkClue(textNodes.currentNode.nodeValue);
        }
      }
      return view;
    }
    const content = make('article', 'browser-page browser-article');
    const meta = make('p', 'browser-article-site', page.site);
    const title = make('h1', '', page.title);
    if (page.snippetDate) meta.append(' · ', browserDate(page.snippetDate));
    content.append(meta, title);
    if (page.coverImage) content.append(renderBrowserCover(page.coverImage));
    const lines = page.body ?? [page.description];
    content.append(...lines.map((line) => make('p', 'browser-article-line', line)));
    if (page.externalUrl) {
      const link = make('a', 'browser-link', '进入《' + page.title + '》');
      link.href = page.externalUrl;
      link.target = '_blank';
      link.rel = 'noopener';
      content.append(link);
    }
    const links = (page.links ?? []).map((id) => browserPages.get(id)).filter(Boolean);
    if (links.length) {
      const nav = make('nav', 'browser-page-links');
      nav.setAttribute('aria-label', '站点链接');
      nav.append(...links.map((linked) => pageLink(linked)));
      content.append(nav);
    }
    return content;
  }

  function renderBrowser() {
    cancelDiaryReading();
    overlayHost.replaceChildren();
    browserBody.inert = false;
    const browserHistory = activeTab();
    const route = browserHistory.entries[browserHistory.index] ?? { type: 'start' };
    const page = route.type === 'page' ? browserPages.get(route.id) : undefined;
    let content;
    if (page) {
      content = JIHE_UNIVERSITY_PAGES.includes(page)
        ? renderJiheUniversity(page, (linked) => {
          visit(linked);
          browserBody.querySelector('.university h1')?.focus({ preventScroll: true });
        }, (layer) => {
          overlayHost.append(layer);
          return (blocked) => { if (layer.isConnected) browserBody.inert = blocked; };
        })
        : renderPage(page);
      address.value = page.address;
    } else if (route.type === 'search') {
      content = renderSearch(route.text);
      address.value = route.text;
    } else if (route.type === 'missing') {
      content = make('section', 'browser-page browser-unavailable');
      content.append(make('h1', '', '无法打开网页'), make('p', 'browser-muted', '找不到此站点：' + route.text));
      address.value = route.text;
    } else {
      content = renderStart();
      address.value = '';
    }
    syncFavorite(page);
    back.disabled = browserHistory.index === 0;
    forward.disabled = browserHistory.index >= browserHistory.entries.length - 1;
    browserBody.replaceChildren(content);
    updateStartClock();
    browserBody.scrollTo({ top: 0, behavior: 'instant' });
    renderTabs();
    saveState(browserStorageKey, browserState);
    notifyVisiblePage();
  }

  function recordMindflowRoutes(routes) {
    const discoveries = new Set(Array.isArray(desk.mindflowDiscoveries) ? desk.mindflowDiscoveries : []);
    const before = discoveries.size;
    for (const route of routes) {
      if (route?.type === 'search') {
        const rule = GAME_BROWSER_CONTENT.searches.find(({ keywords }) =>
          keywords.some(keyword => normalize(keyword) === normalize(route.text)));
        if (rule?.results.includes('mk-workgroup')) discoveries.add('mk-search');
        if (rule?.results.includes('yunting-news')) discoveries.add('hotel-search');
        if (rule?.results.includes('fangtong-ledger')) discoveries.add('fangtong-search');
        if (rule?.results.includes('boluo-founder')) discoveries.add('boluo-search');
      }
      if (route?.type === 'page' && ['jihe', 'yunting-news', 'zhou-ping-profile',
        'fangtong-ledger'].includes(route.id)) {
        discoveries.add(route.id);
      }
    }
    if (discoveries.size === before) return;
    desk.mindflowDiscoveries = [...discoveries];
    saveDesk();
  }

  function notifyVisiblePage() {
    if (browserPanel.hidden) return;
    const tab = activeTab();
    const route = tab.entries[tab.index];
    if (lastVisibleRoute === route) return;
    lastVisibleRoute = route;
    recordMindflowRoutes([route]);
    const hook = route?.type === 'page' && browserPages.get(route.id)?.onRead;
    if (hook && typeof window[hook] === 'function') window[hook]();
  }

  new MutationObserver(notifyVisiblePage).observe(browserPanel, {
    attributes: true, attributeFilter: ['hidden'],
  });

  window.addEventListener('keydown', (event) => {
    if (frontWindow?.dataset.window !== 'browser' || browserRoot.closest('[hidden]') || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
    const key = event.key.toLowerCase();
    if (key === 't') {
      event.preventDefault();
      addTab();
    } else if (key === 'w') {
      event.preventDefault();
      closeTab(browserState.activeId);
    } else if (key === 'l') {
      event.preventDefault();
      address.focus();
      address.select();
    }
  });
  renderBookmarks();
  recordMindflowRoutes(browserState.tabs.flatMap(({ entries }) => entries));
  renderBrowser();

  const chatRoot = byId('chat-view');
  const chatStorageKey = 'yubao:chat:v1';
  const threads = new Map(GAME_CHAT_CONTENT.map((thread) => [thread.key, thread]));
  const cameraThread = threads.get('maomi');
  const cameraStory = cameraThread.cameraReaction;
  const savedChat = readState(chatStorageKey, null);
  const chatState = restoreChat(savedChat);
  if (savedChat) saveState(chatStorageKey, chatState);
  if (chatState[cameraStory.stageKey] > 0 && !desk.cameraRingingFinished) {
    desk.cameraRingingFinished = true;
    saveDesk();
  }
  window.hasCompletedIntroChat = (key) => {
    const story = threads.get(key)?.story;
    return !!story && chatState[story.stageKey] === story.steps.length;
  };
  window.hasCompletedYangChat = () => chatState.yangStage === threads.get('yang').story.steps.length;
  window.getZhouChatProgress = () => ({
    added: isContact(threads.get('zhou-ping')),
    completed: chatState.zhouStage === threads.get('zhou-ping').story.steps.length,
  });
  const savedThread = threads.get(chatState.selected);
  let selected = savedThread && hasVisibleConversation(savedThread)
    ? savedThread : GAME_CHAT_CONTENT.find(hasVisibleConversation);
  let shownOnMobile = false;
  const replyDrafts = new Map();
  const incomingTimers = new Map();
  const chatPanel = chatRoot.closest('.window');
  let readyForChat = false;
  let reminderTimer;
  let replyTypingFrame;
  let replyRevealTimer;
  let replyLayoutTimer;
  let pinReplyLayout = false;
  let cameraScenePlaying = false;
  let cameraDraft;
  let finishCameraIntro;

  const chatsPane = make('div', 'chat-workspace chat-conversations');
  const chatSidebar = make('aside', 'chat-sidebar');
  const chatList = make('div', 'chat-list');
  chatList.setAttribute('aria-label', '会话');
  const searchBar = make('div', 'chat-search-bar');
  const searchField = make('label', 'chat-search-field');
  const chatSearch = make('input', 'chat-search');
  chatSearch.type = 'search';
  chatSearch.placeholder = '搜索聊天记录';
  chatSearch.autocomplete = 'off';
  chatSearch.setAttribute('aria-label', '搜索聊天记录');
  searchField.append(chatIcon('search'), chatSearch);
  const addFriend = chatButton('chat-add', '添加好友', 'plus', () => showAddFriend());
  addFriend.setAttribute('aria-haspopup', 'dialog');
  addFriend.setAttribute('aria-controls', 'chat-add-dialog');
  searchBar.append(searchField, addFriend);
  chatSidebar.append(searchBar, chatList);

  const chatMain = make('section', 'chat-main');
  const chatHeader = make('header', 'chat-header');
  const chatTitle = make('h1', '');
  chatTitle.tabIndex = -1;
  const chatBack = chatButton('chat-back', '返回会话', 'chevron-left', () => {
    shownOnMobile = false;
    updateChatMode();
    chatSearch.focus();
  });
  const typingStatus = make('span', 'chat-typing-status');
  typingStatus.setAttribute('role', 'status');
  chatHeader.append(chatBack, chatTitle, typingStatus);
  const chatLog = make('div', 'chat-log');
  chatLog.setAttribute('role', 'log');
  chatLog.setAttribute('aria-label', '聊天记录');
  chatLog.tabIndex = 0;
  let logVisible = false;
  new ResizeObserver(([entry]) => {
    const visible = entry.contentRect.height > 0;
    if (visible && !logVisible) scrollConversation();
    else if (visible && pinReplyLayout) chatLog.scrollTop = chatLog.scrollHeight;
    logVisible = visible;
  }).observe(chatLog);
  for (const event of ['wheel', 'touchstart', 'keydown']) {
    chatLog.addEventListener(event, () => { pinReplyLayout = false; });
  }
  const composer = make('form', 'chat-composer');
  const composeField = make('div', 'chat-compose-field');
  const composeInput = make('textarea', 'chat-compose-input');
  composeInput.readOnly = true;
  composeInput.rows = 2;
  composeInput.setAttribute('aria-label', '回复内容');
  composeInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing && !event.shiftKey) {
      event.preventDefault();
      composer.requestSubmit();
    }
    if (event.key === 'Escape' && !changeReply.hidden) {
      event.preventDefault();
      changeReply.click();
    }
  });
  let renderedChoices;
  let renderedUnlocks;
  const replyOptions = make('div', 'chat-reply-options');
  replyOptions.setAttribute('role', 'group');
  replyOptions.setAttribute('aria-label', '预设回复');
  const replyOptionsRegion = make('div', 'chat-reply-region');
  replyOptionsRegion.inert = true;
  replyOptionsRegion.append(replyOptions);
  const sendReply = make('button', 'chat-send', '发送');
  sendReply.type = 'submit';
  const changeReply = button('chat-change-reply', '换一句', () => {
    replyDrafts.delete(replyDraftKey(selected));
    updateReplyPreview();
    replyOptions.scrollTop = 0;
    replyOptions.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  });
  const composeActions = make('div', 'chat-compose-actions');
  composeActions.append(changeReply, sendReply);
  composeField.append(composeInput, composeActions);
  composer.append(replyOptionsRegion, composeField);
  composer.addEventListener('submit', (event) => {
    event.preventDefault();
    const draft = replyDrafts.get(replyDraftKey(selected));
    if (draft && !sendReply.disabled) submitReply(draft.index);
  });
  chatMain.append(chatHeader, chatLog, composer);
  chatsPane.append(chatSidebar, chatMain);

  const addOverlay = make('div', 'chat-add-overlay');
  addOverlay.hidden = true;
  const addDialog = make('section', 'chat-add-dialog');
  addDialog.id = 'chat-add-dialog';
  addDialog.setAttribute('role', 'dialog');
  const addTitle = make('h2', '', '添加好友');
  addTitle.id = 'chat-add-title';
  addDialog.setAttribute('aria-labelledby', addTitle.id);
  const addSearch = make('input', 'chat-search');
  addSearch.type = 'search';
  addSearch.placeholder = '输入完整微聊号';
  addSearch.autocomplete = 'off';
  addSearch.setAttribute('aria-label', '微聊号');
  addSearch.spellcheck = false;
  const addForm = make('form', 'chat-add-form');
  const searchFriend = make('button', 'chat-send', '搜索');
  searchFriend.type = 'submit';
  addForm.append(addSearch, searchFriend);
  addForm.addEventListener('submit', (event) => {
    event.preventDefault();
    renderFriendSearch();
  });
  addSearch.addEventListener('input', resetFriendSearch);

  const addList = make('div', 'chat-add-results');
  addList.setAttribute('aria-live', 'polite');
  const friendSearch = make('div', '');
  friendSearch.append(addForm, addList);
  const friendVerification = make('div', '');
  friendVerification.hidden = true;
  const cancelAdd = button('chat-cancel-add', '取消', dismissAddStep);
  const addHeader = make('header', 'chat-add-header');
  addHeader.append(addTitle, cancelAdd);
  addDialog.append(addHeader, friendSearch, friendVerification);
  addOverlay.append(addDialog);
  chatRoot.append(chatsPane, addOverlay);
  addOverlay.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    dismissAddStep();
  });

  const reminderRegion = document.getElementById('chat-reminders');

  function restoreChat(saved) {
    const state = { selected: null, changes: {}, choices: {}, last: {}, addedFriends: [], unreadCounts: {}, pending: {}, xuStage: 0, chenStage: 0, chenHelpStage: 0, xuDinnerStage: 0, chenDinnerAgreed: false };
    state.yangStage = 0;
    state.zhouStage = 0;
    state.yangDialogueUpdated = true;
    state.xuCameraDialogueUpdated = true;
    state.xuDinnerAfterCamera = saved?.xuDinnerAfterCamera === true;
    const cameraStage = saved?.[cameraStory.stageKey];
    state[cameraStory.stageKey] = Number.isInteger(cameraStage) && cameraStage >= 0 && cameraStage <= cameraStory.steps.length
      ? cameraStage : 0;
    if (!saved) return state;
    const { selected, changes, choices, last, addedFriends, unread, unreadCounts, pending } = saved;
    const restorePending = (key) => {
      const queued = pending?.[key];
      if (queued && typeof queued.text === 'string' && Number.isFinite(queued.starts) && Number.isFinite(queued.due)) {
        state.pending[key] = queued;
      }
    };
    restorePending(cameraStory.stageKey);
    const obsoleteStories = new Set();
    for (const profile of GAME_CHAT_CONTENT) {
      if (!profile.story) continue;
      const { stageKey, steps } = profile.story;
      const stage = stageKey === 'yangStage' && !saved.yangDialogueUpdated && saved[stageKey] > 5
        ? saved[stageKey] - 1 : saved[stageKey];
      if (Number.isInteger(stage) && stage >= 0 && stage <= steps.length) state[stageKey] = stage;
      else obsoleteStories.add(profile.key);
      const followup = profile.followup;
      if (followup) {
        const step = saved[followup.stageKey];
        if (Number.isInteger(step) && step >= 0 && step <= followup.steps.length) state[followup.stageKey] = step;
      }
    }
    if (Array.isArray(addedFriends)) {
      state.addedFriends = GAME_CHAT_CONTENT.filter((profile) => profile.availableToAdd && addedFriends.includes(profile.key))
        .map((profile) => profile.key);
    }
    const contacts = GAME_CHAT_CONTENT.filter((profile) => !profile.availableToAdd || state.addedFriends.includes(profile.key));
    const keys = new Set(contacts.map((profile) => profile.key));
    if (keys.has(selected)) state.selected = selected;
    for (const key of keys) {
      if (obsoleteStories.has(key)) continue;
      // Older saves only recorded whether a conversation was unread.
      const count = unreadCounts?.[key] ?? (Array.isArray(unread) && unread.includes(key) ? 1 : 0);
      if (Number.isSafeInteger(count) && count > 0) state.unreadCounts[key] = count;
      if (Array.isArray(changes?.[key])) state.changes[key] = changes[key];
      if (Number.isFinite(last?.[key])) state.last[key] = last[key];
      restorePending(key);
      const choice = choices?.[key];
      // Existing playthroughs may have used the third reply.
      if (Number.isInteger(choice) && choice >= 0 && choice < 3) state.choices[key] = choice;
    }
    state.chenDinnerAgreed = saved.chenDinnerAgreed === true || (state.chenStage >= 7
      && (state.changes.book ?? []).some((message) => message.from === 'self' && message.text === '好啊'));
    if (!saved.xuCameraDialogueUpdated && state[cameraStory.stageKey] > 0) {
      const { stageKey, steps } = cameraStory;
      state[stageKey] = Math.min(state[stageKey], 2);
      const earlierReply = '我刚看完那段监控。许葵，我有点怕。';
      const revisedLines = new Map([
        ['许葵，你现在在吗？', steps[0]],
        ['在。怎么了？', steps[1]],
      ]);
      const messages = state.changes.maomi ?? [];
      const removed = messages.find((message) => message.storyKey === stageKey && message.text === earlierReply);
      state.changes.maomi = messages.filter((message) => message !== removed)
        .map((message) => message.storyKey === stageKey
          ? { ...message, text: revisedLines.get(message.text) ?? message.text } : message);
      if (removed?.at !== undefined && removed.at === state.last.maomi) {
        const last = state.changes.maomi.at(-1)?.at;
        if (last === undefined) delete state.last.maomi;
        else state.last.maomi = last;
      }
    }
    if (!saved.yangDialogueUpdated) {
      const removedLine = '虽然说找到…了，但是对外还是声称的失踪啊';
      const revisedLines = new Map([
        ['你父亲…那件事后我们好久没联系过了吧', '你父亲失踪后我们好久没联系过了吧'],
        ['你最近还好吗？', '最近还好吗？'],
      ]);
      if (state.changes.yang) {
        state.changes.yang = state.changes.yang
          .filter(({ text }) => text !== removedLine)
          .map((message) => ({ ...message, text: revisedLines.get(message.text) ?? message.text }));
      }
      const pendingYang = state.pending.yang;
      if (pendingYang?.text === removedLine) delete state.pending.yang;
      else if (pendingYang) state.pending.yang = {
        ...pendingYang,
        text: revisedLines.get(pendingYang.text) ?? pendingYang.text,
        nextStage: pendingYang.nextStage > 5 ? pendingYang.nextStage - 1 : pendingYang.nextStage,
      };
    }
    return state;
  }

  function isContact(profile) {
    if (profile.story?.afterStoryMail && !chatState[profile.story.stageKey]) return false;
    return !profile.availableToAdd || chatState.addedFriends.includes(profile.key);
  }

  function showAddFriend() {
    showFriendSearch();
    addSearch.value = '';
    resetFriendSearch();
    addOverlay.hidden = false;
    addSearch.focus();
    chatsPane.inert = true;
  }

  function showFriendSearch() {
    friendVerification.hidden = true;
    friendVerification.replaceChildren();
    friendSearch.hidden = false;
    addTitle.textContent = '添加好友';
    cancelAdd.textContent = '取消';
  }

  function dismissAddStep() {
    if (friendVerification.hidden) {
      hideAddFriend({ restoreFocus: true });
      return;
    }
    showFriendSearch();
    (addList.querySelector('button') ?? addSearch).focus({ preventScroll: true });
  }

  function hideAddFriend({ restoreFocus = false } = {}) {
    chatsPane.inert = false;
    addOverlay.hidden = true;
    if (restoreFocus) addFriend.focus({ preventScroll: true });
  }

  function resetFriendSearch() {
    searchFriend.disabled = !addSearch.value.trim();
    addList.replaceChildren();
  }

  function renderFriendSearch() {
    const query = normalize(addSearch.value);
    if (!query) return;
    const profile = GAME_CHAT_CONTENT.find((entry) => entry.availableToAdd && entry.handle && normalize(entry.handle) === query);
    if (!profile) {
      addList.replaceChildren(make('p', 'chat-search-empty', '未找到这个微聊号'));
      return;
    }
    const row = make('div', 'chat-add-friend');
    const description = make('div', 'chat-friend-details');
    description.append(make('strong', '', profile.name), make('span', '', profile.handle));
    const added = isContact(profile);
    const action = button('chat-send', added ? '发消息' : '添加', () => {
      if (!isContact(profile) && profile.verification) {
        renderFriendVerification(profile);
        return;
      }
      finishAddingFriend(profile);
    });
    action.setAttribute('aria-label', (added ? '发消息给' : '添加') + profile.name);
    row.append(avatar(profile), description, action);
    addList.replaceChildren(row);
  }

  function finishAddingFriend(profile) {
    if (!isContact(profile)) chatState.addedFriends.push(profile.key);
    hideAddFriend();
    chatSearch.value = '';
    openConversation(profile);
    if (profile.key === 'zhou-ping') window.dispatchEvent(new Event('game:zhou-chat-change'));
  }

  function renderFriendVerification(profile, step = 0) {
    const { question, answer, inputMode } = profile.verification[step];
    const isLastQuestion = step === profile.verification.length - 1;
    const form = make('form', 'chat-friend-verification');
    const label = make('label', '', question);
    const input = make('input', 'chat-search');
    input.type = 'text';
    input.placeholder = inputMode === 'numeric' ? '输入八位数字' : '输入验证答案';
    input.required = true;
    input.autocomplete = 'off';
    input.spellcheck = false;
    if (inputMode) input.inputMode = inputMode;
    label.append(input);
    const status = make('p', 'chat-verification-status');
    status.setAttribute('role', 'status');
    const submit = make('button', 'chat-send', isLastQuestion ? '验证' : '继续');
    submit.type = 'submit';
    form.append(label, status, submit);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (normalize(input.value) !== answer) {
        status.textContent = '验证失败';
        input.focus();
        return;
      }
      if (isLastQuestion) finishAddingFriend(profile);
      else renderFriendVerification(profile, step + 1);
    });
    addTitle.textContent = `好友验证（${step + 1}/${profile.verification.length}）`;
    cancelAdd.textContent = '返回';
    friendSearch.hidden = true;
    friendVerification.replaceChildren(form);
    friendVerification.hidden = false;
    input.focus({ preventScroll: true });
  }

  function chatIcon(icon) {
    return makeUiIcon(icon, 'chat-icon');
  }

  function chatButton(className, label, icon, action) {
    const control = button(className, '', action);
    control.title = label;
    control.setAttribute('aria-label', label);
    control.append(chatIcon(icon));
    return control;
  }

  function hasVisibleConversation(profile) {
    return isContact(profile) && (profile.key !== 'book' || allMessages(profile).length > 0);
  }

  function openConversation(thread, messageIndex) {
    selected = thread;
    shownOnMobile = true;
    chatState.selected = thread.key;
    markChatRead(thread.key);
    saveState(chatStorageKey, chatState);
    renderThreads();
    renderConversation(messageIndex);
    chatTitle.focus({ preventScroll: true });
  }

  function allMessages(thread) {
    return [...thread.messages, ...(chatState.changes[thread.key] ?? [])];
  }

  function avatar(profile) {
    const tile = make('span', 'chat-avatar', profile.icon);
    tile.dataset.tint = profile.tint;
    tile.setAttribute('aria-hidden', 'true');
    if (!profile.avatar) return tile;
    const photo = make('img', 'chat-avatar-image');
    photo.alt = '';
    photo.addEventListener('error', () => photo.remove(), { once: true });
    setGameAvatar(photo, profile.avatar);
    tile.append(photo);
    return tile;
  }

  function updateChatMode() {
    chatRoot.classList.toggle('chat-in-thread', shownOnMobile);
  }

  function personRow(profile, action, hint) {
    const item = button('chat-thread', '', action);
    const copy = make('span', 'chat-thread-copy');
    copy.append(make('span', 'chat-thread-name', profile.name));
    if (hint) copy.append(make('span', 'chat-thread-preview', hint));
    item.append(avatar(profile), copy);
    return item;
  }

  function renderSearchResults(query) {
    const nameMatches = GAME_CHAT_CONTENT.filter((profile) =>
      hasVisibleConversation(profile) && normalize(profile.name).includes(query));
    const people = nameMatches.map((profile) => personRow(profile, () => openConversation(profile)));
    const records = [];
    for (const thread of GAME_CHAT_CONTENT.filter(hasVisibleConversation)) {
      for (const [index, message] of [...allMessages(thread).entries()].reverse()) {
        const visibleText = displayMkClue(message.text);
        if (!normalize(visibleText).includes(query)) continue;
        const item = personRow(thread, () => openConversation(thread, index), visibleText);
        item.querySelector('.chat-thread-copy').append(make('span', 'chat-thread-time', messageTime(message)));
        records.push(item);
      }
    }
    const results = [];
    if (people.length) results.push(make('h2', 'chat-result-heading', '会话'), ...people);
    if (records.length) results.push(make('h2', 'chat-result-heading', '聊天记录'), ...records);
    if (!results.length) results.push(make('p', 'chat-search-empty', '没有找到匹配结果'));
    chatList.replaceChildren(...results);
  }

  function renderThreads() {
    const query = normalize(chatSearch.value);
    if (query) {
      renderSearchResults(query);
      return;
    }
    const ordered = GAME_CHAT_CONTENT.filter(hasVisibleConversation)
      .sort((first, second) => (chatState.last[second.key] ?? 0) - (chatState.last[first.key] ?? 0));
    const focusedKey = document.activeElement?.dataset.chatThread;
    chatList.replaceChildren(...ordered.map((thread) => {
      const latest = allMessages(thread).at(-1);
      const item = button('chat-thread', '', () => openConversation(thread));
      item.dataset.chatThread = thread.key;
      item.setAttribute('aria-pressed', String(selected === thread));
      const copy = make('span', 'chat-thread-copy');
      const heading = make('span', 'chat-thread-heading');
      heading.append(make('span', 'chat-thread-name', thread.name), make('span', 'chat-thread-time', latest ? messageTime(latest) : ''));
      const summary = make('span', 'chat-thread-summary');
      summary.append(make('span', 'chat-thread-preview', displayMkClue(latest?.text ?? '')));
      if (chatState.unreadCounts[thread.key]) {
        const dot = make('span', 'chat-unread');
        dot.setAttribute('aria-label', '未读');
        summary.append(dot);
      }
      copy.append(heading, summary);
      item.append(avatar(thread), copy);
      return item;
    }));
    if (focusedKey) chatList.querySelector('[data-chat-thread="' + CSS.escape(focusedKey) + '"]')?.focus({ preventScroll: true });
  }

  function scrollConversation() {
    const match = chatLog.querySelector('.chat-message-match');
    if (match) chatLog.scrollTop = match.offsetTop - (chatLog.clientHeight - match.offsetHeight) / 2;
    else chatLog.scrollTop = chatLog.scrollHeight;
  }

  function appendMessageRow(message, previous, { matched = false, arriving = false } = {}) {
    const time = messageTime(message);
    if (time && (!previous || messageTime(previous) !== time)) {
      chatLog.append(make('div', 'chat-log-time', time));
    }
    const outgoing = message.from === 'self';
    const row = make('div', outgoing ? 'chat-message outgoing' : 'chat-message');
    if (matched) row.classList.add('chat-message-match');
    if (arriving) row.classList.add('chat-message-arriving');
    let bubble;
    if (Object.hasOwn(GAME_CHAT_FILES, message.file)) {
      const file = GAME_CHAT_FILES[message.file];
      bubble = button('chat-bubble chat-file-card', '', () => downloadChatFile(message.file));
      const details = make('span', 'chat-file-details');
      details.append(make('span', 'chat-file-name', file.name), make('span', 'chat-file-size', (file.size / 1024).toFixed(1) + ' KB'));
      bubble.append(details, downloadedFileIcon(file.type));
    } else {
      bubble = make('p', 'chat-bubble', displayMkClue(message.text));
    }
    row.append(avatar(outgoing ? GAME_CHAT_SELF : selected), bubble);
    chatLog.append(row);
  }

  function renderConversation(messageIndex) {
    chatTitle.textContent = selected.name;
    chatLog.replaceChildren();
    const messages = allMessages(selected);
    messages.forEach((message, index) => appendMessageRow(message, messages[index - 1], { matched: index === messageIndex }));
    renderReplyComposer();
    updateTypingStatus();
    updateChatMode();
    scrollConversation();
  }

  function showNewMessage(message) {
    const inForeground = chatIsVisible(selected);
    const nearBottom = chatLog.scrollHeight - chatLog.clientHeight - chatLog.scrollTop < 64;
    const previous = allMessages(selected).at(-2);
    appendMessageRow(message, previous, { arriving: inForeground });
    const followLatest = nearBottom || message.from === 'self';
    renderReplyComposer(followLatest);
    updateTypingStatus();
    if (followLatest) {
      const motionReduced = reducedMotion.matches || document.documentElement.classList.contains('game-reduce-motion');
      chatLog.scrollTo({
        top: chatLog.scrollHeight,
        behavior: inForeground && !motionReduced && !pinReplyLayout ? 'smooth' : 'instant',
      });
    }
  }

  function messageTime(message) {
    if (!Number.isFinite(message.at)) return message.time ?? '';
    return gameEventTime(message.at);
  }

  function activeChatStory(thread) {
    const cameraStage = chatState[cameraStory.stageKey];
    if (thread === cameraThread && cameraStage > 0 && cameraStage < cameraStory.steps.length) return cameraStory;
    const followup = thread.followup;
    if (followup) {
      const stage = chatState[followup.stageKey];
      if (stage > 0 && (followup.afterReceiptRead || stage < followup.steps.length)) return followup;
    }
    return thread.story;
  }

  function replyDraftKey(thread) {
    return activeChatStory(thread)?.stageKey ?? thread.key;
  }

  function pendingChatKey(thread) {
    return activeChatStory(thread) === cameraStory ? cameraStory.stageKey : thread.key;
  }

  function canStartChatStory(thread, story) {
    return !story?.afterCameraReaction
      || (isContact(thread) && chatState[cameraStory.stageKey] === cameraStory.steps.length);
  }

  function replyChoices(thread) {
    const story = activeChatStory(thread);
    if (!canStartChatStory(thread, story)) return [];
    if (thread === cameraThread && cameraScenePlaying && story !== cameraStory) return [];
    if (chatState.pending[pendingChatKey(thread)]) return [];
    if (story) {
      const step = chatStep(story, chatState[story.stageKey]);
      return Array.isArray(step) ? step : [];
    }
    return Object.hasOwn(chatState.choices, thread.key) ? [] : (thread.choices ?? []);
  }

  function chatStep(story, stage) {
    return (chatState.xuDinnerAfterCamera ? story.postCameraSteps?.[stage] : undefined) ?? story.steps[stage];
  }

  function canChooseReply(choice) {
    if (!choice) return false;
    if (!choice.condition) return true;
    if (choice.condition === 'chen') return chatState.chenDinnerAgreed;
    if (choice.condition === 'yangEvidence') return hasSubmittedYangEvidence();
    if (choice.condition === 'progress') {
      const completed = desk.records.filter((record) => record.sealed).length;
      return completed / CASES.length >= .6;
    }
    return false;
  }

  function renderReplyComposer(followLatest) {
    const choices = replyChoices(selected);
    const unlocks = choices.map(canChooseReply);
    if (choices !== renderedChoices || unlocks.some((unlocked, index) => unlocked !== renderedUnlocks[index])) {
      renderedChoices = choices;
      renderedUnlocks = unlocks;
      replyOptions.replaceChildren(...choices.map((choice, index) => {
        const unlocked = unlocks[index];
        const option = button('chat-choice', '', () => {
          let delay = 0;
          const characters = [...choice.text];
          const revealAt = characters.map((character) => {
            delay += /[，。！？、…；：,.!?]/u.test(character) ? 92 : 39;
            return delay;
          });
          replyDrafts.set(replyDraftKey(selected), { index, startedAt: performance.now(), characters, revealAt });
          updateReplyPreview();
          composeInput.focus({ preventScroll: true });
        });
        option.disabled = !unlocked;
        const label = make('span', 'chat-choice-label', unlocked ? choice.text : '未解锁');
        if (!unlocked) label.prepend(chatIcon('lock'));
        option.append(label);
        if (choice.requirement) {
          const detail = (unlocked ? '已解锁 · ' : '解锁条件 · ') + choice.requirement;
          option.append(make('span', 'chat-choice-detail', detail));
        }
        return option;
      }));
    }
    updateReplyPreview(followLatest);
  }

  function updateReplyPreview(followLatest) {
    cancelAnimationFrame(replyTypingFrame);
    clearTimeout(replyRevealTimer);
    if (selected === cameraThread && cameraDraft !== undefined) {
      composeInput.value = cameraDraft;
      composeInput.placeholder = '';
      sendReply.disabled = true;
      return;
    }
    const draft = replyDrafts.get(replyDraftKey(selected));
    const options = replyChoices(selected);
    const candidate = options[draft?.index];
    const choice = canChooseReply(candidate) ? candidate : undefined;
    const elapsed = choice ? performance.now() - draft.startedAt : 0;
    const next = choice ? draft.revealAt.findIndex((time) => time > elapsed) : -1;
    const typing = next !== -1;
    const text = typing ? draft.characters.slice(0, next).join('') : choice?.text ?? '';
    if (composeInput.value !== text) {
      composeInput.value = text;
      composeInput.scrollTop = composeInput.scrollHeight;
    }
    const canShowOptions = !choice && options.length > 0;
    const waitForOptions = canShowOptions ? Math.max(0, (chatState.last[selected.key] ?? 0) + 500 - Date.now()) : 0;
    const showOptions = canShowOptions && !waitForOptions;
    composeInput.placeholder = choice || waitForOptions ? '' : showOptions ? '选择一条回复' : '暂无可发送的回复';
    if (replyOptionsRegion.classList.contains('is-open') !== showOptions) {
      pinReplyLayout = followLatest ?? (chatLog.scrollHeight - chatLog.clientHeight - chatLog.scrollTop < 48);
      replyOptionsRegion.inert = !showOptions;
      replyOptionsRegion.classList.toggle('is-open', showOptions);
      clearTimeout(replyLayoutTimer);
      replyLayoutTimer = setTimeout(() => { pinReplyLayout = false; }, 360);
    }
    changeReply.hidden = !choice;
    sendReply.disabled = !choice || typing;
    if (waitForOptions) replyRevealTimer = setTimeout(() => updateReplyPreview(), waitForOptions);
    if (typing) replyTypingFrame = requestAnimationFrame(() => updateReplyPreview());
  }

  function appendChatMessage(thread, text, from, storyKey, file) {
    const now = Date.now();
    const messages = chatState.changes[thread.key] ??= [];
    const message = { text, time: gameHour(now), at: now };
    if (from) message.from = from;
    if (storyKey) message.storyKey = storyKey;
    if (file) message.file = file;
    messages.push(message);
    chatState.last[thread.key] = message.at;
    return message;
  }

  function clearCameraDistortion() {
    desktopShell.classList.remove('camera-reaction-distorted');
    desktopShell.style.removeProperty('--camera-vignette-strength');
  }

  function animateCameraDistortion(from, to, duration, warpEnabled) {
    const warp = byId('camera-vision-warp');
    const blur = byId('camera-vision-blur');
    const red = byId('camera-vision-red');
    const cyan = byId('camera-vision-cyan');
    const startedAt = performance.now();
    const update = (strength) => {
      const separation = (warpEnabled ? 8 : 3.5) * strength;
      warp.setAttribute('scale', (warpEnabled ? 14 * strength : 0).toFixed(2));
      blur.setAttribute('stdDeviation', ((warpEnabled ? 3.2 : .55) * strength).toFixed(2));
      desktopShell.style.setProperty('--camera-vignette-strength', (warpEnabled ? strength : .35 * strength).toFixed(2));
      red.setAttribute('dx', separation.toFixed(2));
      cyan.setAttribute('dx', (-separation).toFixed(2));
    };
    const finish = () => {
      clearInterval(timer);
      update(to);
      if (to === 0) clearCameraDistortion();
    };
    update(from);
    const timer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / duration);
      const eased = progress * progress * (3 - 2 * progress);
      update(from + (to - from) * eased);
      if (progress === 1) finish();
    }, 40);
    return { finish, cancel: () => clearInterval(timer) };
  }

  async function playCameraReaction(image) {
    const { stageKey, unsentDraft, steps } = cameraStory;
    if (cameraScenePlaying || chatState[stageKey] !== 0 || !desktopNotificationsAvailable()) return;

    const animate = allowsWindowMotion();
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const typeDraft = async (text, erase = false) => {
      const characters = [...text];
      for (let length = 1; length <= characters.length; length++) {
        cameraDraft = characters.slice(0, erase ? characters.length - length : length).join('');
        updateReplyPreview();
        await pause(erase ? 54 : 78);
      }
    };

    cameraScenePlaying = true;
    desktopShell.inert = true;
    desktopShell.classList.add('camera-reaction');
    GameAudio.setCameraRinging(true);
    const inputLock = new AbortController();
    let scriptedClickTarget;
    const blockInput = (event) => {
      if (event.type === 'click' && !event.isTrusted && event.target === scriptedClickTarget) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'pointermove', 'click', 'dblclick', 'contextmenu', 'wheel', 'touchmove']) {
      window.addEventListener(type, blockInput, { capture: true, passive: false, signal: inputLock.signal });
    }
    NotificationSound.prepare();
    let distortion;
    let ringingStarted = false;
    const clickDuringScene = async (getTarget) => {
      const initial = getTarget();
      if (!initial) return false;
      initial.classList.add('camera-scripted-press');
      try {
        await pause(260);
        const target = getTarget();
        if (!target) return false;
        scriptedClickTarget = target;
        target.click();
        return true;
      } finally {
        scriptedClickTarget = undefined;
        initial.classList.remove('camera-scripted-press');
      }
    };
    try {
      await Promise.race([image.decode().catch(() => {}), pause(900)]);
      await pause(animate ? 1450 : 450);
      const fadeIn = animate ? 1500 : 800;
      distortion = animateCameraDistortion(0, 1, fadeIn, animate);
      desktopShell.classList.add('camera-reaction-distorted');
      const duration = animate ? 6.75 : 2.6;
      const ringing = NotificationSound.play('cameraRinging', { duration });
      ringingStarted = true;
      // Keep the scene's timing if the audio context is unavailable or interrupted.
      Promise.race([
        Promise.all([ringing, pause(duration * 1000)]),
        pause(duration * 1000 + 500),
      ]).then(() => pause(140)).then(() => {
        desk.cameraRingingFinished = true;
        GameAudio.setCameraRinging(false);
        saveDesk();
      });
      await pause(fadeIn);
      distortion.finish();
      if (animate) await pause(3350);

      const launcher = () => dockButtons.find((button) => button.dataset.app === 'chat' && !button.hidden)
        ?? desktop.querySelector('[data-desktop-icon="chat"]');
      if (!await clickDuringScene(launcher)) openWindow('chat');
      if (chatRoot.hidden) authenticateChat(true);
      hideAddFriend();
      chatSearch.value = '';
      shownOnMobile = false;
      updateChatMode();
      renderThreads();
      await pause(170);
      const contact = () => chatList.querySelector('[data-chat-thread="maomi"]');
      contact()?.scrollIntoView({ block: 'nearest' });
      if (!await clickDuringScene(contact)) openConversation(cameraThread);
      await pause(animate ? 290 : 130);
      distortion = animateCameraDistortion(1, 0, animate ? 2150 : 900, animate);
      if (animate) {
        await typeDraft(unsentDraft);
        await pause(1520);
        await typeDraft(unsentDraft, true);
        await pause(880);
        await typeDraft(steps[0]);
        await pause(280);
      } else {
        await pause(900);
      }

      cameraDraft = undefined;
      const message = appendChatMessage(cameraThread, steps[0], 'self', stageKey);
      chatState[stageKey] = 1;
      saveState(chatStorageKey, chatState);
      renderThreads();
      showNewMessage(message);

      await new Promise((resolve) => {
        finishCameraIntro = resolve;
        advanceChatStory(cameraThread);
      });
    } finally {
      if (!ringingStarted) GameAudio.setCameraRinging(false);
      inputLock.abort();
      distortion?.cancel();
      finishCameraIntro = undefined;
      cameraDraft = undefined;
      desktopShell.classList.remove('camera-reaction');
      clearCameraDistortion();
      desktopShell.inert = desktopShell.hidden;
      cameraScenePlaying = false;
      if (selected === cameraThread && chatInForeground()) chatTitle.focus({ preventScroll: true });
      scheduleIncoming(cameraThread);
    }
  }

  function submitReply(index) {
    const thread = selected;
    const choice = replyChoices(thread)[index];
    if (!canChooseReply(choice) || sendReply.disabled) return;
    const story = activeChatStory(thread);
    const message = appendChatMessage(thread, choice.text, 'self', story?.stageKey);
    replyDrafts.delete(replyDraftKey(thread));
    if (!story) chatState.choices[thread.key] = index;
    if (choice.acceptDinner) chatState.chenDinnerAgreed = true;
    const nextStage = story ? choice.nextStage ?? chatState[story.stageKey] + 1 : undefined;
    if (choice.reply) queueIncoming(thread, choice.reply, 320, { nextStage, storyKey: story?.stageKey });
    else {
      if (story) chatState[story.stageKey] = nextStage;
      saveState(chatStorageKey, chatState);
    }
    renderThreads();
    showNewMessage(message);
    chatTitle.focus({ preventScroll: true });
    if (!choice.reply && story) continueChatStory(thread, story, nextStage);
  }

  function queueIncoming(thread, text, gap, { nextStage, storyKey, deliverAt, file } = {}) {
    const duration = Math.min(1700, 540 + [...text].length * 36);
    const due = deliverAt ?? Date.now() + gap + duration;
    const starts = due - duration;
    const key = storyKey === cameraStory.stageKey ? storyKey : thread.key;
    chatState.pending[key] = { text, starts, due, ...(nextStage === undefined ? {} : { nextStage, storyKey }), ...(file ? { file } : {}) };
    saveState(chatStorageKey, chatState);
    scheduleIncoming(thread);
  }

  function scheduleIncoming(thread) {
    clearTimeout(incomingTimers.get(thread.key));
    const pending = chatState.pending[pendingChatKey(thread)];
    if (!pending || !chatCanReceive() || (thread === cameraThread && cameraScenePlaying && pending.storyKey !== cameraStory.stageKey)) return;
    const now = Date.now();
    if (now >= pending.due) {
      deliverIncoming(thread, pending);
      return;
    }
    const next = now < pending.starts ? pending.starts : pending.due;
    incomingTimers.set(thread.key, setTimeout(() => scheduleIncoming(thread), next - now));
    if (thread === selected) updateTypingStatus();
  }

  function updateTypingStatus() {
    const pending = chatState.pending[pendingChatKey(selected)];
    const typing = chatCanReceive() && pending && Date.now() >= pending.starts;
    const text = typing ? '正在输入…' : '';
    if (typingStatus.textContent !== text) typingStatus.textContent = text;
  }

  function deliverIncoming(thread, pending) {
    delete chatState.pending[pendingChatKey(thread)];
    const message = appendChatMessage(thread, pending.text, undefined, pending.storyKey, pending.file);
    const story = [thread.cameraReaction, thread.followup, thread.story]
      .find((candidate) => candidate && candidate.stageKey === pending.storyKey) ?? thread.story;
    if (story && pending.nextStage !== undefined) {
      chatState[story.stageKey] = pending.nextStage;
    }
    if (!chatIsVisible(thread)) {
      chatState.unreadCounts[thread.key] = (chatState.unreadCounts[thread.key] ?? 0) + 1;
    }
    saveState(chatStorageKey, chatState);
    renderThreads();
    if (thread === selected) showNewMessage(message);
    updateChatBadge();
    if (!chatInForeground()) showChatReminder(thread, pending.text);
    playChatSound();
    continueChatStory(thread, story, pending.nextStage);
  }

  function continueChatStory(thread, story, stage) {
    if ((thread.key === 'maomi' || thread.key === 'book') && story === thread.story && stage === story.steps.length) {
      scheduleMailDelivery();
    }
    if (thread.key === 'yang' && stage === story?.steps.length) {
      window.dispatchEvent(new Event('game:yang-chat-completed'));
    }
    if (thread.key === 'zhou-ping' && stage === story?.steps.length) {
      window.dispatchEvent(new Event('game:zhou-chat-change'));
    }
    if (story === cameraStory && stage === cameraStory.firstPlayerStep) finishCameraIntro?.();
    if (story === cameraStory && stage === cameraStory.steps.length) scheduleIncoming(thread);
    const ending = story?.endings?.[stage];
    if (ending) reachEnding(ending);
    else advanceChatStory(thread);
  }

  function chatCanReceive() {
    return readyForChat && desktopNotificationsAvailable() && !chatRoot.hidden;
  }

  function chatInForeground() {
    return chatCanReceive() && frontWindow === chatPanel && !chatPanel.hidden && !document.hidden;
  }

  function chatIsVisible(thread) {
    return selected === thread && chatInForeground() && chatMain.getClientRects().length > 0;
  }

  function updateChatBadge() {
    const count = chatCanReceive() ? Object.values(chatState.unreadCounts).reduce((sum, count) => sum + count, 0) : 0;
    for (const badge of document.querySelectorAll('[data-app-unread="chat"]')) {
      setNotificationBadge(badge, count, { label: count + ' 条未读消息' });
    }
  }

  function markChatRead(key) {
    if (!chatState.unreadCounts[key]) return false;
    delete chatState.unreadCounts[key];
    updateChatBadge();
    return true;
  }

  function readActiveChat() {
    if (chatInForeground() && reminderRegion.firstChild) hideChatReminder();
    if (!chatIsVisible(selected) || !markChatRead(selected.key)) return;
    saveState(chatStorageKey, chatState);
    renderThreads();
  }

  function hideChatReminder({ immediately = false } = {}) {
    clearTimeout(reminderTimer);
    const notification = reminderRegion.firstElementChild;
    if (!notification) return;
    if (immediately) {
      notification.remove();
      return;
    }
    if (notification.classList.contains('is-leaving')) return;
    notification.disabled = true;
    notification.classList.add('is-leaving');
    const exit = notification.getAnimations().find((animation) => animation.animationName === 'desktop-notice-out');
    if (exit) exit.finished.then(() => notification.remove(), () => notification.remove());
    else notification.remove();
  }

  function showChatReminder(thread, message) {
    clearTimeout(reminderTimer);
    const notification = button('chat-reminder', '', () => {
      hideChatReminder();
      openWindow('chat');
      openConversation(thread);
    });
    const copy = make('span', 'chat-reminder-copy');
    copy.append(make('strong', '', thread.name), make('span', '', message));
    notification.append(avatar(thread), copy);
    reminderRegion.replaceChildren(notification);
    reminderTimer = setTimeout(hideChatReminder, 4600);
  }

  function playChatSound() {
    const output = GameAudio.effects;
    const audio = output?.context;
    if (audio?.state !== 'running') return;
    const now = audio.currentTime;
    for (const [index, frequency] of [659.25, 880].entries()) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      const start = now + index * .09;
      oscillator.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(.13, start + .016);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + .19);
      oscillator.connect(envelope).connect(output);
      oscillator.start(start);
      oscillator.stop(start + .2);
    }
  }

  function receivedChatMail(number) {
    const storyMail = desk.storyInbox.find((mail) => mail.id === 'mail-' + number && mail.stamp <= Date.now());
    if (storyMail) return storyMail.stamp;
    const index = CASES.findIndex((file) => file.id === number);
    if (index < 0 || sourceMessage('work-' + index)?.kind !== 'work') return undefined;
    const prior = desk.outbox.find((mail) => mail.index === index - 1 && mail.result?.passed);
    return prior?.nextTaskAt ?? prior?.stamp ?? Date.now();
  }

  function advanceChatStory(thread) {
    const story = activeChatStory(thread);
    if (!story || !canStartChatStory(thread, story) || chatState.pending[pendingChatKey(thread)] || !chatCanReceive()) return;
    if (thread === cameraThread && cameraScenePlaying && story !== cameraStory) return;
    const followup = story === cameraStory ? undefined : thread.followup;
    if (followup && chatState[followup.stageKey] === 0) {
      const receivedAt = followup.afterReceiptRead ? desk.finalReceiptReadAt : receivedChatMail(followup.afterMail);
      if (receivedAt !== undefined) {
        if (followup.postCameraSteps) {
          chatState.xuDinnerAfterCamera = chatState[cameraStory.stageKey] === cameraStory.steps.length;
        }
        queueIncoming(thread, chatStep(followup, 0), 0, {
          nextStage: 1, storyKey: followup.stageKey, deliverAt: receivedAt + (followup.afterReceiptRead ? 3500 : 4000),
        });
        if (thread === selected && chatState[followup.stageKey] === 0) renderReplyComposer();
        return;
      }
    }

    const { stageKey, afterReview, afterStoryMail } = story;
    const stage = chatState[stageKey];
    const step = chatStep(story, stage);
    const text = typeof step === 'string' ? step : step?.text;
    if (!text) return;
    if (stage === 0 && afterStoryMail) {
      const receipt = desk.storyInbox.find((mail) => mail.id === afterStoryMail);
      if (receipt) queueIncoming(thread, text, 0, { nextStage: 1, storyKey: stageKey, deliverAt: receipt.stamp + 3500 });
      return;
    }
    if (stage === 0 && afterReview) {
      const passed = desk.outbox.find((mail) => mail.result?.passed && CASES[mail.index]?.id === afterReview);
      if (!passed) return;
      queueIncoming(thread, text, 0, { nextStage: stage + 1, storyKey: stageKey, deliverAt: (passed.receiptAt ?? passed.stamp) + 10000 });
      return;
    }
    queueIncoming(thread, text, stage === 0 ? 2200 : 480, {
      nextStage: step.nextStage ?? stage + 1, storyKey: stageKey, file: step.file,
    });
  }

  function syncChatSession() {
    updateChatBadge();
    for (const timer of incomingTimers.values()) clearTimeout(timer);
    incomingTimers.clear();
    updateTypingStatus();
    if (!chatCanReceive()) {
      hideChatReminder({ immediately: true });
      return;
    }
    const ending = threads.get('maomi').followup.endings[chatState.xuDinnerStage];
    if (ending && (desk.ending !== ending || desk.endingReplay)) reachEnding(ending);
    for (const thread of threads.values()) {
      if (chatState.pending[pendingChatKey(thread)]) scheduleIncoming(thread);
      else advanceChatStory(thread);
    }
    readActiveChat();
  }

  document.addEventListener('game-ready', () => {
    readyForChat = true;
    syncChatSession();
  }, { once: true });
  document.addEventListener('visibilitychange', readActiveChat);
  document.addEventListener('game:cycle-change', () => {
    const scrollTop = chatLog.scrollTop;
    renderThreads();
    renderConversation();
    chatLog.scrollTop = scrollTop;
  });
  window.addEventListener('game:mk-searched', () => {
    renderThreads();
    if (selected) renderConversation();
  });
  window.addEventListener('game:mail-access', () => advanceChatStory(threads.get('book')));
  window.addEventListener('game:mk-camera-opened', ({ detail }) => playCameraReaction(detail));
  window.addEventListener('game:rewind-greeting', (event) => {
    const thread = threads.get('maomi');
    const messages = chatState.changes[thread.key] ?? [];
    const { stageKey, steps, postCameraSteps } = thread.followup;
    const start = messages.findIndex((message) => (message.text === steps[0] || message.text === postCameraSteps[0])
      && (event.detail === undefined || message.at === undefined || message.at >= event.detail));
    const legacyIncoming = new Set();
    const legacyOutgoing = new Set();
    for (const step of [...steps, ...postCameraSteps]) {
      if (Array.isArray(step)) {
        for (const { text, reply } of step) {
          legacyOutgoing.add(text);
          if (reply) legacyIncoming.add(reply);
        }
      } else legacyIncoming.add(typeof step === 'string' ? step : step?.text);
    }
    const removed = new Set(messages.filter((message, index) => message.storyKey === stageKey
      || (!message.storyKey && start !== -1 && index >= start
        && (message.from === 'self' ? legacyOutgoing : legacyIncoming).has(message.text))));
    if (removed.size) {
      const preserved = messages.filter((message) => !removed.has(message));
      chatState.changes[thread.key] = preserved;
      const count = chatState.unreadCounts[thread.key] ?? 0;
      const unread = count ? messages.filter((message) => message.from !== 'self').slice(-count)
        .filter((message) => !removed.has(message)).length : 0;
      if (unread > 0) chatState.unreadCounts[thread.key] = unread;
      else delete chatState.unreadCounts[thread.key];
      if ([...removed].some((message) => message.at === chatState.last[thread.key])) {
        const last = preserved.at(-1)?.at;
        if (last === undefined) delete chatState.last[thread.key];
        else chatState.last[thread.key] = last;
      }
    }
    if (chatState.pending[thread.key]?.storyKey === stageKey) {
      clearTimeout(incomingTimers.get(thread.key));
      incomingTimers.delete(thread.key);
      delete chatState.pending[thread.key];
    }
    chatState[stageKey] = 0;
    chatState.xuDinnerAfterCamera = false;
    replyDrafts.delete(stageKey);
    saveState(chatStorageKey, chatState);
    renderThreads();
    if (selected === thread) renderConversation();
    updateChatBadge();
  });
  window.addEventListener('game:desk-change', () => {
    advanceChatStory(threads.get('yang'));
    if (desk.finalReceiptReadAt !== undefined) advanceChatStory(threads.get('maomi'));
    if (selected.key === 'maomi') renderReplyComposer();
  });
  window.addEventListener('game:chat-access', (event) => {
    if (event.detail.fresh && !cameraScenePlaying && chatState.xuStage === 0 && chatState.pending.maomi) {
      delete chatState.pending.maomi;
      saveState(chatStorageKey, chatState);
    }
    if (chatRoot.hidden) hideAddFriend();
    syncChatSession();
  });
  window.addEventListener('game:desktop-access', syncChatSession);
  new MutationObserver(readActiveChat).observe(chatPanel, { attributes: true, attributeFilter: ['class', 'hidden'] });
  updateChatBadge();

  chatSearch.addEventListener('input', renderThreads);
  renderThreads();
  renderConversation();
  scheduleMailDelivery();
})();
