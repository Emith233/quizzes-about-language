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

  function appButton(className, label, glyph, action) {
    const control = button(className, '', action);
    const icon = make('span', 'side-glyph', glyph);
    icon.setAttribute('aria-hidden', 'true');
    control.append(icon);
    control.title = label;
    control.setAttribute('aria-label', label);
    return control;
  }

  const browserRoot = byId('browser-view');
  const browserStorageKey = 'yubao:browser:v1';
  const browserPages = new Map(GAME_BROWSER_CONTENT.pages.map((page) => [page.id, page]));
  const browserState = restoreTabs(readState(browserStorageKey, {}));
  const browserToolbar = make('div', 'browser-toolbar');
  const browserTabs = make('nav', 'browser-tabs');
  browserTabs.setAttribute('aria-label', '浏览器标签页');
  const tabsList = make('div', 'browser-tabs-list');
  const newTab = appButton('browser-control browser-tab-new', '新建标签页', '+', addTab);
  browserTabs.append(tabsList, newTab);
  const browserBody = make('div', 'browser-body');
  const addressForm = make('form', 'browser-address-form');
  const address = make('input', 'browser-address');
  address.placeholder = '搜索或输入网址';
  address.autocomplete = 'off';
  address.spellcheck = false;
  address.setAttribute('aria-label', '搜索或输入网址');
  const back = appButton('browser-control', '后退', '‹', () => travel(-1));
  const forward = appButton('browser-control', '前进', '›', () => travel(1));
  const favorite = appButton('browser-control browser-icon browser-favorite', '收藏此网页', '', toggleFavorite);
  const refresh = appButton('browser-control browser-icon browser-refresh', '重新载入', '', renderBrowser);
  const home = appButton('browser-control browser-icon browser-home', '打开起始页', '', () => navigate({ type: 'start' }));
  const go = appButton('browser-control browser-go', '前往', '→', submitAddress);
  addressForm.append(address, go);
  browserToolbar.append(back, forward, addressForm, favorite, refresh, home);
  browserRoot.append(browserToolbar, browserTabs, browserBody);
  addressForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitAddress();
  });

  function tabWithHistory(id, history = {}) {
    const entries = Array.isArray(history.entries) && history.entries.length ? history.entries : [{ type: 'start' }];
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
    const tab = tabWithHistory(browserState.nextId++);
    browserState.tabs.push(tab);
    browserState.activeId = tab.id;
    renderBrowser();
    address.focus({ preventScroll: true });
  }

  function closeTab(id) {
    const index = browserState.tabs.findIndex((tab) => tab.id === id);
    if (index < 0) return;
    browserState.tabs.splice(index, 1);
    if (!browserState.tabs.length) {
      addTab();
      return;
    }
    if (browserState.activeId === id) browserState.activeId = browserState.tabs[Math.min(index, browserState.tabs.length - 1)].id;
    renderBrowser();
    tabsList.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  function tabTitle(tab) {
    const route = tab.entries[tab.index];
    if (route?.type === 'page') return browserPages.get(route.id)?.title ?? '起始页';
    if (route?.type === 'search' || route?.type === 'missing') return route.text;
    return '起始页';
  }

  function renderTabs() {
    const originalScroll = tabsList.scrollLeft;
    const items = browserState.tabs.map((tab) => {
      const active = tab.id === browserState.activeId;
      const item = make('div', 'browser-tab-item');
      item.classList.toggle('active', active);
      const title = tabTitle(tab);
      const pick = button('browser-tab-pick', title, () => {
        if (browserState.activeId === tab.id) return;
        browserState.activeId = tab.id;
        renderBrowser();
        tabsList.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      pick.title = title;
      pick.setAttribute('aria-pressed', String(active));
      const close = appButton('browser-tab-close', '关闭标签页：' + title, '×', () => closeTab(tab.id));
      item.append(pick, close);
      return item;
    });
    tabsList.replaceChildren(...items);
    tabsList.scrollLeft = originalScroll;
    const selected = tabsList.querySelector('.active');
    if (selected && tabsList.clientWidth) {
      const track = tabsList.getBoundingClientRect();
      const tab = selected.getBoundingClientRect();
      if (tab.left < track.left) tabsList.scrollLeft += tab.left - track.left;
      else if (tab.right > track.right) tabsList.scrollLeft += tab.right - track.right;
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
    navigate({ type: 'search', text });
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

  function toggleFavorite() {
    const tab = activeTab();
    const route = tab.entries[tab.index];
    const page = route?.type === 'page' && browserPages.get(route.id);
    if (!page) return;
    if (browserState.bookmarks.includes(page.id)) {
      browserState.bookmarks = browserState.bookmarks.filter((id) => id !== page.id);
    } else {
      browserState.bookmarks.push(page.id);
    }
    syncFavorite(page);
    saveState(browserStorageKey, browserState);
  }

  function pageLink(page, className = 'browser-link') {
    return button(className, page.searchTitle ?? page.title, () => visit(page));
  }

  const startClockFormat = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const startDateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });

  function updateStartClock() {
    const time = browserBody.querySelector('.browser-start-time');
    if (!time) return;
    const now = new Date();
    time.dateTime = now.toISOString();
    time.textContent = startClockFormat.format(now);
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
    if (browserState.bookmarks.length) {
      const bookmarks = make('nav', 'browser-bookmarks');
      bookmarks.setAttribute('aria-label', '个人收藏');
      bookmarks.append(make('h2', '', '个人收藏'));
      const list = make('ul', 'browser-bookmarks-list');
      for (const id of browserState.bookmarks) {
        const page = browserPages.get(id);
        const item = make('li', 'browser-bookmark');
        const link = pageLink(page, 'browser-bookmark-link');
        link.title = page.searchTitle ?? page.title;
        const remove = appButton('browser-bookmark-remove', '移除收藏：' + link.title, '×', () => {
          browserState.bookmarks = browserState.bookmarks.filter((item) => item !== id);
          renderBrowser();
          browserBody.querySelector('.browser-bookmark-link, .browser-start-search input')?.focus();
        });
        item.append(link, remove);
        list.append(item);
      }
      bookmarks.append(list);
      center.append(bookmarks);
    }
    content.append(center);
    return content;
  }

  setInterval(updateStartClock, 15000);

  function renderSearch(text) {
    const content = make('section', 'browser-page browser-results');
    content.append(make('h1', '', '搜索结果'));
    const rule = GAME_BROWSER_CONTENT.searches.find((item) => item.keywords.some((key) => normalize(key) === normalize(text)));
    const pages = (rule?.results ?? []).map((id) => browserPages.get(id)).filter(Boolean);
    if (!pages.length) {
      content.append(make('p', 'browser-muted', '未找到与「' + text + '」相关的页面。'));
    }
    for (const page of pages) {
      const result = make('article', 'browser-result');
      const heading = make('h2', '');
      heading.append(pageLink(page));
      result.append(make('p', 'browser-result-domain', page.address), heading, make('p', '', page.description));
      content.append(result);
    }
    return content;
  }

  function renderPage(page) {
    const content = make('article', 'browser-page browser-article');
    const meta = make('p', 'browser-article-site', page.site);
    const title = make('h1', '', page.title);
    content.append(meta, title, ...page.body.map((line) => make('p', 'browser-article-line', line)));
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
    const browserHistory = activeTab();
    const route = browserHistory.entries[browserHistory.index] ?? { type: 'start' };
    const page = route.type === 'page' ? browserPages.get(route.id) : undefined;
    let content;
    if (page) {
      content = JIHE_UNIVERSITY_PAGES.includes(page)
        ? renderJiheUniversity(page, (linked) => {
          visit(linked);
          browserBody.querySelector('.university h1')?.focus({ preventScroll: true });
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
    browserBody.scrollTop = 0;
    renderTabs();
    saveState(browserStorageKey, browserState);
  }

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
  renderBrowser();

  const chatRoot = byId('chat-view');
  const chatStorageKey = 'yubao:chat:v1';
  const chatState = { selected: null, changes: {}, triggered: {}, last: {}, contacts: [], likes: [], ...readState(chatStorageKey, {}) };
  const threads = new Map(GAME_CHAT_CONTENT.map((thread) => [thread.id, thread]));
  let selected = contactThreads().find(({ id }) => id === chatState.selected) ?? contactThreads()[0];
  let selectedContact;
  let shownOnMobile = false;

  const chatNavigation = make('nav', 'chat-navigation');
  chatNavigation.setAttribute('aria-label', '微聊导航');
  const rail = [['chats', '聊天'], ['contacts', '通讯录'], ['moments', '朋友圈']].map(([key, label]) => {
    const control = button('chat-nav-item', '', () => showChatSection(key));
    control.dataset.section = key;
    const mark = make('span', 'chat-nav-icon');
    mark.setAttribute('aria-hidden', 'true');
    control.append(mark, make('span', '', label));
    return control;
  });
  chatNavigation.append(...rail);

  const chatsPane = make('div', 'chat-workspace chat-conversations');
  const chatSidebar = make('aside', 'chat-sidebar');
  const chatSearch = make('input', 'chat-search');
  chatSearch.type = 'search';
  chatSearch.placeholder = '搜索会话';
  chatSearch.setAttribute('aria-label', '搜索会话');
  const chatList = make('div', 'chat-list');
  chatList.setAttribute('aria-label', '会话');
  chatSidebar.append(chatSearch, chatList);

  const chatMain = make('section', 'chat-main');
  const chatHeader = make('header', 'chat-header');
  const chatTitle = make('h1', '');
  chatTitle.tabIndex = -1;
  const chatBack = appButton('chat-back', '返回会话', '‹', () => {
    shownOnMobile = false;
    updateChatMode();
    chatSearch.focus();
  });
  chatHeader.append(chatBack, chatTitle);
  const chatLog = make('div', 'chat-log');
  chatLog.setAttribute('role', 'log');
  chatLog.setAttribute('aria-label', '聊天记录');
  chatLog.setAttribute('aria-live', 'polite');
  const chatForm = make('form', 'chat-form');
  const chatInput = make('textarea', 'chat-input');
  chatInput.maxLength = 2400;
  chatInput.rows = 3;
  chatInput.setAttribute('aria-label', '消息');
  const send = make('button', 'chat-send', '发送');
  send.type = 'submit';
  chatForm.append(chatInput, send);
  chatMain.append(chatHeader, chatLog, chatForm);
  chatsPane.append(chatSidebar, chatMain);

  const contactPane = make('section', 'chat-workspace chat-contacts');
  const contactSidebar = make('aside', 'chat-sidebar');
  const contactHeading = make('h2', 'chat-sidebar-heading', '通讯录');
  const contactSearch = make('input', 'chat-search');
  contactSearch.type = 'search';
  contactSearch.placeholder = '搜索好友 ID 或昵称';
  contactSearch.autocomplete = 'off';
  contactSearch.setAttribute('aria-label', '搜索好友 ID 或昵称');
  const contactList = make('div', 'chat-list');
  const contactDetails = make('div', 'chat-contact-details');
  contactSidebar.append(contactHeading, contactSearch, contactList);
  contactPane.append(contactSidebar, contactDetails);

  const momentsPane = make('section', 'chat-workspace chat-moments');
  const momentsHeader = make('header', 'chat-header');
  momentsHeader.append(make('h1', '', '朋友圈'));
  const momentsFeed = make('div', 'chat-moments-feed');
  momentsPane.append(momentsHeader, momentsFeed);
  chatRoot.append(chatNavigation, chatsPane, contactPane, momentsPane);

  const drafts = new Map();
  const chatTime = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });

  function hasContact(profile) {
    return profile.addedByDefault !== false || chatState.contacts.includes(profile.id);
  }

  function contactThreads() {
    return [...threads.values()].filter(hasContact);
  }

  function showChatSection(section) {
    for (const control of rail) control.setAttribute('aria-pressed', String(control.dataset.section === section));
    chatsPane.hidden = section !== 'chats';
    contactPane.hidden = section !== 'contacts';
    momentsPane.hidden = section !== 'moments';
    if (section === 'contacts') renderContacts();
    if (section === 'moments') renderMoments();
  }

  function openConversation(thread) {
    if (selected) drafts.set(selected.id, chatInput.value);
    selected = thread;
    shownOnMobile = true;
    chatState.selected = thread.id;
    saveState(chatStorageKey, chatState);
    showChatSection('chats');
    renderThreads();
    renderConversation();
    chatTitle.focus({ preventScroll: true });
  }

  function renderContacts() {
    const query = normalize(contactSearch.value);
    const matches = [...threads.values()].filter((profile) => {
      if (!query) return hasContact(profile);
      return [profile.name, profile.id, profile.handle, ...(profile.alias ?? [])].some((value) => value && normalize(value).includes(query));
    });
    contactList.replaceChildren(...matches.map((profile) => {
      const pick = button('chat-thread contact-thread', '', () => {
        selectedContact = profile;
        renderContacts();
        contactDetails.querySelector('h2')?.focus({ preventScroll: true });
      });
      pick.setAttribute('aria-pressed', String(profile === selectedContact));
      const copy = make('span', 'chat-thread-copy');
      copy.append(make('span', 'chat-thread-name', profile.name), make('span', 'chat-thread-preview', profile.handle ?? profile.id));
      pick.append(avatar(profile), copy);
      if (!hasContact(profile)) pick.append(make('span', 'chat-contact-tag', '未添加'));
      return pick;
    }));
    if (!matches.length) contactList.append(make('p', 'chat-empty', '没有找到联系人'));
    if (selectedContact && !matches.includes(selectedContact)) selectedContact = undefined;
    renderContactDetails();
  }

  function renderContactDetails() {
    if (!selectedContact) {
      contactDetails.replaceChildren(make('p', 'chat-empty', '选择一位联系人'));
      return;
    }
    const profile = selectedContact;
    const name = make('h2', '', profile.name);
    name.tabIndex = -1;
    const action = hasContact(profile)
      ? button('chat-send', '发消息', () => openConversation(profile))
      : button('chat-send', '添加好友', () => {
        if (!hasContact(profile)) chatState.contacts.push(profile.id);
        saveState(chatStorageKey, chatState);
        renderContacts();
        renderThreads();
        contactDetails.querySelector('button')?.focus({ preventScroll: true });
      });
    contactDetails.replaceChildren(avatar(profile), name, make('p', 'chat-contact-handle', '微聊号 ' + (profile.handle ?? profile.id)), action);
  }

  function renderMoments() {
    const posts = [];
    for (const post of GAME_CHAT_MOMENTS) {
      const profile = post.author === 'self' ? GAME_CHAT_SELF : threads.get(post.author);
      if (!profile || (post.author !== 'self' && !hasContact(profile))) continue;
      const entry = make('article', 'chat-moment');
      const author = profile.name ?? '周宁';
      const copy = make('div', 'chat-moment-copy');
      const footer = make('footer', 'chat-moment-footer');
      const like = button('chat-moment-like', '', () => {
        const index = chatState.likes.indexOf(post.id);
        if (index < 0) chatState.likes.push(post.id);
        else chatState.likes.splice(index, 1);
        saveState(chatStorageKey, chatState);
        setLiked();
      });
      function setLiked() {
        const liked = chatState.likes.includes(post.id);
        like.textContent = liked ? '♥ 已赞' : '♡ 赞';
        like.setAttribute('aria-pressed', String(liked));
        like.setAttribute('aria-label', (liked ? '取消点赞' : '点赞') + '：' + author);
      }
      setLiked();
      footer.append(make('time', '', post.time), like);
      copy.append(make('h2', '', author), make('p', '', post.text), footer);
      entry.append(avatar(profile), copy);
      posts.push(entry);
    }
    if (!posts.length) posts.push(make('p', 'chat-empty', '暂无动态'));
    momentsFeed.replaceChildren(...posts);
  }

  function allMessages(thread) {
    return [...thread.messages, ...(chatState.changes[thread.id] ?? [])];
  }

  function avatar(thread) {
    const tile = make('span', 'chat-avatar', thread.avatar ? undefined : thread.icon);
    tile.dataset.tint = thread.tint;
    tile.setAttribute('aria-hidden', 'true');
    if (thread.avatar) {
      const photo = make('img', 'chat-avatar-image');
      photo.alt = '';
      photo.addEventListener('error', () => photo.remove(), { once: true });
      setGameAvatar(photo, thread.avatar);
      tile.append(photo);
    }
    return tile;
  }

  function updateChatMode() {
    chatRoot.classList.toggle('chat-in-thread', shownOnMobile);
  }

  function renderThreads() {
    const query = normalize(chatSearch.value);
    const ordered = contactThreads().sort((first, second) => (chatState.last[second.id] ?? 0) - (chatState.last[first.id] ?? 0));
    const list = [];
    for (const thread of ordered) {
      const messages = allMessages(thread);
      if (query && !normalize(thread.name).includes(query) && !messages.some(({ text }) => normalize(text).includes(query))) continue;
      const latest = messages.at(-1);
      const item = button('chat-thread', '', () => openConversation(thread));
      item.setAttribute('aria-pressed', String(selected?.id === thread.id));
      const copy = make('span', 'chat-thread-copy');
      const name = make('span', 'chat-thread-name', thread.name);
      const time = make('span', 'chat-thread-time', latest?.time ?? '');
      copy.append(name, make('span', 'chat-thread-preview', latest?.text ?? ''));
      item.append(avatar(thread), copy, time);
      list.push(item);
    }
    if (!list.length) list.push(make('p', 'chat-empty', '没有找到会话'));
    chatList.replaceChildren(...list);
  }

  function renderConversation() {
    chatTitle.textContent = selected?.name ?? '微聊';
    chatInput.value = selected ? drafts.get(selected.id) ?? '' : '';
    chatForm.hidden = !selected;
    chatLog.replaceChildren();
    if (!selected) {
      chatLog.append(make('p', 'chat-empty', '选择一个会话'));
    } else {
      let shownTime;
      for (const message of allMessages(selected)) {
        if (shownTime !== message.time && message.time) {
          chatLog.append(make('div', 'chat-log-time', message.time));
          shownTime = message.time;
        }
        const row = make('div', message.from === 'self' ? 'chat-message outgoing' : 'chat-message');
        row.append(make('p', 'chat-bubble', message.text));
        row.prepend(message.from === 'self' ? avatar(GAME_CHAT_SELF) : avatar(selected));
        chatLog.append(row);
      }
    }
    send.disabled = !chatInput.value.trim();
    updateChatMode();
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function sendChat() {
    const text = chatInput.value.trim();
    if (!text || !selected) return;
    const now = new Date();
    const time = chatTime.format(now);
    const messages = chatState.changes[selected.id] ??= [];
    messages.push({ from: 'self', text, time });
    const rule = selected.replies?.find((item, index) => {
      const key = selected.id + ':' + index;
      return (item.once === false || !chatState.triggered[key])
        && item.when.some((phrase) => normalize(phrase) === normalize(text));
    });
    if (rule) {
      chatState.triggered[selected.id + ':' + selected.replies.indexOf(rule)] = true;
      for (const text of rule.messages) messages.push({ text, time });
    }
    chatState.last[selected.id] = now.getTime();
    drafts.delete(selected.id);
    saveState(chatStorageKey, chatState);
    renderThreads();
    renderConversation();
    chatInput.focus();
  }

  chatSearch.addEventListener('input', renderThreads);
  contactSearch.addEventListener('input', renderContacts);
  chatInput.addEventListener('input', () => { send.disabled = !chatInput.value.trim(); });
  chatInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    sendChat();
  });
  chatForm.addEventListener('submit', (event) => {
    event.preventDefault();
    sendChat();
  });
  renderThreads();
  renderConversation();
  showChatSection('chats');
})();
