(() => {
  const SESSION_KEY = 'yubao:elephant-notes';
  const { account, password, notes } = ELEPHANT_NOTES_CONTENT;
  const panel = windows.get('elephant-notes');
  const login = byId('elephant-login-form');
  const accountField = byId('elephant-account');
  const passwordField = byId('elephant-password');
  const error = byId('elephant-login-error');
  const reader = byId('elephant-body');
  const scrollNext = byId('elephant-scroll-next');
  const notebooks = byId('elephant-notebooks');
  const list = byId('elephant-note-list');
  const workspace = byId('elephant-workspace');
  const search = byId('elephant-search');
  byId('elephant-profile').textContent = account;
  let active = notes[0];
  let notebook = active.notebook;
  let loggedIn = readSession(SESSION_KEY);

  function selectNote(note) {
    active = note;
    byId('elephant-note-title').textContent = note.title;
    reader.textContent = note.body;
    reader.scrollTop = 0;
    updateScrollHint();
    for (const control of list.children) {
      if (control.dataset.noteId === note.id) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
  }

  function setAccess(allowed) {
    loggedIn = allowed;
    writeSession(SESSION_KEY, allowed);
    byId('elephant-login').hidden = allowed;
    workspace.hidden = !allowed;
    workspace.classList.remove('elephant-reading');
    search.value = '';
    login.reset();
    error.textContent = '';
    if (allowed) {
      refreshList();
      selectNote(active);
    }
    else reader.textContent = '';
  }

  const entries = notes.map((note) => {
    const control = button('elephant-note-link', '', () => {
      selectNote(note);
      workspace.classList.add('elephant-reading');
      if (byId('elephant-back').getClientRects().length) byId('elephant-back').focus();
    });
    control.dataset.noteId = note.id;
    const preview = make('small', 'elephant-preview');
    control.append(make('strong', '', note.title), preview);
    list.append(control);
    return { note, control, preview };
  });

  function refreshList() {
    const query = search.value.normalize('NFKC').trim().toLowerCase();
    for (const { note, control, preview } of entries) {
      preview.textContent = note.body.trim().split('\n')[0] || '空白笔记';
      const inNotebook = note.notebook === notebook;
      control.hidden = !inNotebook || ![note.title, note.body].some((text) =>
        text.normalize('NFKC').toLowerCase().includes(query));
    }
    byId('elephant-empty').hidden = entries.some(({ control }) => !control.hidden);
  }

  for (const name of new Set(notes.map((note) => note.notebook))) {
    const control = button('elephant-notebook', name, () => {
      notebook = name;
      byId('elephant-list-title').textContent = name;
      for (const item of notebooks.children) item.removeAttribute('aria-current');
      control.setAttribute('aria-current', 'page');
      workspace.classList.remove('elephant-reading');
      search.value = '';
      refreshList();
      if (active.notebook !== name) selectNote(notes.find((note) => note.notebook === name));
    });
    if (name === notebook) control.setAttribute('aria-current', 'page');
    notebooks.append(control);
  }

  function updateScrollHint() {
    const remaining = reader.scrollHeight - reader.clientHeight - reader.scrollTop;
    scrollNext.hidden = reader.clientHeight === 0 || remaining <= 2;
    if (scrollNext.hidden && document.activeElement === scrollNext) reader.focus({ preventScroll: true });
  }

  reader.addEventListener('scroll', updateScrollHint, { passive: true });
  new ResizeObserver(updateScrollHint).observe(reader);
  scrollNext.addEventListener('click', () => {
    const reduce = reducedMotion.matches || document.documentElement.classList.contains('game-reduce-motion');
    reader.scrollBy({ top: reader.clientHeight * 0.85, behavior: reduce ? 'auto' : 'smooth' });
  });

  search.addEventListener('input', refreshList);
  byId('elephant-back').addEventListener('click', () => {
    workspace.classList.remove('elephant-reading');
    (list.querySelector('[aria-current]:not([hidden])') ?? search).focus();
  });

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    if (panel.hidden || desktopShell.hidden || !AppStore.isInstalled('elephant-notes')) return;
    const correctAccount = accountField.value.trim().toLowerCase() === account;
    if (!correctAccount || passwordField.value !== password) {
      error.textContent = '账号或密码不对，再试一次。';
      (correctAccount ? passwordField : accountField).focus();
      return;
    }
    setAccess(true);
    list.querySelector('[aria-current]')?.focus({ preventScroll: true });
  });
  login.addEventListener('input', () => { error.textContent = ''; });
  byId('elephant-logout').addEventListener('click', () => {
    setAccess(false);
    accountField.focus();
  });
  byId('lock-computer').addEventListener('click', () => setAccess(false));
  setAccess(loggedIn);
})();
