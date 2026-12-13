(() => {
  const panel = byId('settings-view');
  const settingsKey = 'yubao-office:settings-v1';
  const keys = {
    game: 'yubao-office:proof-v2',
    desktop: 'yubao-office:icons',
    chat: 'yubao:chat:v1',
    browser: 'yubao:browser:v1',
    ermian: ermianStateKey,
    clock: gameClockKey,
    bmail: 'yubao-office:bmail',
    treehole: 'yubao-office:treehole',
    apps: 'yubao-office:app-store',
    appDownloads: 'yubao-office:app-store-downloads',
    stickies: 'yubao-office:stickies',
    mindflow: 'yubao-office:mindflow-notes',
    settings: settingsKey,
  };
  const resetChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('yubao:reset-progress') : null;
  const introKey = 'yubao:fullscreen-prompt';
  const backupSession = new Map([
    ...[...persistentSessionKeys].map((key) => [key, 'yes']),
    [introKey, 'seen'],
  ]);
  const backupType = 'our-work-is-language';
  const defaults = GameAudio.defaults;
  const volumeKeys = Object.keys(defaults);
  const numberOfCases = CASES.length;
  const caseIds = CASES.map((file) => new Set(unitsOf(file).map(({ id }) => id)));
  for (const id of Object.keys(LEGACY_LIBRARY_MARKS)) caseIds[0].add(id);
  caseIds[4].add('resume-wms');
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

  function validAudioSettings(value) {
    return isObject(value) && volumeKeys.every((key) => isInteger(value[key]) && value[key] <= 100);
  }

  function validSettings(value) {
    return validAudioSettings(value) || (isObject(value) && volumeKeys.every((key) => !Object.hasOwn(value, key))
      && ['normal', 'large'].includes(value.textSize) && isBoolean(value.reduceMotion));
  }

  function getSettings() {
    try {
      const value = JSON.parse(localStorage.getItem(settingsKey));
      if (validAudioSettings(value)) return Object.fromEntries(volumeKeys.map((key) => [key, value[key]]));
    } catch {}
    return { ...defaults };
  }

  const state = getSettings();
  GameAudio.setVolumes(state);
  if (!panel) return;

  function validMarks(marks, index) {
    return arrayOf(marks, (mark) => caseIds[index].has(mark)) && new Set(marks).size === marks.length;
  }

  function validAttachment(attachment, index) {
    if (!isObject(attachment) || !isString(attachment.name) || !isPositiveInteger(attachment.attempt)) return false;
    const archived = attachment.legacyCase ?? (attachment.legacyReading ? 1 : undefined);
    const marks = archived === undefined
      ? isCase(index) && validMarks(attachment.marks, index)
      : isCase(archived) && arrayOf(attachment.marks, isString);
    return marks
      && either(attachment.greetingText, isString);
  }

  function validMizuAnswers(answers) {
    return arrayOf(answers, (answer) => isString(answer) && answer.length <= 500) && answers.length === 3;
  }

  function validNewMailAttachment(attachment) {
    return isObject(attachment) && (
      (attachment.type === JIHE_VOLUNTEER.key && validVolunteerForm(attachment.values))
      || (attachment.type === MIZU_ANSWER_FILE.key && validMizuAnswers(attachment.values))
      || (attachment.type === 'download' && stringFields(attachment, ['key', 'name']) && ['doc', 'txt', 'pdf', 'png', 'form'].includes(attachment.fileType))
    );
  }

  function validMessage(message) {
    return isObject(message) && stringFields(message, ['sourceId', 'to', 'subject', 'body'])
      && isStamp(message.stamp) && either(message.index, (index) => index === null || isCase(index))
      && either(message.newMail, isBoolean)
      && (message.attachment === null || validAttachment(message.attachment, message.index)
        || (message.newMail === true && validNewMailAttachment(message.attachment)));
  }

  function validSent(message) {
    return validMessage(message) && isString(message.id)
      && either(message.receiptAt, (time) => isStamp(time) && time >= message.stamp)
      && either(message.nextTaskAt, (time) => isStamp(time) && time > message.receiptAt)
      && (message.index === undefined
      || (isObject(message.result) && isBoolean(message.result.passed)
        && isInteger(message.result.missing) && isInteger(message.result.extra) && message.attachment !== null));
  }

  function validRecord(record, index) {
    if (!isObject(record) || !isBoolean(record.sealed) || !validMarks(record.marks, index)
      || !either(record.greetingText, isString)) return false;
    const validChange = (change) => isObject(change) && caseIds[index].has(change.id) && isBoolean(change.before)
      && either(change.ids, (ids) => validMarks(ids, index) && ids.includes(change.id));
    return arrayOf(record.history, validChange) && arrayOf(record.future, validChange);
  }

  function validGame(value) {
    return isObject(value) && isCase(value.active)
      && supportsDeskRecords(value.records) && value.active < value.records.length && value.records.every(validRecord)
      && either(value.started, isBoolean)
      && either(value.firstWorkMailAt, isStamp) && either(value.expenseWorkMailAt, isStamp)
      && either(value.finalReceiptReadAt, isStamp) && either(value.fatherClueAt, isStamp)
      && either(value.ending, (ending) => isString(ending) && Object.hasOwn(endingTitles, ending))
      && either(value.endingPending, (pending) => pending === true && Object.hasOwn(endingTitles, value.ending))
      && either(value.endingReplay, (replay) => replay === true && Object.hasOwn(endingTitles, value.ending) && !value.endingPending)
      && either(value.volunteerForm, validVolunteerForm)
      && either(value.mizuAnswers, validMizuAnswers)
      && either(value.jiheGuestAuthenticated, isBoolean)
      && either(value.mindflowEndings, (items) => arrayOf(items, (id) => Object.hasOwn(endingTitles, id)))
      && either(value.mindflowDiscoveries, (items) => arrayOf(items, isString))
      && either(value.mkEvidenceDownloads, (items) => arrayOf(items, (key) =>
        MAIL_CONTENT.mkEvidence.images.some((scan) => scan.key === key)))
      && either(value.chatDownloads, (items) => arrayOf(items, validChatFile))
      && either(value.timeMachineSignedIn, isBoolean)
      && either(value.carrotTrial, validCarrotTrial)
      && either(value.timeMachineSecretOpenedAt, isStamp)
      && either(value.cameraRingingFinished, isBoolean)
      && either(value.nostalgicMusic, isBoolean)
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
    return isObject(value) && either(value.appLocations, (items) => mapOf(items, (item) => ['desktop', 'dock'].includes(item)))
      && either(value.positions, (items) => mapOf(items, point))
      && either(value.favorites, (keys) => arrayOf(keys, isString))
      && either(value.shortcuts, (items) => mapOf(items, point)) && either(value.dock, (dock) => arrayOf(dock, isString));
  }

  const zhouChatStages = GAME_CHAT_CONTENT.find(({ key }) => key === 'zhou-ping').story.steps.length;
  const maxChatStage = Math.max(zhouChatStages, GAME_CHAT_CONTENT.find(({ key }) => key === 'maomi').followup.steps.length);
  const validChatFile = (key) => isString(key) && Object.hasOwn(GAME_CHAT_FILES, key);

  function validChat(value) {
    return isObject(value) && (value.selected === null || isString(value.selected))
      && mapOf(value.changes, (messages) => arrayOf(messages, (message) => isObject(message)
        && stringFields(message, ['text', 'time']) && either(message.at, isStamp) && either(message.from, isString)
        && either(message.storyKey, isString) && either(message.file, validChatFile)
        && either(message.attachment, (item) => isObject(item) && isString(item.name) && isBoolean(item.image))))
      && either(value.triggered, (items) => mapOf(items, isBoolean)) && mapOf(value.last, isStamp)
      && either(value.choices, (items) => mapOf(items, (index) => isInteger(index) && index < 3))
      && either(value.contacts, (contacts) => arrayOf(contacts, isString))
      && either(value.addedFriends, (keys) => arrayOf(keys, isString))
      && either(value.likes, (likes) => arrayOf(likes, isString))
      && either(value.read, (ids) => arrayOf(ids, isString))
      && either(value.favorites, (ids) => arrayOf(ids, isString))
      && either(value.unread, (ids) => arrayOf(ids, isString))
      && either(value.unreadCounts, (counts) => mapOf(counts, (count) => Number.isSafeInteger(count) && count > 0))
      && either(value.xuStage, (step) => isInteger(step) && step <= 4)
      && either(value.chenStage, (step) => isInteger(step) && step <= 8)
      && either(value.chenHelpStage, (step) => isInteger(step) && step <= 6)
      && either(value.zhouStage, (step) => isInteger(step) && step <= zhouChatStages)
      && either(value.yangDialogueUpdated, isBoolean)
      && either(value.yangStage, (step) => isInteger(step) && step <= GAME_CHAT_CONTENT.find(({ key }) => key === 'yang').story.steps.length + (value.yangDialogueUpdated ? 0 : 1))
      && either(value.xuDinnerStage, (step) => isInteger(step) && step <= maxChatStage)
      && either(value.xuDinnerAfterCamera, isBoolean)
      && either(value.xuCameraStage, (step) => isInteger(step) && step <= GAME_CHAT_CONTENT.find(({ key }) => key === 'maomi').cameraReaction.steps.length)
      && either(value.xuCameraDialogueUpdated, isBoolean)
      && either(value.chenDinnerAgreed, isBoolean)
      && either(value.xuDinnerOptions, (items) => arrayOf(items, (key) => ['chen', 'side', 'father'].includes(key)))
      && either(value.seenMoments, (ids) => arrayOf(ids, isString))
      && either(value.pending, (items) => mapOf(items, (message) => isObject(message) && isString(message.text)
        && isStamp(message.starts) && isStamp(message.due) && message.starts <= message.due
        && either(message.file, validChatFile)
        && either(message.nextStage, (step) => isInteger(step) && step <= maxChatStage)
        && either(message.storyKey, (key) => ['xuStage', 'chenStage', 'chenHelpStage', 'xuDinnerStage', 'xuCameraStage', 'yangStage', 'zhouStage'].includes(key))));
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
    const check = {
      game: validGame, desktop: validDesktop, chat: validChat, browser: validBrowser, settings: validSettings,
      ermian: (value) => {
        const goods = (items) => arrayOf(items, (slug) => ERMIAN_GOODS.some((item) => item.slug === slug && !item.unavailable));
        return isObject(value) && goods(value.cart) && either(value.ledgerFound, isBoolean)
          && arrayOf(value.orders, (order) => isObject(order) && goods(order.goods))
          && either(value.replies, (replies) => mapOf(replies, (messages, slug) =>
            /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
            && arrayOf(messages, (message) => isString(message) && message.length <= 500)));
      },
      clock: (value) => Number.isSafeInteger(value) && value > 0 && isStamp(value),
      apps: (value) => mapOf(value, isPositiveInteger),
      appDownloads: (value) => mapOf(value, isStamp),
      bmail: (value) => {
        const message = (item) => isObject(item) && isStamp(item.stamp)
          && stringFields(item, ['recipient', 'subject', 'body']) && either(item.sender, isString);
        return isObject(value) && isObject(value.draft) && arrayOf(value.sent, message)
          && arrayOf(value.inbox, message) && arrayOf(value.read, isString);
      },
      treehole: (value) => isObject(value) && (value.password === null || isString(value.password))
        && arrayOf(value.entries, (entry) => isObject(entry) && isStamp(entry.stamp)
          && stringFields(entry, ['id', 'title', 'body', 'mood'])),
      stickies: (value) => {
        const note = (item) => isObject(item) && stringFields(item, ['id', 'content']);
        return Array.isArray(value) ? arrayOf(value, note) : isObject(value) && arrayOf(value.notes, note);
      },
      mindflow: (value) => {
        const node = (item) => isObject(item) && isString(item.id) && Number.isFinite(item.x) && Number.isFinite(item.y);
        return isObject(value) && arrayOf(value.nodes, (item) => node(item) && either(item.userNote, isString))
          && either(value.seenNodes, (items) => arrayOf(items, isString))
          && either(value.seenStates, (items) => arrayOf(items, (entry) => Array.isArray(entry) && entry.length === 2
            && isString(entry[0]) && ['revealed', 'completed'].includes(entry[1])))
          && arrayOf(value.customNodes, (item) => node(item) && /^custom-\d+$/.test(item.id)
            && stringFields(item, ['title', 'content', 'color']));
      },
    };
    if (!isObject(backup) || backup.kind !== backupType || ![1, 2].includes(backup.version)
      || !isObject(backup.data) || Object.keys(backup.data).some((name) => !Object.hasOwn(keys, name))
      || !Object.keys(backup.data).length || hasUnsafeProperty(backup)) return false;
    if (!Object.entries(backup.data).every(([name, value]) => value === null || check[name](value))) return false;
    const exportedAt = typeof backup.savedAt === 'string' ? Date.parse(backup.savedAt) : NaN;
    if (backup.version === 1) return !backup.data.clock || (isStamp(exportedAt) && backup.data.clock <= exportedAt);
    return Number.isSafeInteger(backup.data.clock) && isStamp(exportedAt) && backup.data.clock <= exportedAt
      && isObject(backup.session) && Object.entries(backup.session).every(([key, value]) => backupSession.get(key) === value);
  }

  function rebaseBackupTime(data, savedAt, now) {
    if (!data.clock) return;
    const offset = now - Date.parse(savedAt);
    const shift = (item, fields) => {
      if (!item) return;
      for (const field of fields) {
        if (Number.isFinite(item[field])) item[field] += offset;
      }
    };
    data.clock += offset;
    if (data.clock <= 0) throw new Error('invalid clock');
    shift(data.game, ['firstWorkMailAt', 'expenseWorkMailAt', 'finalReceiptReadAt', 'fatherClueAt', 'timeMachineSecretOpenedAt']);
    for (const item of [
      ...Object.values(data.game?.drafts ?? {}), ...(data.game?.outbox ?? []), ...(data.game?.storyInbox ?? []),
      ...(data.bmail?.sent ?? []), ...(data.bmail?.inbox ?? []),
    ]) shift(item, ['stamp', 'receiptAt', 'nextTaskAt']);
    for (const messages of Object.values(data.chat?.changes ?? {})) {
      for (const message of messages) shift(message, ['at']);
    }
    for (const item of Object.values(data.chat?.pending ?? {})) shift(item, ['starts', 'due']);
    if (data.chat?.last) shift(data.chat.last, Object.keys(data.chat.last));
    if (data.appDownloads) shift(data.appDownloads, Object.keys(data.appDownloads));
  }

  function sessionChanges(values, fromDesktop = false) {
    return [...backupSession].flatMap(([key, expected]) => {
      const value = values[key] === expected || (key === sessionKeys.computer && fromDesktop) ? expected : null;
      const change = { storage: sessionStorage, key, value };
      return persistentSessionKeys.has(key)
        ? [change, { storage: localStorage, key, value: value ?? 'no' }]
        : [change];
    });
  }

  function restoreBackup(backup, fromDesktop) {
    const data = structuredClone(backup.data);
    rebaseBackupTime(data, backup.savedAt, Date.now());
    const changes = new Map(backup.version === 2
      ? progressToClear(localStorage)
        .filter(({ key }) => key !== achievementStorageKey)
        .map((item) => [item.key, item])
      : []);
    for (const [name, value] of Object.entries(data)) {
      const key = keys[name];
      changes.set(key, { storage: localStorage, key, value: value === null ? null : JSON.stringify(value) });
    }
    const session = backup.version === 2 ? sessionChanges(backup.session, fromDesktop) : [];
    session.push({ storage: sessionStorage, key: resumeDesktopKey, value: fromDesktop ? 'yes' : null });
    writeStorage([...changes.values(), ...session]);
  }

  function progressToClear(storage) {
    const changes = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key !== settingsKey && (key.startsWith('yubao-office:') || key.startsWith('yubao:'))) {
        changes.push({ storage, key, value: null });
      }
    }
    return changes;
  }

  function writeStorage(changes) {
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
        [name, JSON.parse(localStorage.getItem(key))]));
      data.settings = state;
      data.clock = gameClockOrigin;
      const session = Object.fromEntries([...backupSession].filter(([key, value]) =>
        persistentSessionKeys.has(key) ? readSession(key) : sessionStorage.getItem(key) === value));
      const file = new Blob([JSON.stringify({ kind: backupType, version: 2, savedAt: new Date().toISOString(), data, session }, null, 2)], {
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
    confirm('导入这个存档？', '导入会恢复存档里的游戏进度和时间，并重新打开游戏。', '导入存档', () => {
      try {
        const fromDesktop = !desktopShell.hidden && readSession(sessionKeys.computer);
        restoreBackup(backup, fromDesktop);
        window.AppStore.cancelDownloads();
        resetChannel?.postMessage({ type: 'restore-save', session: backup.version === 2 ? backup.session : null });
        window.location.reload();
      } catch {
        report('存档导入失败。', true);
      }
    });
  });

  resetChannel?.addEventListener('message', (event) => {
    const restoring = event.data?.type === 'restore-save';
    if (!restoring && event.data !== 'reset') return;
    try {
      if (!restoring) writeStorage(progressToClear(sessionStorage));
      else if (event.data.session) {
        writeStorage(sessionChanges(event.data.session).filter(({ storage }) => storage === sessionStorage));
      }
    } finally {
      window.AppStore.cancelDownloads();
      window.location.reload();
    }
  });

  function restartGame(startNew = false) {
    try {
      const session = progressToClear(sessionStorage);
      if (startNew) {
        if (sessionStorage.getItem(introKey) === 'seen') {
          const introChange = session.find(({ key }) => key === introKey);
          introChange.value = 'seen';
        }
      }
      writeStorage([...progressToClear(localStorage), ...session]);
      window.AppStore.cancelDownloads();
      resetChannel?.postMessage('reset');
      window.location.reload();
    } catch {
      report('无法重置游戏进度。', true);
      if (startNew) byId('title-start-status').textContent = '无法开始新游戏，请重试。';
    }
  }

  function resetProgress() {
    confirm('重置游戏进度？', '校对、邮件、下载、聊天、浏览记录和桌面布局会恢复初始状态。已安装的应用需要重新下载，便签和已解锁的成就会清空，电脑将回到锁屏。', '重置进度', () => restartGame());
  }

  byId('new-game').addEventListener('click', () => {
    if (!hasGameProgress() && !Achievements.hasUnlocked()) {
      restartGame(true);
      return;
    }
    confirm('开始新游戏？', '当前进度和已解锁的成就会清空。游戏进度可先在设置中导出。', '开始新游戏', () => restartGame(true));
  });
  function settingRow(label, control, help) {
    const row = make('label', 'settings-row');
    const copy = make('span', 'settings-row-copy');
    copy.append(make('strong', '', label));
    if (help) copy.append(make('span', '', help));
    row.append(copy, control);
    return row;
  }

  function saveSettings() {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(state));
      report('设置已保存。');
    } catch {
      report('设置已临时应用，无法保存。', true);
    }
  }

  function volumeRow(label, key) {
    const control = make('span', 'settings-volume');
    const slider = make('input', 'settings-slider');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = state[key];
    const value = make('span', 'settings-volume-value');
    value.setAttribute('aria-hidden', 'true');
    const showValue = () => {
      const percent = slider.value + '%';
      value.textContent = percent;
      slider.setAttribute('aria-valuetext', percent);
    };
    showValue();
    slider.addEventListener('input', () => {
      state[key] = slider.valueAsNumber;
      showValue();
      GameAudio.setVolumes(state);
    });
    slider.addEventListener('change', saveSettings);
    control.append(slider, value);
    return settingRow(label, control);
  }

  async function setGameFullscreen(enabled) {
    if (enabled === Boolean(document.fullscreenElement)) return;
    if (!document.fullscreenEnabled) throw new Error('Fullscreen unavailable');
    if (!enabled) return document.exitFullscreen();
    const options = mobileGameDisplay.matches ? { navigationUI: 'hide' } : undefined;
    await document.documentElement.requestFullscreen(options);
    if (!document.fullscreenElement) throw new Error('Fullscreen request declined');
    if (mobileGameDisplay.matches) {
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  }

  const fullscreenSelect = make('select', 'settings-select');
  for (const [value, label] of [['window', '窗口'], ['fullscreen', '全屏']]) {
    const option = make('option', '', label);
    option.value = value;
    fullscreenSelect.append(option);
  }
  const enterFullscreen = byId('mobile-fullscreen');
  mobileGameDisplay.addEventListener('change', syncFullscreen);
  function syncFullscreen() {
    enterFullscreen.hidden = !mobileGameDisplay.matches || Boolean(document.fullscreenElement);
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
  const mailPanel = byId('mail-window');
  let restoreFullscreenAfterLogin = false;
  let expandedMailForLogin = false;
  let exitingFullscreen = false;

  document.addEventListener('keydown', (event) => {
    if (document.fullscreenElement) exitingFullscreen = event.key === 'Escape';
  }, true);
  document.addEventListener('pointerdown', () => { exitingFullscreen = false; }, true);
  fullscreenSelect.addEventListener('change', () => {
    if (fullscreenSelect.value === 'window') exitingFullscreen = true;
  }, true);
  document.addEventListener('fullscreenchange', () => {
    syncFullscreen();
    if (mobileGameDisplay.matches || document.fullscreenElement || exitingFullscreen || !mailLogin.matches(':focus-within')) {
      exitingFullscreen = false;
      return;
    }
    // Some embedded browsers exit native fullscreen when an input receives focus.
    restoreFullscreenAfterLogin = true;
    expandedMailForLogin = fullScreenWindow !== mailPanel;
    if (expandedMailForLogin) toggleFullScreen(mailPanel);
  });
  mailLogin.addEventListener('submit', () => {
    if (!mailboxOpen || !restoreFullscreenAfterLogin) return;
    restoreFullscreenAfterLogin = false;
    if (fullScreenWindow !== mailPanel) return;
    setGameFullscreen(true).then(() => {
      if (expandedMailForLogin && fullScreenWindow === mailPanel) leaveFullScreen();
    }).catch(() => {
      // Keep the mail window expanded if the browser refuses to restore native fullscreen.
    });
  });
  syncFullscreen();

  const intro = byId('fullscreen-onboarding');
  document.addEventListener('game-ready', () => {
    if (resumingBackup) return;
    const canEnterMobileFullscreen = mobileGameDisplay.matches && document.fullscreenEnabled && !document.fullscreenElement;
    try { if (!canEnterMobileFullscreen && sessionStorage.getItem(introKey) === 'seen') return; } catch {}
    intro.showModal();
  }, { once: true });
  intro.addEventListener('close', () => {
    try { sessionStorage.setItem(introKey, 'seen'); } catch {}
    if (!byId('lock-screen').hidden) refreshLockMenu({ focus: true });
  });
  byId('start-windowed').addEventListener('click', () => intro.close());
  async function requestTitleFullscreen() {
    try {
      await setGameFullscreen(true);
      if (intro.open) intro.close();
    } catch {
      if (!intro.open) intro.showModal();
      byId('fullscreen-onboarding-status').textContent = mobileGameDisplay.matches
        ? '浏览器未开启全屏。请重试，或在系统浏览器中打开。'
        : '当前浏览器无法进入全屏，可以用窗口继续。';
    }
  }
  enterFullscreen.addEventListener('click', requestTitleFullscreen);
  byId('start-fullscreen').addEventListener('click', requestTitleFullscreen);

  const appearance = make('section', 'settings-section');
  appearance.append(make('h2', '', '显示'));
  const appearanceRows = make('div', 'settings-group');
  appearanceRows.append(settingRow('显示模式', fullscreenSelect));
  appearance.append(appearanceRows);

  const sound = make('section', 'settings-section');
  sound.append(make('h2', '', '声音'));
  const soundRows = make('div', 'settings-group');
  soundRows.append(volumeRow('总音量', 'masterVolume'), volumeRow('音乐', 'musicVolume'), volumeRow('音效', 'effectsVolume'));
  sound.append(soundRows);

  const storage = make('section', 'settings-section');
  storage.append(make('h2', '', '存档'));
  const storageRows = make('div', 'settings-group');
  const fileRow = make('div', 'settings-row');
  const fileCopy = make('span', 'settings-row-copy');
  fileCopy.append(make('strong', '', '备份文件'), make('span', '', '恢复游戏进度和应用安装状态。已解锁的成就保存在当前浏览器。'));
  const fileActions = make('div', 'settings-actions');
  fileActions.append(button('settings-button', '导出…', exportBackup), button('settings-button', '导入…', () => fileInput.click()));
  fileRow.append(fileCopy, fileActions);
  const resetRow = make('div', 'settings-row');
  const resetCopy = make('span', 'settings-row-copy');
  resetCopy.append(make('strong', '', '重置游戏进度'), make('span', '', '清除当前进度、便签、已安装应用和已解锁的成就，保留游戏设置。'));
  resetRow.append(resetCopy, button('settings-button settings-danger', '重置…', resetProgress));
  storageRows.append(fileRow, resetRow);
  storage.append(storageRows, fileInput);

  const sidebar = make('nav', 'settings-nav');
  sidebar.setAttribute('aria-label', '设置分类');
  const content = make('div', 'settings-content');
  const navigation = [
    { label: '显示', symbol: '▣', section: appearance },
    { label: '声音', symbol: '♪', section: sound },
    { label: '存档', icon: 'folder', section: storage },
  ];
  for (const { label, icon, symbol, section } of navigation) {
    const tab = button('settings-nav-item', '', () => {
      for (const item of sidebar.children) item.removeAttribute('aria-current');
      tab.setAttribute('aria-current', 'page');
      content.replaceChildren(section, status);
      content.scrollTop = 0;
      status.textContent = '';
    });
    const marker = make('span', 'settings-nav-icon');
    if (symbol) marker.textContent = symbol;
    else marker.append(makeUiIcon(icon));
    marker.setAttribute('aria-hidden', 'true');
    tab.append(marker, make('span', '', label));
    sidebar.append(tab);
  }
  panel.append(sidebar, content);
  sidebar.firstElementChild.click();

  const titleSettings = byId('title-settings');
  const titleSettingsButton = byId('open-title-settings');
  const settingsWindow = panel.parentElement;
  const originalParent = settingsWindow.parentElement;
  const nextWindow = settingsWindow.nextElementSibling;
  const otherControls = [...settingsWindow.querySelectorAll('.window-controls button:not([data-window-action="close"])')];
  let previousWindow;

  function openTitleSettings() {
    previousWindow = { hidden: settingsWindow.hidden, inert: settingsWindow.inert };
    byId('title-settings-body').append(settingsWindow);
    settingsWindow.hidden = false;
    settingsWindow.inert = false;
    otherControls.forEach((control) => { control.disabled = true; });
    lockScreen.inert = true;
    titleSettings.hidden = false;
    byId('close-title-settings').focus({ preventScroll: true });
  }

  function closeTitleSettings() {
    titleSettings.hidden = true;
    settingsWindow.hidden = previousWindow.hidden;
    settingsWindow.inert = previousWindow.inert;
    otherControls.forEach((control) => { control.disabled = false; });
    originalParent.insertBefore(settingsWindow, nextWindow);
    lockScreen.inert = false;
    titleSettingsButton.focus({ preventScroll: true });
  }

  titleSettingsButton.addEventListener('click', openTitleSettings);
  titleSettings.addEventListener('click', (event) => {
    if (event.target === titleSettings || event.target.closest('#close-title-settings')) {
      event.stopPropagation();
      closeTitleSettings();
    }
  }, true);
  document.addEventListener('keydown', (event) => {
    if (!titleSettings.hidden && !document.querySelector('dialog[open]')) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeTitleSettings();
      } else if (event.key === 'Tab') {
        const items = [...settingsWindow.querySelectorAll('button:not(:disabled), select, input:not([hidden])')]
          .filter((item) => item.getClientRects().length);
        const boundary = event.shiftKey ? items[0] : items.at(-1);
        if (document.activeElement === boundary) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    }
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key === ',' && !desktopShell.hidden) {
      event.preventDefault();
      openWindow('settings');
    }
  });
})();
