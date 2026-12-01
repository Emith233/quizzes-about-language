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
  const browserHistory = readState(browserStorageKey, { entries: [{ type: 'start' }], index: 0 });
  const browserToolbar = make('div', 'browser-toolbar');
  const browserBody = make('div', 'browser-body');
  const addressForm = make('form', 'browser-address-form');
  const address = make('input', 'browser-address');
  address.placeholder = '搜索或输入网址';
  address.autocomplete = 'off';
  address.spellcheck = false;
  address.setAttribute('aria-label', '搜索或输入网址');
  const back = appButton('browser-control', '后退', '‹', () => travel(-1));
  const forward = appButton('browser-control', '前进', '›', () => travel(1));
  const refresh = appButton('browser-control', '重新载入', '↻', () => renderBrowser());
  const home = appButton('browser-control browser-home', '打开起始页', '⌂', () => navigate({ type: 'start' }));
  const go = appButton('browser-control browser-go', '前往', '→', submitAddress);
  addressForm.append(address, go);
  browserToolbar.append(back, forward, addressForm, refresh, home);
  browserRoot.append(browserToolbar, browserBody);
  addressForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitAddress();
  });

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
    const active = browserHistory.entries[browserHistory.index];
    if (JSON.stringify(active) !== JSON.stringify(next)) {
      browserHistory.entries.splice(browserHistory.index + 1, Infinity, next);
      if (browserHistory.entries.length > 80) browserHistory.entries.shift();
      browserHistory.index = browserHistory.entries.length - 1;
    }
    renderBrowser();
  }

  function travel(delta) {
    const next = browserHistory.index + delta;
    if (next < 0 || next >= browserHistory.entries.length) return;
    browserHistory.index = next;
    renderBrowser();
  }

  function visit(page) {
    navigate({ type: 'page', id: page.id });
  }

  function pageLink(page, className = 'browser-link') {
    return button(className, page.title, () => visit(page));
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
    const route = browserHistory.entries[browserHistory.index] ?? { type: 'start' };
    const page = route.type === 'page' ? browserPages.get(route.id) : undefined;
    let content;
    if (page) {
      content = renderPage(page);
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
    back.disabled = browserHistory.index === 0;
    forward.disabled = browserHistory.index >= browserHistory.entries.length - 1;
    browserBody.replaceChildren(content);
    updateStartClock();
    browserBody.scrollTop = 0;
    saveState(browserStorageKey, browserHistory);
  }

  window.addEventListener('keydown', (event) => {
    if (frontWindow?.dataset.window !== 'browser' || browserRoot.closest('[hidden]') || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'l') return;
    event.preventDefault();
    address.focus();
    address.select();
  });
  renderBrowser();

  const chatRoot = byId('chat-view');
  const chatStorageKey = 'yubao:chat:v1';
  const chatState = readState(chatStorageKey, { selected: null, changes: {}, triggered: {}, last: {} });
  const threads = new Map(GAME_CHAT_CONTENT.map((thread) => [thread.id, thread]));
  let selected = threads.get(chatState.selected) ?? GAME_CHAT_CONTENT[0];
  let shownOnMobile = false;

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
  chatRoot.append(chatSidebar, chatMain);

  const drafts = new Map();
  const chatTime = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });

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
      photo.decoding = 'async';
      photo.addEventListener('error', () => photo.remove(), { once: true });
      photo.src = thread.avatar;
      tile.append(photo);
    }
    return tile;
  }

  function updateChatMode() {
    chatRoot.classList.toggle('chat-in-thread', shownOnMobile);
  }

  function renderThreads() {
    const query = normalize(chatSearch.value);
    const ordered = [...threads.values()].sort((first, second) => (chatState.last[second.id] ?? 0) - (chatState.last[first.id] ?? 0));
    const list = [];
    for (const thread of ordered) {
      const messages = allMessages(thread);
      if (query && !normalize(thread.name).includes(query) && !messages.some(({ text }) => normalize(text).includes(query))) continue;
      const latest = messages.at(-1);
      const item = button('chat-thread', '', () => {
        if (selected) drafts.set(selected.id, chatInput.value);
        selected = thread;
        shownOnMobile = true;
        chatState.selected = thread.id;
        saveState(chatStorageKey, chatState);
        renderThreads();
        renderConversation();
        chatTitle.focus({ preventScroll: true });
      });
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
    chatTitle.textContent = selected?.name ?? '微信';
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
})();
