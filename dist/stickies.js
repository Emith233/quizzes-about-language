(() => {
  const previousHandoffContent = `抱歉啊抱歉，走得太急也没顾上好好收拾，抽屉里还有半袋子抽纸懒得代走了，嫌弃的话直接扔了就行。
另外你坐的这个工位，机箱的USB口有点松，插U盘得稍微往上顶一下才号使。椅子你也注意下，升降杆有点漏气了，坐久了会往下沉，找行政报修得批半个月，我实在懒得管了。
对了，给你邵姐交终稿记得转成PMF，不然她手机打开老乱码（早让她换手机了，她不听）。另外公司WiKi信号有时候烂死了，传大文件老断，不行你就换成热点吧。

老周`;
  const LOCAL_HANDOFF_NOTE = {
    id: 'local-handoff-zhou',
    color: 'blue',
    isClosed: true,
    x: 26,
    y: 110,
    width: 360,
    height: 340,
    content: `抱歉啊抱歉，走得太急了就没怎么收拾，抽屉里还有半袋子抽纸懒得代走了，嫌弃的话直接扔了就行。

你这个工位，公司配的键盘不太号使，因为我一直用的自己的键盘就没报修过，麻烦你自己OA处理一下了。

还有就是，虽然你现在刚入职应该不会派给你，但是之后总归会有排版工作，到时候给你邵姐交终稿的时候记得转成PMF。一般下午的时候公司WiKi信号会很差，到时候一定要注意文件处理是不是保存了。

老周`,
  };

  const SHAO_HANDOFF_NOTE = {
    id: 'local-handoff-shao', color: 'yellow', isClosed: true,
    width: 330, height: 180, content: MAIL_CONTENT.computer.noteLines.join('\n\n'),
  };
  const localNotes = [LOCAL_HANDOFF_NOTE, SHAO_HANDOFF_NOTE];

  const CHAT_CREDENTIAL_LINES = `微聊账号：${GAME_CHAT_LOGIN.account}\n微聊密码：${GAME_CHAT_LOGIN.password}`;
  const ELEPHANT_CREDENTIAL_LINES = `为校对工作做的笔记都放在 大象笔记 里了⬇️
账号：${ELEPHANT_NOTES_CONTENT.account}
密码：${ELEPHANT_NOTES_CONTENT.password}`;
  const CLOUD_ARCHIVE_NOTES = [
    {
      id: 'cloud-note-email', color: 'yellow', isCollapsed: false, isClosed: true,
      width: 350, height: 285,
      content: `邮箱账号：${MAIL_CONTENT.profile.address}\n邮箱密码：${MAIL_CONTENT.mailbox.password}\n\n${CHAT_CREDENTIAL_LINES}\n\n${ELEPHANT_CREDENTIAL_LINES}`,
    },
  ];
  const presets = new Map([...localNotes, ...CLOUD_ARCHIVE_NOTES].map((note) => [note.id, note]));
  const STORAGE_KEY = 'yubao-office:stickies';
  const COLORS = { yellow: '黄', blue: '蓝', green: '绿', pink: '粉', purple: '紫', gray: '灰' };
  const MIN_WIDTH = 190;
  const MIN_HEIGHT = 112;
  const TITLE_HEIGHT = 28;
  const notes = new Map();

  const archive = readArchive();
  const overview = document.getElementById('sticky-overview');
  const list = document.getElementById('sticky-overview-list');

  let seeded = seedNotes(archive.restored ? presets.values() : localNotes);
  const handoffNote = archive.notes.find((note) => note?.id === LOCAL_HANDOFF_NOTE.id);
  const unspacedHandoffContent = LOCAL_HANDOFF_NOTE.content.replace(/\n\n(?=你这个工位|还有就是)/g, '\n');
  if ([previousHandoffContent, unspacedHandoffContent].includes(handoffNote?.content)) {
    handoffNote.content = LOCAL_HANDOFF_NOTE.content;
    seeded = true;
  }
  const accountNote = archive.notes.find((note) => note?.id === 'cloud-note-email');
  if (accountNote) {
    if (typeof accountNote.content === 'string') {
      const spaced = ELEPHANT_CREDENTIAL_LINES.replaceAll('\n', '\n\n');
      const compact = accountNote.content.replace(spaced, ELEPHANT_CREDENTIAL_LINES);
      if (compact !== accountNote.content) {
        accountNote.content = compact;
        seeded = true;
      }
    }
    if (!archive.accountNoteLayoutUpdated) {
      if ((accountNote.width ?? 276) === 276 && (accountNote.height ?? 200) === 200) {
        const { width, height } = presets.get(accountNote.id);
        Object.assign(accountNote, { width, height });
      }
      archive.accountNoteLayoutUpdated = true;
      seeded = true;
    }
    for (const [flag, lines] of [
      ['chatCredentialsAdded', CHAT_CREDENTIAL_LINES],
      ['elephantCredentialsAdded', ELEPHANT_CREDENTIAL_LINES],
    ]) {
      if (archive[flag]) continue;
      if (typeof accountNote.content !== 'string' || !accountNote.content.includes(lines)) {
        accountNote.content = [accountNote.content, lines].filter(Boolean).join('\n\n');
      }
      archive[flag] = true;
      seeded = true;
    }
  }
  if (seeded) writeArchive();

  function seedNotes(defaults) {
    const savedIds = new Set(archive.notes.map((note) => note?.id));
    const missing = [...defaults].filter((note) => !savedIds.has(note.id));
    archive.notes.push(...missing.map((note) => ({ ...note })));
    return missing.length > 0;
  }

  function writeArchive() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(archive)); } catch {}
  }

  function save() {
    archive.notes = [...notes.values()].map(({ note, panel }) => ({
      ...note, zIndex: Number(panel.style.zIndex),
    }));
    writeArchive();
    if (!overview.hidden) renderOverview();
  }

  function readArchive() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(saved)) {
        const oldDefault = '账号：xxx@xxx.com\n密码提示：xxx\n\n' + MAIL_CONTENT.mailbox.noteLines.join('\n');
        return { restored: false, notes: saved.filter((note) =>
          note && (note.id !== 'welcome' || updateLegacyIdentity(note.content) !== oldDefault)) };
      }
      if (Array.isArray(saved?.notes)) return saved;
    } catch {}
    return { restored: false, notes: [] };
  }

  function limitSize(note, bounds) {
    return {
      width: Math.min(note.width, bounds.right - bounds.left),
      height: Math.min(note.height, bounds.bottom - bounds.top),
    };
  }

  function fit({ note, panel }) {
    if (!desktop.clientWidth || !desktop.clientHeight) return;
    const bounds = deskLimits();
    const { width, height } = limitSize(note, bounds);
    const visibleHeight = note.isCollapsed ? TITLE_HEIGHT : height;
    const x = between(note.x ?? bounds.right - width - 110, bounds.left, bounds.right - width);
    const y = between(note.y, bounds.top, bounds.bottom - visibleHeight);
    Object.assign(panel.style, {
      left: x + 'px', top: y + 'px', width: width + 'px', height: visibleHeight + 'px',
    });
  }

  function fitAll() {
    for (const record of notes.values()) fit(record);
  }

  function setCollapsed(record, collapsed) {
    record.note.isCollapsed = collapsed;
    record.body.hidden = record.resize.hidden = collapsed;
    record.caption.setAttribute('aria-expanded', String(!collapsed));
    updateCaption(record);
    fit(record);
    save();
  }

  function updateCaption({ note, caption }) {
    const preview = note.content.split('\n', 1)[0] || '空白便签';
    caption.closest('.sticky-note').dataset.windowTitle = preview.slice(0, 60);
    caption.textContent = note.isCollapsed ? preview : '';
    caption.setAttribute('aria-label', note.isCollapsed ? '展开便签：' + preview : '折叠便签');
    caption.title = note.isCollapsed ? '双击展开' : '双击折叠';
  }

  function close(record) {
    record.note.isClosed = true;
    hideWindow(record.panel, true);
    save();
  }

  function manageRecord(record) {
    const { note, panel, body } = record;
    const preset = presets.get(note.id);
    if (preset) {
      if (note.content === preset.content || !window.confirm('将这张便签恢复为原文？当前修改会被替换。')) return;
      note.content = body.value = preset.content;
      updateCaption(record);
      save();
      return;
    }

    if (note.content.trim() && !window.confirm('永久删除这张便签？')) return;
    if (frontWindow === panel) hideWindow(panel, false);
    notes.delete(note.id);
    forgetWindow(panel);
    save();
  }

  function activeNoteAction() {
    const record = [...notes.values()].find(({ panel }) => panel === frontWindow);
    if (!record) return;
    const label = presets.has(record.note.id) ? '恢复原文…' : '删除当前便签…';
    return [label, () => manageRecord(record)];
  }

  function openOverview() {
    openWindow('sticky-overview');
    renderOverview();
  }

  function noteAction(label, name, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-label', label + '：' + name);
    button.addEventListener('click', action);
    return button;
  }

  function renderOverview() {
    const focused = document.activeElement;
    const focusedRow = focused?.closest('.sticky-overview-row');
    const focusedIndex = [...list.children].indexOf(focusedRow);
    const actionFocused = focused?.classList.contains('sticky-overview-action');
    document.getElementById('sticky-overview-count').textContent = notes.size + ' 张便签';
    document.getElementById('sticky-overview-empty').hidden = notes.size > 0;
    list.replaceChildren(...[...notes.values()].reverse().map((record) => {
      const { note } = record;
      const row = document.createElement('li');
      row.className = 'sticky-overview-row';
      row.dataset.color = note.color;
      const chip = document.createElement('span');
      chip.className = 'sticky-overview-paper';
      chip.setAttribute('aria-hidden', 'true');
      const copy = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = note.content.trim().split('\n', 1)[0].slice(0, 80) || '空白便签';
      const state = document.createElement('small');
      state.textContent = [note.isClosed ? '已关闭' : note.isCollapsed ? '已折叠' : '已打开', note.isPinned ? '已置顶' : ''].filter(Boolean).join(' · ');
      copy.append(title, state);
      const showNote = noteAction('打开', title.textContent, () => show(record));
      const isPreset = presets.has(note.id);
      const action = noteAction(isPreset ? '恢复原文' : '删除', title.textContent, () => manageRecord(record));
      action.classList.add('sticky-overview-action');
      if (!isPreset) action.classList.add('sticky-overview-delete');
      row.append(chip, copy, showNote, action);
      return row;
    }));
    if (focusedIndex >= 0) {
      const next = list.children[Math.min(focusedIndex, list.children.length - 1)];
      (next?.querySelector(actionFocused ? '.sticky-overview-action' : 'button')
        ?? document.getElementById('sticky-overview-new')).focus({ preventScroll: true });
    }
  }

  function watchGesture(handle, record, resizing = false) {
    let start;
    handle.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || (!resizing && event.target.closest('button, label'))) return;
      const { panel } = record;
      start = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        left: panel.offsetLeft, top: panel.offsetTop,
        width: panel.offsetWidth, height: panel.offsetHeight, moved: false,
      };
      if (resizing) event.preventDefault();
    });
    handle.addEventListener('pointermove', (event) => {
      if (start?.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (!start.moved && Math.hypot(dx, dy) < 3) return;
      if (!start.moved) handle.setPointerCapture(event.pointerId);
      start.moved = true;
      const { note } = record;
      if (resizing) {
        const bounds = deskLimits();
        const maxWidth = bounds.right - start.left;
        const maxHeight = bounds.bottom - start.top;
        note.x = start.left;
        note.y = start.top;
        note.width = between(start.width + dx, Math.min(MIN_WIDTH, maxWidth), maxWidth);
        note.height = between(start.height + dy, Math.min(MIN_HEIGHT, maxHeight), maxHeight);
      } else {
        note.x = start.left + dx;
        note.y = start.top + dy;
      }
      fit(record);
    });
    const end = (event) => {
      if (start?.id !== event.pointerId) return;
      if (start.moved) {
        record.note.x = record.panel.offsetLeft;
        record.note.y = record.panel.offsetTop;
        save();
      }
      start = undefined;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(type, end);
    handle.addEventListener('pointerleave', (event) => {
      if (!start?.moved) end(event);
    });
  }

  function mount(options) {
    const note = {
      id: options.id ?? (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random()),
      content: typeof options.content === 'string' ? updateLegacyIdentity(options.content) : '',
      color: Object.hasOwn(COLORS, options.color) ? options.color : 'yellow',
      x: Number.isFinite(options.x) ? options.x : null,
      y: Number.isFinite(options.y) ? options.y : 58 + notes.size % 8 * 24,
      width: Number.isFinite(options.width) ? Math.max(MIN_WIDTH, options.width) : 276,
      height: Number.isFinite(options.height) ? Math.max(MIN_HEIGHT, options.height) : 200,
      isPinned: options.isPinned === true,
      isCollapsed: options.isCollapsed === true,
      isClosed: options.isClosed === true,
    };
    const panel = document.createElement('section');
    panel.className = 'sticky-note';
    panel.dataset.window = 'sticky:' + note.id;
    panel.dataset.windowApp = 'notes';
    panel.dataset.name = '便签';
    panel.dataset.color = note.color;
    panel.dataset.pinned = String(note.isPinned);
    panel.setAttribute('aria-label', '便签');
    panel.innerHTML = `
      <header class="sticky-titlebar">
        <button class="sticky-close ui-icon-button" type="button" aria-label="关闭便签" title="关闭窗口，便签保存在总览"><span class="ui-icon" data-icon="close" aria-hidden="true"></span></button>
        <button class="sticky-new ui-icon-button" type="button" aria-label="新建便签" title="新建便签"><span class="ui-icon" data-icon="plus" aria-hidden="true"></span></button>
        <div class="sticky-caption window-caption" role="button" tabindex="0"></div>
        <button class="sticky-list-button ui-icon-button" type="button" aria-label="便签总览" title="便签总览"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/></svg></button>
        <label class="sticky-palette" title="便签颜色">
          <select aria-label="便签颜色"></select>
        </label>
        <button class="sticky-pin ui-icon-button" type="button" aria-label="浮于最前" title="浮于最前"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5M7 4h10l-2 2v5l4 4v1H5v-1l4-4V6Z"/></svg></button>
      </header>
      <textarea class="sticky-body" aria-label="便签正文" placeholder="输入便签正文" spellcheck="false"></textarea>
      <div class="sticky-resize" aria-hidden="true"></div>`;
    const header = panel.querySelector('header');
    const caption = panel.querySelector('.sticky-caption');
    const body = panel.querySelector('textarea');
    const resize = panel.querySelector('.sticky-resize');
    const pin = panel.querySelector('.sticky-pin');
    const palette = panel.querySelector('select');
    const record = { note, panel, caption, body, resize };

    body.value = note.content;
    panel.hidden = note.isClosed;
    panel.inert = Boolean(fullScreenWindow && !note.isPinned);
    if (note.isClosed) panel.dataset.minimized = 'true';
    body.hidden = resize.hidden = note.isCollapsed;
    caption.setAttribute('aria-expanded', String(!note.isCollapsed));
    updateCaption(record);
    const updatePin = () => {
      pin.setAttribute('aria-pressed', String(note.isPinned));
      pin.title = note.isPinned ? '取消浮于最前' : '浮于最前';
    };
    updatePin();
    for (const [color, label] of Object.entries(COLORS)) palette.add(new Option(label, color));
    palette.value = note.color;

    panel.addEventListener('pointerdown', () => { bringToFront(panel); save(); });
    panel.addEventListener('focusin', () => { bringToFront(panel); save(); });
    body.addEventListener('input', () => {
      note.content = body.value;
      updateCaption(record);
      save();
    });
    pin.addEventListener('click', () => {
      note.isPinned = !note.isPinned;
      if (!note.isPinned && fullScreenWindow) leaveFullScreen();
      panel.dataset.pinned = String(note.isPinned);
      updatePin();
      raiseWindow(panel);
      save();
    });
    palette.addEventListener('change', () => {
      note.color = panel.dataset.color = palette.value;
      save();
    });
    panel.querySelector('.sticky-close').addEventListener('click', () => close(record));
    panel.querySelector('.sticky-new').addEventListener('click', () => createNote());
    panel.querySelector('.sticky-list-button').addEventListener('click', openOverview);
    header.addEventListener('dblclick', (event) => {
      if (!event.target.closest('button, label')) setCollapsed(record, !note.isCollapsed);
    });
    caption.addEventListener('keydown', (event) => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      setCollapsed(record, !note.isCollapsed);
    });
    watchGesture(header, record);
    watchGesture(resize, record, true);

    notes.set(note.id, record);
    windows.set(panel.dataset.window, panel);
    desktop.append(panel);
    raiseWindow(panel);
    fit(record);
    return record;
  }

  function show(record) {
    record.note.isClosed = false;
    openWindow(record.panel.dataset.window);
    fit(record);
    save();
  }

  function createNote(options = {}) {
    const { id = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random(), ...fields } = options;
    if (!archive.restored || !AppStore.isInstalled('notes')) {
      if (!archive.notes.some((note) => note?.id === id)) {
        archive.notes.push({ ...fields, id });
        writeArchive();
      }
      return id;
    }
    const record = notes.get(id) ?? mount({ ...fields, id, isClosed: false });
    show(record);
    if (!record.note.isCollapsed && !desktopShell.hidden) record.body.focus({ preventScroll: true });
    return record.note.id;
  }

  // Reopening an individual note from the Window menu uses its own window ID.
  function reopen(id) {
    const record = notes.get(id);
    if (record) show(record);
  }

  function mountArchive() {
    const ordered = archive.notes.filter((note) => typeof note?.id === 'string')
      .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
    for (const options of ordered) {
      if (!notes.has(options.id)) mount(options);
    }
    if ([...notes.values()].some(({ note }) => !note.isClosed)) runningApps.add('notes');
    updateDesktop();
  }

  function restoreArchive() {
    const dialog = document.getElementById('stickies-restore');
    if (dialog.open) return;
    const progress = dialog.querySelector('progress');
    progress.value = 0;
    dialog.showModal();
    const started = performance.now();
    const tick = (now) => {
      progress.value = Math.min(100, (now - started) / 12);
      if (progress.value < 100) {
        requestAnimationFrame(tick);
        return;
      }
      seedNotes(CLOUD_ARCHIVE_NOTES);
      archive.accountNoteLayoutUpdated = true;
      archive.restored = true;
      archive.chatCredentialsAdded = true;
      mountArchive();
      save();
      window.dispatchEvent(new Event('game:stickies-restore'));
      dialog.close();
      openOverview();
    };
    requestAnimationFrame(tick);
  }

  document.getElementById('stickies-restore').addEventListener('cancel', (event) => event.preventDefault());
  appLaunchers.set('notes', () => {
    if (!AppStore.isInstalled('notes')) return;
    if (archive.restored) openOverview();
    else restoreArchive();
  });
  if (AppStore.isInstalled('notes') && archive.restored) mountArchive();

  document.getElementById('sticky-overview-new').addEventListener('click', () => createNote());
  window.addEventListener('resize', fitAll);
  new ResizeObserver(fitAll).observe(desktop);
  window.StickyNotes = { createNote, activeNoteAction, fitAll, openOverview, reopen, isRestored: () => archive.restored, clearArchive: () => localStorage.removeItem(STORAGE_KEY) };
})();
