(() => {
  const panel = byId('settings-view');
  const settingsKey = 'yubao-office:settings-v1';
  const keys = {
    game: 'yubao-office:proof-v2',
    desktop: 'yubao-office:icons',
    chat: 'yubao:chat:v1',
    browser: 'yubao:browser:v1',
    settings: settingsKey,
  };
  const backupType = 'our-work-is-language';
  const defaults = { textSize: 'normal', reduceMotion: false };
  const numberOfCases = CASES.length;
  const caseIds = CASES.map((file) => new Set(unitsOf(file).map(({ id }) => id)));
  for (const id of Object.keys(LEGACY_LIBRARY_MARKS)) caseIds[0].add(id);
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isString = (value) => typeof value === 'string';
  const isBoolean = (value) => typeof value === 'boolean';
  const isInteger = (value) => Number.isInteger(value) && value >= 0;
  const isPositiveInteger = (value) => isInteger(value) && value > 0;
  const isStamp = (value) => Number.isFinite(value) && value >= 0 && value <= 8.64e15;
  const isCase = (value) => isInteger(value) && value < numberOfCases;
  const either = (value, check) => value === undefined || check(value);
  const arrayOf = (value, check) => Array.isArray(value) && value.every(check);
  const mapOf = (value, check) => isObject(value) && Object.entries(value).every(([key, item]) => check(item, key));
  const stringFields = (value, fields) => fields.every((key) => isString(value[key]));

  function validSettings(value) {
    return isObject(value) && ['normal', 'large'].includes(value.textSize) && isBoolean(value.reduceMotion);
  }

  function getSettings() {
    try {
      const value = JSON.parse(localStorage.getItem(settingsKey));
      if (validSettings(value)) return value;
    } catch {}
    return { ...defaults };
  }

  function applySettings(value) {
    document.documentElement.dataset.gameTextSize = value.textSize;
    document.documentElement.classList.toggle('game-reduce-motion', value.reduceMotion);
  }

  const state = getSettings();
  applySettings(state);
  if (!panel) return;

  function validMarks(marks, index) {
    return arrayOf(marks, (mark) => caseIds[index].has(mark)) && new Set(marks).size === marks.length;
  }

  function validAttachment(attachment, index) {
    return isCase(index) && isObject(attachment) && isString(attachment.name)
      && isPositiveInteger(attachment.attempt) && validMarks(attachment.marks, index);
  }

  function validNewMailAttachment(attachment) {
    return isObject(attachment) && (
      (attachment.type === JIHE_VOLUNTEER.key && validVolunteerForm(attachment.values))
      || (attachment.type === 'download' && stringFields(attachment, ['key', 'name']) && ['doc', 'txt'].includes(attachment.fileType))
    );
  }

  function validMessage(message) {
    return isObject(message) && stringFields(message, ['sourceId', 'to', 'subject', 'body'])
      && isStamp(message.stamp) && either(message.index, isCase)
      && either(message.newMail, isBoolean)
      && (message.attachment === null || validAttachment(message.attachment, message.index)
        || (message.newMail === true && validNewMailAttachment(message.attachment)));
  }

  function validSent(message) {
    return validMessage(message) && isString(message.id) && (message.index === undefined
      || (isObject(message.result) && isBoolean(message.result.passed)
        && isInteger(message.result.missing) && isInteger(message.result.extra) && message.attachment !== null));
  }

  function validRecord(record, index) {
    if (!isObject(record) || !isBoolean(record.sealed) || !validMarks(record.marks, index)) return false;
    const validChange = (change) => isObject(change) && caseIds[index].has(change.id) && isBoolean(change.before);
    return arrayOf(record.history, validChange) && arrayOf(record.future, validChange);
  }

  function validGame(value) {
    return isObject(value) && isCase(value.active)
      && Array.isArray(value.records) && value.records.length === numberOfCases && value.records.every(validRecord)
      && either(value.volunteerForm, validVolunteerForm)
      && arrayOf(value.downloaded, isCase) && arrayOf(value.rulesDownloaded, isCase) && arrayOf(value.read, isString)
      && mapOf(value.drafts, (draft, id) => validMessage(draft) && draft.sourceId === id)
      && arrayOf(value.outbox, validSent)
      && mapOf(value.localReports, (report, index) => /^(0|[1-9]\d*)$/.test(index) && validAttachment(report, Number(index)))
      && arrayOf(value.storyInbox, (mail) => isObject(mail) && stringFields(mail, ['id', 'from', 'address', 'subject', 'preview'])
        && isStamp(mail.stamp) && arrayOf(mail.body, isString));
  }

  function validDesktop(value) {
    const fraction = (position) => Number.isFinite(position) && position >= 0 && position <= 1;
    const point = (item) => isObject(item) && fraction(item.x) && fraction(item.y);
    return isObject(value) && either(value.positions, (items) => mapOf(items, point))
      && either(value.favorites, (keys) => arrayOf(keys, isString))
      && either(value.shortcuts, (items) => mapOf(items, point)) && either(value.dock, (dock) => arrayOf(dock, isString));
  }

  function validChat(value) {
    return isObject(value) && (value.selected === null || isString(value.selected))
      && mapOf(value.changes, (messages) => arrayOf(messages, (message) => isObject(message)
        && stringFields(message, ['text', 'time']) && either(message.from, isString)))
      && mapOf(value.triggered, isBoolean) && mapOf(value.last, isStamp)
      && either(value.contacts, (contacts) => arrayOf(contacts, isString))
      && either(value.likes, (likes) => arrayOf(likes, isString));
  }

  function validHistory(history) {
    return isObject(history) && isInteger(history.index)
      && arrayOf(history.entries, (entry) => isObject(entry) && (entry.type === 'start'
        || (entry.type === 'page' && isString(entry.id))
        || (['search', 'missing'].includes(entry.type) && isString(entry.text))))
      && history.index < history.entries.length;
  }

  function validBrowser(value) {
    if (!isObject(value) || (value.bookmarks !== undefined && !arrayOf(value.bookmarks, isString))) return false;
    if (value.tabs === undefined) return validHistory(value);
    if (!arrayOf(value.tabs, (tab) => validHistory(tab) && isPositiveInteger(tab.id))
      || !isPositiveInteger(value.nextId) || !isPositiveInteger(value.activeId)) return false;
    const ids = value.tabs.map(({ id }) => id);
    return new Set(ids).size === ids.length && ids.includes(value.activeId) && ids.every((id) => id < value.nextId);
  }

  function hasUnsafeProperty(value) {
    const left = [value];
    while (left.length) {
      const current = left.pop();
      if (current === null || typeof current !== 'object') continue;
      for (const [key, item] of Object.entries(current)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true;
        if (item !== null && typeof item === 'object') left.push(item);
      }
    }
    return false;
  }

  function validateBackup(backup) {
    const check = { game: validGame, desktop: validDesktop, chat: validChat, browser: validBrowser, settings: validSettings };
    if (!isObject(backup) || backup.kind !== backupType || backup.version !== 1
      || !isObject(backup.data) || Object.keys(backup.data).some((name) => !Object.hasOwn(keys, name))
      || !Object.keys(backup.data).length || hasUnsafeProperty(backup)) return false;
    return Object.entries(backup.data).every(([name, value]) => value === null || check[name](value));
  }

  function writeGameStorage(values, clearLogin = false) {
    const changes = Object.entries(values).map(([key, value]) => ({
      storage: localStorage, key: keys[key], value: value === null ? null : JSON.stringify(value),
    }));
    if (clearLogin) {
      for (const key of ['yubao:mail', 'yubao:computer']) changes.push({ storage: sessionStorage, key, value: null });
    }
    const before = changes.map(({ storage, key }) => storage.getItem(key));
    try {
      for (const { storage, key } of changes) storage.removeItem(key);
      for (const { storage, key, value } of changes) if (value !== null) storage.setItem(key, value);
    } catch (error) {
      for (const { storage, key } of changes) storage.removeItem(key);
      changes.forEach(({ storage, key }, index) => {
        if (before[index] !== null) storage.setItem(key, before[index]);
      });
      throw error;
    }
  }

  const status = make('p', 'settings-status');
  status.setAttribute('role', 'status');

  function report(text, isError = false) {
    status.textContent = text;
    status.classList.toggle('settings-error', isError);
  }

  const dialog = make('dialog', 'settings-dialog');
  const dialogTitle = make('h2');
  dialogTitle.id = 'settings-confirm-title';
  const dialogText = make('p');
  dialogText.id = 'settings-confirm-description';
  dialog.setAttribute('aria-labelledby', dialogTitle.id);
  dialog.setAttribute('aria-describedby', dialogText.id);
  const dialogCancel = button('settings-button', '取消', () => dialog.close());
  dialogCancel.setAttribute('autofocus', '');
  let pending;
  const dialogConfirm = button('settings-button settings-primary', '', () => {
    const action = pending;
    dialog.close();
    action?.();
  });
  const actions = make('div', 'settings-actions');
  actions.append(dialogCancel, dialogConfirm);
  dialog.append(dialogTitle, dialogText, actions);
  document.body.append(dialog);
  dialog.addEventListener('close', () => { pending = undefined; });

  function confirm(title, message, confirmation, action) {
    pending = action;
    dialogTitle.textContent = title;
    dialogText.textContent = message;
    dialogConfirm.textContent = confirmation;
    dialog.showModal();
  }

  function exportBackup() {
    try {
      const data = Object.fromEntries(Object.entries(keys).map(([name, key]) =>
        [name, name === 'settings' ? state : JSON.parse(localStorage.getItem(key))]));
      const file = new Blob([JSON.stringify({ kind: backupType, version: 1, savedAt: new Date().toISOString(), data }, null, 2)], {
        type: 'application/json',
      });
      const location = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = location;
      link.download = '我们的工作是语言-存档.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(location), 1000);
      report('存档已导出。');
    } catch {
      report('无法读取当前存档。', true);
    }
  }

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.hidden = true;

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let backup;
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error('file size');
      backup = JSON.parse(await file.text());
      if (!validateBackup(backup)) throw new Error('invalid backup');
    } catch {
      report('存档文件无法读取或格式不受支持。', true);
      return;
    }
    confirm('导入这个存档？', '导入会替换当前存档对应的游戏数据，并重新打开桌面。', '导入存档', () => {
      try {
        writeGameStorage(backup.data);
        window.location.reload();
      } catch {
        report('存档导入失败。', true);
      }
    });
  });

  function resetProgress() {
    confirm('重置游戏进度？', '游戏进度、邮件、好友、朋友圈互动、浏览记录和桌面布局会恢复初始状态。电脑将回到锁屏。', '重置进度', () => {
      try {
        writeGameStorage({ game: null, desktop: null, chat: null, browser: null }, true);
        window.location.reload();
      } catch {
        report('无法重置游戏进度。', true);
      }
    });
  }

  function settingRow(label, control, help) {
    const row = make('label', 'settings-row');
    const copy = make('span', 'settings-row-copy');
    copy.append(make('strong', '', label));
    if (help) copy.append(make('span', '', help));
    row.append(copy, control);
    return row;
  }

  const fontSize = make('select', 'settings-select');
  for (const [value, title] of [['normal', '普通'], ['large', '较大']]) {
    const option = make('option', '', title);
    option.value = value;
    fontSize.append(option);
  }
  fontSize.value = state.textSize;
  const reduced = make('input', 'settings-toggle');
  reduced.type = 'checkbox';
  reduced.checked = state.reduceMotion;
  reduced.setAttribute('role', 'switch');

  function saveSettings() {
    state.textSize = fontSize.value;
    state.reduceMotion = reduced.checked;
    applySettings(state);
    try {
      localStorage.setItem(settingsKey, JSON.stringify(state));
      report('设置已保存。');
    } catch {
      report('设置已临时应用，无法保存。', true);
    }
  }
  fontSize.addEventListener('change', saveSettings);
  reduced.addEventListener('change', saveSettings);

  function setGameFullscreen(enabled) {
    if (enabled === Boolean(document.fullscreenElement)) return Promise.resolve();
    if (!document.fullscreenEnabled) return Promise.reject(new Error('Fullscreen unavailable'));
    return enabled ? document.documentElement.requestFullscreen() : document.exitFullscreen();
  }

  const fullscreenSelect = make('select', 'settings-select');
  for (const [value, label] of [['window', '窗口'], ['fullscreen', '全屏']]) {
    const option = make('option', '', label);
    option.value = value;
    fullscreenSelect.append(option);
  }
  function syncFullscreen() {
    fullscreenSelect.value = document.fullscreenElement ? 'fullscreen' : 'window';
  }
  fullscreenSelect.addEventListener('change', async () => {
    try {
      await setGameFullscreen(fullscreenSelect.value === 'fullscreen');
      report('');
    } catch {
      report('当前浏览器无法进入全屏。', true);
    }
    syncFullscreen();
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  syncFullscreen();

  const intro = byId('fullscreen-onboarding');
  const introKey = 'yubao:fullscreen-prompt';
  document.addEventListener('game-ready', () => {
    try { if (sessionStorage.getItem(introKey) === 'seen') return; } catch {}
    intro.showModal();
  }, { once: true });
  intro.addEventListener('close', () => {
    try { sessionStorage.setItem(introKey, 'seen'); } catch {}
    if (!byId('lock-screen').hidden) byId('computer-code').focus({ preventScroll: true });
  });
  byId('start-windowed').addEventListener('click', () => intro.close());
  byId('start-fullscreen').addEventListener('click', async () => {
    try {
      await setGameFullscreen(true);
      intro.close();
    } catch {
      byId('fullscreen-onboarding-status').textContent = '当前浏览器无法进入全屏，可以用窗口继续。';
    }
  });

  const appearance = make('section', 'settings-section');
  appearance.append(make('h2', '', '辅助功能'));
  const appearanceRows = make('div', 'settings-group');
  appearanceRows.append(settingRow('显示模式', fullscreenSelect), settingRow('界面文字大小', fontSize), settingRow('减少动画', reduced));
  appearance.append(appearanceRows);

  const storage = make('section', 'settings-section');
  storage.append(make('h2', '', '存档'));
  const storageRows = make('div', 'settings-group');
  const fileRow = make('div', 'settings-row');
  const fileCopy = make('span', 'settings-row-copy');
  fileCopy.append(make('strong', '', '备份文件'), make('span', '', '包括进度、邮件、聊天、浏览记录和桌面布局。'));
  const fileActions = make('div', 'settings-actions');
  fileActions.append(button('settings-button', '导出…', exportBackup), button('settings-button', '导入…', () => fileInput.click()));
  fileRow.append(fileCopy, fileActions);
  const resetRow = make('div', 'settings-row');
  const resetCopy = make('span', 'settings-row-copy');
  resetCopy.append(make('strong', '', '重置游戏进度'), make('span', '', '清除当前进度，保留界面设置。'));
  resetRow.append(resetCopy, button('settings-button settings-danger', '重置…', resetProgress));
  storageRows.append(fileRow, resetRow);
  storage.append(storageRows, fileInput);

  const sidebar = make('nav', 'settings-nav');
  sidebar.setAttribute('aria-label', '设置分类');
  const content = make('div', 'settings-content');
  const navigation = [
    { label: '辅助功能', icon: 'Aa', section: appearance },
    { label: '存档', icon: '↧', section: storage },
  ];
  for (const { label, icon, section } of navigation) {
    const tab = button('settings-nav-item', '', () => {
      for (const item of sidebar.children) item.removeAttribute('aria-current');
      tab.setAttribute('aria-current', 'page');
      content.replaceChildren(section, status);
      content.scrollTop = 0;
      status.textContent = '';
    });
    const marker = make('span', 'settings-nav-icon', icon);
    marker.setAttribute('aria-hidden', 'true');
    tab.append(marker, make('span', '', label));
    sidebar.append(tab);
  }
  panel.append(sidebar, content);
  sidebar.firstElementChild.click();
})();
