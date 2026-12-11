(() => {
  const ACCOUNT = '林泊冬';
  const QUESTION = '世界上最可爱的女儿的名字？';
  const ANSWER = '林夏';
  const STORAGE = 'yubao-office:treehole';
  const SESSION = 'yubao:treehole';
  const panel = byId('treehole-window');
  const authStatus = byId('treehole-auth-status');
  const forms = ['login', 'lookup', 'reset'].map((name) => byId('treehole-' + name));
  const [login, lookup, reset] = forms;
  const workspace = byId('treehole-workspace');
  const reader = byId('treehole-reader');
  const header = byId('treehole-entry-header');
  const date = byId('treehole-entry-date');
  const body = byId('treehole-body');
  const back = byId('treehole-back');
  const search = byId('treehole-search');
  let selected = null;

  function readDiary() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE));
      return { password: saved?.password ?? null, entries: Array.isArray(saved?.entries) ? saved.entries : [] };
    } catch {
      return { password: null, entries: [] };
    }
  }

  function saveDiary(diary, status) {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(diary));
      return true;
    } catch {
      status.textContent = '未能保存，请重试。';
      return false;
    }
  }

  function showAuth(form, focus = false) {
    for (const item of forms) {
      item.hidden = item !== form;
      item.reset();
    }
    byId('treehole-auth-title').textContent = form === login ? '登录树洞' : '找回密码';
    authStatus.textContent = '';
    if (focus) form.querySelector('input').focus();
  }

  function formatDiaryDate(value, includeYear = false) {
    const [year, month, day] = value.split('-');
    const monthDay = Number(month) + ' 月 ' + Number(day) + ' 日';
    return includeYear ? year + ' 年 ' + monthDay : monthDay;
  }

  function showEntry(entry) {
    selected = entry?.id ?? null;
    const entryDate = entry?.date ?? '';
    date.dateTime = entryDate;
    date.textContent = entryDate ? formatDiaryDate(entryDate, true) : '';
    date.hidden = !entryDate;
    header.hidden = body.hidden = !entry;
    body.textContent = entry?.body ?? '';
    reader.scrollTop = 0;
    byId('treehole-empty-reader').hidden = Boolean(entry);
  }

  function renderEntries() {
    const query = search.value.normalize('NFKC').trim().toLowerCase();
    const dateQuery = query.replace(/\s/g, '');
    const entries = TREEHOLE_ENTRIES.filter((entry) =>
      entry.date.includes(query) || formatDiaryDate(entry.date, true).replaceAll(' ', '').includes(dateQuery)
      || entry.body.normalize('NFKC').toLowerCase().includes(query));
    const list = byId('treehole-entries');
    list.replaceChildren();
    let year;
    let group;
    for (const entry of entries) {
      const entryYear = entry.date.slice(0, 4);
      if (entryYear !== year) {
        year = entryYear;
        group = make('section', 'treehole-year-group');
        group.append(make('h3', 'treehole-year', year + ' 年'));
        list.append(group);
      }
      const item = button('treehole-entry', '', () => {
        showEntry(entry);
        for (const control of list.querySelectorAll('[aria-current]')) control.removeAttribute('aria-current');
        item.setAttribute('aria-current', 'true');
        workspace.classList.add('treehole-reading');
        if (back.getClientRects().length) back.focus({ preventScroll: true });
      });
      if (entry.id === selected) item.setAttribute('aria-current', 'true');
      item.setAttribute('aria-label', formatDiaryDate(entry.date, true));
      const entryDate = make('time', '', formatDiaryDate(entry.date));
      entryDate.dateTime = entry.date;
      item.append(entryDate);
      group.append(item);
    }
    if (!entries.length && query) list.append(make('p', 'treehole-empty', '没有匹配的日志。'));
  }

  function setAccess(value) {
    writeSession(SESSION, value);
    byId('treehole-auth').hidden = value;
    workspace.hidden = !value;
    workspace.classList.remove('treehole-reading');
    search.value = '';
    showEntry(value ? TREEHOLE_ENTRIES[0] : null);
    if (value) renderEntries();
    else {
      byId('treehole-entries').replaceChildren();
      showAuth(login);
    }
  }

  byId('treehole-question').textContent = QUESTION;

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    const diary = readDiary();
    if (byId('treehole-name').value.trim() === ACCOUNT && diary.password
      && byId('treehole-password').value === diary.password) {
      setAccess(true);
      return;
    }
    authStatus.textContent = '姓名或密码不正确。';
  });
  byId('treehole-forgot').addEventListener('click', () => showAuth(lookup, true));
  panel.querySelectorAll('[data-treehole-back]').forEach((control) =>
    control.addEventListener('click', () => showAuth(login, true)));

  lookup.addEventListener('submit', (event) => {
    event.preventDefault();
    if (byId('treehole-recovery-name').value.trim() !== ACCOUNT) {
      authStatus.textContent = '未找到该姓名的账号。';
      return;
    }
    showAuth(reset, true);
  });

  reset.addEventListener('submit', (event) => {
    event.preventDefault();
    if (reset.hidden) return;
    if (byId('treehole-answer').value.trim() !== ANSWER) {
      authStatus.textContent = '密保答案不正确。';
      return;
    }
    if (!saveDiary({ ...readDiary(), password: byId('treehole-new-password').value }, authStatus)) return;
    showAuth(login);
    byId('treehole-name').value = ACCOUNT;
    byId('treehole-password').focus();
    authStatus.textContent = '密码已重置，请登录。';
  });

  search.addEventListener('input', renderEntries);
  back.addEventListener('click', () => {
    workspace.classList.remove('treehole-reading');
    (byId('treehole-entries').querySelector('[aria-current]') ?? search).focus();
  });
  byId('treehole-logout').addEventListener('click', () => setAccess(false));
  byId('lock-computer').addEventListener('click', () => setAccess(false));
  setAccess(readSession(SESSION) && AppStore.isInstalled('treehole') && Boolean(readDiary().password));
})();
