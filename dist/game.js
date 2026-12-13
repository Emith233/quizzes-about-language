const byId = (id) => document.getElementById(id);
const storageKey = 'yubao-office:proof-v2';
const draft = byId('doc-content');
const query = byId('query');

const GAME_CHAT_FILES = Object.freeze({
  'zhou-ping-statement': {
    name: '周平_陈述书.pdf',
    size: 318885,
    type: 'pdf',
    pages: [1, 2].map((page) => './assets/chat-files/zhou-ping-statement-' + page + '.webp'),
  },
});

function freshRecord() {
  return { marks: [], history: [], future: [], sealed: false };
}

function supportsDeskRecords(records) {
  return Array.isArray(records) && (records.length >= 3 && records.length <= CASES.length);
}

function loadDesk() {
  const initial = {
    active: 0, records: CASES.map((file) => ({ ...freshRecord(), revision: file.revision })), downloaded: [],
    read: [], drafts: {}, outbox: [], rulesDownloaded: [], chatDownloads: [], localReports: {}, storyInbox: [],
  };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!supportsDeskRecords(saved?.records) || !saved.records[saved.active]) return initial;
    const records = initial.records.map((record, index) => index < saved.records.length
      ? { ...freshRecord(), ...saved.records[index] }
      : record);
    const restored = { ...initial, ...saved, records };
    const libraryRecord = restored.records[0];
    if (libraryRecord.revision === 'library-segments-v2') {
      // This clause was corrected in v3. Preserve the player's other edits.
      libraryRecord.revision = CASES[0].revision;
      libraryRecord.marks = libraryRecord.marks.filter((id) => id !== 'takeaway');
      libraryRecord.history = libraryRecord.history.filter(({ id }) => id !== 'takeaway');
      libraryRecord.future = libraryRecord.future.filter(({ id }) => id !== 'takeaway');
      const draftAttachment = restored.drafts['work-0']?.attachment;
      for (const attachment of [draftAttachment, restored.localReports[0]]) {
        if (attachment) attachment.marks = attachment.marks.filter((id) => id !== 'takeaway');
      }
    } else if (libraryRecord.revision !== CASES[0].revision) {
      restored.records[0] = { ...initial.records[0], sealed: restored.records[0].sealed };
      const oldDraft = restored.drafts['work-0'];
      if (oldDraft) oldDraft.attachment = null;
      delete restored.localReports[0];
    }
    const expenseRecord = restored.records[2];
    if (expenseRecord.revision === 'expense-v1') {
      expenseRecord.revision = CASES[2].revision;
      expenseRecord.history = expenseRecord.history.filter(({ id }) => id !== 'expense-stay');
      expenseRecord.future = expenseRecord.future.filter(({ id }) => id !== 'expense-stay');
      for (const target of [expenseRecord, restored.drafts['work-2']?.attachment, restored.localReports[2]]) {
        if (target?.marks.includes('expense-stay')) target.marks.push('expense-stay-amount');
      }
      for (const message of restored.outbox) {
        if (message.index === 2 && message.attachment.marks.includes('expense-stay')) message.attachment.legacyGroupedStay = true;
      }
    }
    for (const [index, file] of CASES.entries()) {
      const record = restored.records[index];
      if (record.revision === file.revision) continue;
      const keepCompletion = file.id === '04' && record.sealed;
      restored.records[index] = {
        ...initial.records[index], previousCasePassed: record.sealed, sealed: keepCompletion,
        marks: keepCompletion ? unitsOf(file).filter(({ rule }) => rule !== undefined).map(({ id }) => id) : [],
      };
      for (const message of restored.outbox) {
        if (message.index === index) {
          if (file.id !== '04') message.index = null;
          message.attachment.legacyCase = index;
        }
      }
      const taskId = 'work-' + index;
      restored.read = restored.read.filter((id) => id !== taskId);
      restored.rulesDownloaded = restored.rulesDownloaded.filter((item) => item !== index);
      const oldDraft = restored.drafts[taskId];
      const mail = MAIL_CONTENT.tasks[WORK_CASE_INDICES.indexOf(index)];
      if (oldDraft && mail) {
        oldDraft.to = mail.from.split(' · ')[0] + ' <' + mail.address + '>';
        oldDraft.subject = 'Re: ' + mail.subject;
        oldDraft.body = mail.replyBody;
        oldDraft.attachment = null;
      }
      delete restored.localReports[index];
    }
    const resumeRecord = restored.records[4];
    resumeRecord.history = resumeRecord.history.filter(({ id }) => id !== 'resume-wms');
    resumeRecord.future = resumeRecord.future.filter(({ id }) => id !== 'resume-wms');
    for (const target of [resumeRecord, restored.drafts['work-4']?.attachment, restored.localReports[4]]) {
      if (target) target.marks = target.marks.filter((id) => id !== 'resume-wms');
    }
    const redactionIndex = CASES.findIndex((file) => file.redaction);
    const migrationIndex = CASES.findIndex((file) => file.id === 'MK02');
    const migrationRecord = restored.records[migrationIndex];
    for (const target of [migrationRecord, restored.localReports[migrationIndex],
      ...restored.outbox.filter((message) => message.index === migrationIndex).map((message) => message.attachment)]) {
      if (target?.marks.includes('mk03-access')) {
        target.marks = target.marks.flatMap((id) => id === 'mk03-access' ? ['mk03-node-address', 'mk03-access-key'] : [id]);
      }
    }
    migrationRecord.history = migrationRecord.history.filter(({ id }) => id !== 'mk03-access');
    migrationRecord.future = migrationRecord.future.filter(({ id }) => id !== 'mk03-access');
    const redactionReport = restored.localReports[redactionIndex];
    if (redactionReport) redactionReport.name = redactionReport.name.replace(/\.txt$/, '.doc');
    for (const message of [...Object.values(restored.drafts), ...restored.outbox, ...restored.storyInbox]) {
      if (!message) continue;
      if (message.index === redactionIndex && message.attachment) {
        message.attachment.name = message.attachment.name.replace(/\.txt$/, '.doc');
      }
      for (const key of ['to', 'from', 'address', 'subject', 'preview', 'body']) {
        if (key in message) message[key] = Array.isArray(message[key])
          ? message[key].map(updateLegacyIdentity) : updateLegacyIdentity(message[key]);
      }
    }
    if (restored.fatherClueAt === undefined) {
      const readReceipt = restored.outbox.find((mail) => CASES[mail.index]?.id === '03' && mail.result?.passed
        && restored.read.includes('receipt-' + mail.id));
      if (readReceipt) restored.fatherClueAt = readReceipt.receiptAt ?? readReceipt.stamp;
    }
    return restored;
  } catch {
    return initial;
  }
}

const desk = loadDesk();

function validCarrotTrial(state) {
  return Number.isInteger(state?.question) && state.question >= 0 && state.question < 8
    && typeof state.completed === 'boolean' && typeof state.bias === 'boolean'
    && (!state.completed || state.question === 7) && (!state.bias || state.completed);
}

function hasSubmittedYangEvidence() {
  return desk.storyInbox.some(({ id }) => id === MAIL_CONTENT.police.yang.id);
}
let selectedId;
let original = false;
let matchIndex = 0;
let matches = [];

function saveDesk() {
  window.dispatchEvent(new Event('game:desk-change'));
  try {
    localStorage.setItem(storageKey, JSON.stringify(desk));
    byId('window-save').textContent = '已保存到本机';
    return true;
  } catch {
    byId('window-save').textContent = '未能保存在本机';
    return false;
  }
}

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(className, label, action) {
  const element = make('button', className, label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function makeUiIcon(name, className = '') {
  const icon = make('span', ('ui-icon ' + className).trim());
  icon.dataset.icon = name;
  const source = name.startsWith('chevron-') ? 'chevron-left' : name;
  icon.style.setProperty('--ui-icon-image', 'var(--ui-glyph-' + source + ')');
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function currentFile() {
  return CASES[desk.active];
}

function currentRecord() {
  return desk.records[desk.active];
}

function unitsOf(file) {
  const parts = [file.titleParts ?? [], ...file.paragraphs, ...(file.table?.rows ?? []), ...(file.footer ?? [])].flat();
  const units = new Map();
  for (const part of parts) {
    if (typeof part !== 'string' && !units.has(part.id)) units.set(part.id, part);
  }
  return [...units.values()];
}

function announce(message) {
  byId('editor-message').textContent = message;
}

function openFile(index) {
  if (!desk.downloaded.includes(index)) return;
  if (index !== desk.active) {
    desk.active = index;
    original = false;
    selectedId = undefined;
    query.value = '';
    matchIndex = 0;
    byId('document-scroll').scrollTop = 0;
    saveDesk();
  }
  openWindow('editor');
  render();
  byId('document-title').focus({ preventScroll: true });
}

function fileName(index) {
  const file = CASES[index];
  return file.attachmentName ?? (file.attachmentTitle ?? file.short) + '（原稿）.doc';
}

function reviewName(index, attempt) {
  const file = CASES[index];
  if (file.greetingCard) return '跨年贺卡（第 ' + attempt + ' 版）.doc';
  const name = file.redaction ? file.title.replace('（内部原件）', '') : file.short;
  return name + '（' + (file.reportLabel ?? '校对记录') + ' ' + attempt + '）.' + (file.redaction ? 'doc' : 'txt');
}

function openAttachment(index) {
  if (!desk.downloaded.includes(index)) {
    desk.downloaded.push(index);
    if (saveDesk()) NotificationSound.play('download');
  }
  openFile(index);
}

function ruleName(index) {
  return CASES[index].ruleTitle + '.txt';
}

function ruleText(index) {
  const file = CASES[index];
  return [file.ruleTitle, ...(file.ruleDate ? [file.ruleDate] : []), ...file.facts.map(([label, content]) => label + '\n' + content)].join('\n\n');
}

function showTextFile(name, content, greetingCard = false) {
  const panel = byId('reference-window');
  fitReferenceImage(panel);
  panel.classList.toggle('greeting-preview', greetingCard);
  byId('reference-label').textContent = name;
  const text = byId('plain-text');
  byId('reference-image').hidden = true;
  byId('reference-pdf').hidden = true;
  text.hidden = false;
  text.textContent = content;
  text.parentElement.scrollTop = 0;
  openWindow('reference');
}

function showReport(index, attachment, name = attachment.name) {
  showTextFile(name, reviewText(index, attachment), CASES[index]?.greetingCard);
}

function fitReferenceImage(panel, imageAspect) {
  const previousAspect = panel.style.getPropertyValue('--reference-aspect');
  if (previousAspect === String(imageAspect ?? '')) return;
  for (const property of ['left', 'top', 'width', 'height']) panel.style.removeProperty(property);
  panel.classList.toggle('reference-photo', Boolean(imageAspect));
  if (imageAspect) panel.style.setProperty('--reference-aspect', imageAspect);
  else panel.style.removeProperty('--reference-aspect');
}

function showImageFile({ key, name, file, alt, imageAspect }) {
  const panel = byId('reference-window');
  panel.classList.remove('greeting-preview');
  fitReferenceImage(panel, imageAspect);
  const image = make('img', 'reference-image');
  image.id = 'reference-image';
  image.alt = alt;
  image.addEventListener('error', () => {
    if (!image.isConnected || image.hidden) return;
    image.hidden = true;
    const text = byId('plain-text');
    text.textContent = '图片加载失败，请重新打开。';
    text.hidden = false;
  }, { once: true });
  byId('plain-text').hidden = true;
  byId('reference-pdf').hidden = true;
  byId('reference-label').textContent = name + '.png';
  byId('reference-image').replaceWith(image);
  image.src = './assets/' + file;
  image.parentElement.scrollTo(0, 0);
  openWindow('reference');
  if (key === 'mk-evidence-camera') {
    window.dispatchEvent(new CustomEvent('game:mk-camera-opened', { detail: image }));
  }
}

function showWorkReference(index, referenceIndex = 0) {
  if (!desk.rulesDownloaded.includes(index)) {
    desk.rulesDownloaded.push(index);
    if (saveDesk()) NotificationSound.play('download');
    renderFiles();
  }
  const file = CASES[index];
  if (file.scans) showImageFile(file.scans[referenceIndex]);
  else if (file.references) {
    const { name, text } = file.references[referenceIndex];
    showTextFile(name, text);
  }
  else showTextFile(ruleName(index), ruleText(index));
}

function downloadMkEvidence(scan) {
  desk.mkEvidenceDownloads ??= [];
  if (!desk.mkEvidenceDownloads.includes(scan.key)) {
    desk.mkEvidenceDownloads.push(scan.key);
    if (saveDesk()) {
      if (scan.key !== 'mk-evidence-camera') NotificationSound.play('download');
      renderFiles();
    } else desk.mkEvidenceDownloads.pop();
  }
  showImageFile(scan);
}

function showChatPdf(file) {
  const panel = byId('reference-window');
  const preview = byId('reference-pdf');
  fitReferenceImage(panel);
  panel.classList.remove('greeting-preview');
  byId('reference-label').textContent = file.name;
  byId('plain-text').hidden = true;
  byId('reference-image').hidden = true;
  const pages = file.pages.map((source, index) => {
    const page = make('img', 'reference-pdf-page');
    page.src = source;
    page.alt = file.name + '，第 ' + (index + 1) + ' 页';
    page.width = 1059;
    page.height = 1497;
    return page;
  });
  preview.replaceChildren(...pages);
  preview.hidden = false;
  preview.parentElement.scrollTo(0, 0);
  openWindow('reference');
}

function downloadChatFile(key) {
  if (!Object.hasOwn(GAME_CHAT_FILES, key)) return;
  if (!desk.chatDownloads.includes(key)) {
    desk.chatDownloads.push(key);
    if (saveDesk()) {
      NotificationSound.play('download');
      renderFiles();
    } else desk.chatDownloads.pop();
  }
  showChatPdf(GAME_CHAT_FILES[key]);
}

function downloadedFiles() {
  const files = [];
  const add = (index, key, name, type, status, open) => {
    files.push({ index, key: key + ':' + index, name, type, status, open: () => open(name) });
  };
  for (const [index, file] of CASES.entries()) {
    if (desk.downloaded.includes(index)) {
      add(index, 'doc', fileName(index), file.attachmentType ?? 'doc', desk.records[index].sealed ? '已通过' : '待校对', () => openFile(index));
    }
    if (desk.rulesDownloaded.includes(index)) {
      if (file.scans) {
        file.scans.forEach((scan, i) => add(index, 'scan-' + i, scan.name + '.png', 'png', '', () => showImageFile(scan)));
      } else if (file.references) {
        file.references.forEach(({ name, text }, i) => add(index, 'rule-' + i, name, 'txt', '', () => showTextFile(name, text)));
      } else if (file.ruleTitle) {
        add(index, 'rule', ruleName(index), 'txt', '', (name) => showTextFile(name, ruleText(index)));
      }
    }
    const reportType = file.redaction || file.greetingCard ? 'doc' : 'txt';
    const sent = desk.outbox.filter((message) => message.index === index).sort((a, b) => a.attachment.attempt - b.attachment.attempt);
    for (const item of sent) {
      const attachment = item.attachment;
      add(index, 'report-' + attachment.attempt, attachment.name, reportType, item.result.passed ? '已通过' : '已退回',
        (name) => showReport(index, attachment, name));
    }
    const local = desk.localReports[index] ?? desk.drafts['work-' + index]?.attachment;
    if (local && !sent.some((item) => item.attachment.attempt === local.attempt)) {
      add(index, 'report-' + local.attempt, local.name, reportType, '未提交', (name) => showReport(index, local, name));
    }
  }
  if (desk.mizuAnswers !== undefined) {
    files.push({ ...MIZU_ANSWER_FILE, type: 'form', status: '', open: openMizuAnswers });
  }
  if (desk.volunteerForm !== undefined) {
    files.push({ key: JIHE_VOLUNTEER.key, name: JIHE_VOLUNTEER.file, type: 'form', status: '', open: () => openVolunteerForm() });
  }
  for (const scan of MAIL_CONTENT.mkEvidence.images) {
    if (desk.mkEvidenceDownloads?.includes(scan.key)) {
      files.push({ key: scan.key, name: scan.name + '.png', type: 'png', status: '', open: () => showImageFile(scan) });
    }
  }
  for (const [key, file] of Object.entries(GAME_CHAT_FILES)) {
    if (desk.chatDownloads.includes(key)) {
      files.push({ key, name: file.name, type: file.type, status: '', open: () => showChatPdf(file) });
    }
  }
  return files;
}

function describeDownloadedFile(key) {
  return downloadedFiles().find((file) => file.key === key);
}

function openDownloadedFile(key) {
  describeDownloadedFile(key)?.open();
}

function downloadedFileIcon(type) {
  const icon = make('span', 'document-kind kind-' + type, type.toUpperCase());
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function updateDownloadSelection(list) {
  for (const row of list.querySelectorAll('[data-download-selection]')) {
    const selected = row.dataset.downloadSelection === selectedDownloadItem;
    row.classList.toggle('download-selected', selected);
    const control = row.matches('button') ? row : row.querySelector('.download-open-folder');
    control.setAttribute('aria-pressed', String(selected));
  }
}

function bindDownloadRow(row, control, key, open) {
  row.dataset.downloadSelection = key;
  row.addEventListener('click', (event) => {
    if (event.target.closest('.download-disclosure')) return;
    selectedDownloadItem = key;
    updateDownloadSelection(byId('file-list'));
    const tap = event.pointerType === 'touch' || (!event.pointerType && mobileGameDisplay.matches);
    if (control.contains(event.target) && (event.detail === 0 || tap)) open();
  });
  row.addEventListener('dblclick', (event) => {
    if (!mobileGameDisplay.matches && !event.target.closest('.download-disclosure')) open();
  });
}

function fileRow(file) {
  const item = make('button', 'file-row');
  item.type = 'button';
  item.dataset.fileKey = file.key;
  bindDownloadRow(item, item, file.key, () => openDownloadedFile(file.key));
  const name = make('span', 'file-row-name');
  name.append(downloadedFileIcon(file.type), make('span', '', file.name));
  item.append(name, make('span', 'file-row-type', { doc: 'Word 文稿', pdf: 'PDF 文稿', txt: '纯文本', form: '可填写表单', png: '图片' }[file.type]), make('span', 'file-row-status', file.status));
  return item;
}

const expandedDownloadFolders = new Set();
const downloadHistory = ['all'];
let downloadHistoryIndex = 0;
let selectedDownloadItem;
let previousDownloadKeys;
let downloadArrivalAnimation;

function taskFolderName(index) {
  const task = CASES[index];
  return task.id + ' ' + task.short;
}

function showDownloadFolder(folder) {
  if (downloadHistory[downloadHistoryIndex] === folder) return;
  downloadHistory.splice(downloadHistoryIndex + 1, Infinity, folder);
  moveDownloadHistory(1);
}

function moveDownloadHistory(offset) {
  const next = downloadHistoryIndex + offset;
  if (next < 0 || next >= downloadHistory.length) return;
  downloadHistoryIndex = next;
  selectedDownloadItem = undefined;
  renderFiles();
  byId('file-list').scrollTop = 0;
}

function stripeDownloadRows(list) {
  let stripe = 0;
  for (const row of list.querySelectorAll('.file-row')) {
    if (row.closest('[inert]')) continue;
    row.classList.toggle('striped', stripe % 2 === 1);
    stripe += 1;
  }
}

function taskFolderRows(index, files) {
  const title = taskFolderName(index);
  const open = make('button', 'download-open-folder');
  open.type = 'button';
  open.title = title;
  const icon = make('span', 'download-folder-icon');
  icon.setAttribute('aria-hidden', 'true');
  open.append(icon, make('span', '', title));

  const children = make('div', 'download-folder-contents');
  children.id = 'download-folder-contents-' + index;
  children.setAttribute('role', 'group');
  children.setAttribute('aria-label', title);
  const list = make('div', 'download-folder-children');
  list.append(...files.map(fileRow));
  children.append(list);

  const toggle = button('download-disclosure', '', () => {
    if (expandedDownloadFolders.has(index)) expandedDownloadFolders.delete(index);
    else expandedDownloadFolders.add(index);
    syncDisclosure();
    stripeDownloadRows(byId('file-list'));
  });
  toggle.setAttribute('aria-controls', children.id);

  function syncDisclosure() {
    const expanded = expandedDownloadFolders.has(index);
    children.classList.toggle('expanded', expanded);
    children.inert = !expanded;
    toggle.setAttribute('aria-label', (expanded ? '收起 ' : '展开 ') + title);
    toggle.setAttribute('aria-expanded', String(expanded));
  }

  syncDisclosure();

  const name = make('div', 'file-row-name');
  name.append(toggle, open);
  const row = make('div', 'file-row download-folder-row');
  row.dataset.downloadFolder = index;
  bindDownloadRow(row, open, 'folder:' + index, () => {
    showDownloadFolder(index);
    byId('file-list').querySelector('.file-row')?.focus();
  });
  row.append(name, make('span', 'file-row-type', '文件夹'), make('span', 'file-row-status', files.length + ' 项'));
  return [row, children];
}

byId('download-all').addEventListener('click', () => showDownloadFolder('all'));
byId('download-favorites').addEventListener('click', () => showDownloadFolder('favorites'));
byId('download-back').addEventListener('click', () => moveDownloadHistory(-1));
byId('download-forward').addEventListener('click', () => moveDownloadHistory(1));

function showDownloadArrivals(files, list) {
  const arrivals = previousDownloadKeys ? files.filter(({ key }) => !previousDownloadKeys.has(key)) : [];
  previousDownloadKeys = new Set(files.map(({ key }) => key));
  if (!arrivals.length) return;

  const icon = dock.querySelector('[data-app="files"] .app-files');
  downloadArrivalAnimation?.cancel();
  downloadArrivalAnimation = icon.animate(reducedMotion.matches ? [
    { filter: 'brightness(1.22)' },
    { filter: 'none' },
  ] : [
    { transform: 'translateY(0)' },
    { transform: 'translateY(-9px)', offset: .34 },
    { transform: 'translateY(0)', offset: .66 },
    { transform: 'translateY(-3px)', offset: .81 },
    { transform: 'translateY(0)' },
  ], { duration: 470, easing: 'ease-out' });

  if (byId('files-window').hidden) return;
  const highlighted = new Set();
  for (const { key, index } of arrivals) {
    const row = list.querySelector('[data-file-key="' + CSS.escape(key) + '"]');
    const visibleRow = row?.closest('[inert]') ? list.querySelector('[data-download-folder="' + index + '"]') : row;
    if (visibleRow) highlighted.add(visibleRow);
  }
  for (const row of highlighted) {
    row.animate([
      { boxShadow: 'inset 0 0 0 50px rgba(89, 158, 226, .29)' },
      { boxShadow: 'inset 0 0 0 50px rgba(89, 158, 226, 0)' },
    ], { duration: 1050, easing: 'ease-out' });
  }
}

function renderFiles() {
  const files = downloadedFiles();
  const downloadFolder = downloadHistory[downloadHistoryIndex];
  const showingFavorites = downloadFolder === 'favorites';
  const insideTask = Number.isInteger(downloadFolder);
  let entries;
  let itemCount;
  if (showingFavorites) {
    entries = files.filter(({ key }) => iconLayout.favorites.includes(key)).map(fileRow);
  } else if (insideTask) {
    entries = files.filter(({ index }) => index === downloadFolder).map(fileRow);
  } else {
    const groups = new Map();
    const loose = [];
    for (const file of files) {
      if (file.index === undefined) {
        loose.push(file);
      } else {
        if (!groups.has(file.index)) groups.set(file.index, []);
        groups.get(file.index).push(file);
      }
    }
    entries = [...groups]
      .sort(([left], [right]) => CASES[left].id.localeCompare(CASES[right].id, 'en', { numeric: true }))
      .flatMap(([index, group]) => taskFolderRows(index, group))
      .concat(loose.map(fileRow));
    itemCount = groups.size + loose.length;
  }

  byId('download-back').disabled = downloadHistoryIndex === 0;
  byId('download-forward').disabled = downloadHistoryIndex === downloadHistory.length - 1;
  byId('download-all').setAttribute('aria-current', showingFavorites ? 'false' : 'page');
  byId('download-favorites').setAttribute('aria-current', showingFavorites ? 'page' : 'false');
  const path = byId('download-path');
  path.textContent = MAIL_CONTENT.profile.name + ' › ';
  if (insideTask) {
    const current = downloadFolder;
    const parent = button('download-parent', '下载', () => {
      showDownloadFolder('all');
      const row = byId('file-list').querySelector('[data-download-folder="' + current + '"] .download-open-folder');
      (row ?? byId('download-all')).focus();
    });
    parent.setAttribute('aria-label', '返回下载');
    path.append(parent, ' › ' + taskFolderName(current));
  } else {
    path.append(showingFavorites ? '已收藏' : '下载');
  }

  byId('file-progress').textContent = (itemCount ?? entries.length) + ' 个项目';
  if (!entries.length) entries.push(make('p', 'downloads-empty', showingFavorites ? '暂无收藏' : '没有文件'));
  const list = byId('file-list');
  list.replaceChildren(list.querySelector('.download-columns'), ...entries);
  stripeDownloadRows(list);
  updateDownloadSelection(list);
  showDownloadArrivals(files, list);
  if (typeof renderDesktopShortcuts === 'function') renderDesktopShortcuts();
}

function reviewText(index, attachment) {
  const archivedIndex = attachment.legacyCase ?? (attachment.legacyReading ? 1 : undefined);
  const file = LEGACY_TASK_CASES[archivedIndex] ?? CASES[index];
  if (file.greetingCard) return attachment.greetingText ?? '';
  if (file.redaction) {
    const masks = new Set(attachment.marks);
    return [file.titleParts, ...file.paragraphs].map((parts) => parts.map((part) => masks.has(part.id) ? '█' : part.text).join('')).join('\n\n');
  }
  const legacy = index === 0 && attachment.name.startsWith('闭馆通知');
  const earlierMarks = index === 0 && attachment.marks.some((id) => Object.hasOwn(LEGACY_LIBRARY_MARKS, id));
  const texts = earlierMarks
    ? Object.entries(LEGACY_LIBRARY_MARKS).filter(([id]) => attachment.marks.includes(id)).map(([, text]) => text)
    : unitsOf(file).flatMap((part) => {
      if (attachment.marks.includes(part.id)) {
        if (part.id === 'expense-stay' && attachment.legacyGroupedStay) return ['住宿费：3 晚，报销金额 960.00 元'];
        return [part.reportText ?? part.text];
      }
      if (part.id === 'takeaway-ban' && attachment.marks.includes('takeaway')) {
        return ['无气味的外卖盒餐可以带入馆内'];
      }
      return [];
    });
  if (index === 4 && attachment.marks.includes('resume-wms')) texts.push('熟练使用 WMS 仓储管理系统');
  const lines = texts.map((text, i) => (i + 1) + '. ' + text);
  return [(legacy ? '图书馆临时闭馆通知' : file.title) + ' · ' + (file.reportLabel ?? '校对记录'), '', '标记 ' + lines.length + ' 处', ...lines].join('\n');
}

function matchRanges(text, needle) {
  if (!needle) return [];
  const haystack = text.toLocaleLowerCase();
  const ranges = [];
  let at = haystack.indexOf(needle);
  while (at !== -1) {
    const end = at + needle.length;
    ranges.push({ start: at, end, marks: [] });
    at = haystack.indexOf(needle, end);
  }
  matches.push(...ranges);
  return ranges;
}

function addText(element, text, ranges, offset = 0) {
  let cursor = 0;
  for (const range of ranges) {
    const left = Math.max(0, range.start - offset);
    const right = Math.min(text.length, range.end - offset);
    if (left >= right || right <= cursor) continue;
    if (left > cursor) element.append(text.slice(cursor, left));
    const mark = make('mark', '', text.slice(left, right));
    range.marks.push(mark);
    element.append(mark);
    cursor = right;
  }
  if (cursor < text.length) element.append(text.slice(cursor));
}

function updateMatches(scroll = false) {
  matchIndex = matches.length ? (matchIndex + matches.length) % matches.length : 0;
  matches.forEach(({ marks }, index) => marks.forEach((mark) => mark.classList.toggle('current-match', index === matchIndex)));
  byId('search-count').textContent = matches.length ? (matchIndex + 1) + ' / ' + matches.length : query.value.trim() ? '无结果' : '';
  byId('previous-match').disabled = !matches.length;
  byId('next-match').disabled = !matches.length;
  if (scroll) matches[matchIndex]?.marks[0]?.scrollIntoView({ block: 'nearest' });
}

function renderDraftLine(line, paragraph, needle, record, redaction = false) {
  const texts = paragraph.map((part) => typeof part === 'string' ? part : part.text);
  const ranges = matchRanges(texts.join(''), needle);
  let offset = 0;
  paragraph.forEach((part, index) => {
    const text = texts[index];
    if (typeof part === 'string') addText(line, text, ranges, offset);
    else {
      const marked = record.marks.includes(part.id);
      const masked = redaction && marked && !original;
      const phrase = make('span', 'phrase' + (masked ? ' redacted' : marked && !original ? ' marked' : ''));
      phrase.dataset.phrase = part.id;
      if (!record.sealed) {
        phrase.tabIndex = 0;
        phrase.setAttribute('role', 'button');
        phrase.setAttribute('aria-label', masked ? '已涂黑' : text);
        phrase.setAttribute('aria-pressed', String(marked));
        phrase.classList.toggle('selected', part.id === selectedId);
        phrase.addEventListener('click', () => {
          if (redaction && !window.getSelection()?.isCollapsed) return;
          toggleMark(part.id, phrase);
        });
        phrase.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          toggleMark(part.id, phrase);
        });
      }
      if (masked) phrase.textContent = text;
      else addText(phrase, text, ranges, offset);
      line.append(phrase);
    }
    offset += text.length;
  });
  return line;
}

function renderDraftTable({ headers, rows }, needle, record) {
  const head = make('thead');
  const headerRow = make('tr');
  for (const label of headers) {
    const header = renderDraftLine(make('th'), [label], needle, record);
    header.scope = 'col';
    headerRow.append(header);
  }
  head.append(headerRow);
  const body = make('tbody');
  for (const [label, ...cells] of rows) {
    const row = make('tr');
    const header = renderDraftLine(make('th'), [label], needle, record);
    header.scope = 'row';
    row.append(header, ...cells.map((cell) => renderDraftLine(make('td'), [cell], needle, record)));
    body.append(row);
  }
  const table = make('table', 'draft-table');
  table.append(head, body);
  table.setAttribute('aria-label', '报销费用明细');
  return table;
}

const documentScroll = byId('document-scroll');
const zoomControl = byId('zoom');
const standardZoom = [85, 100, 115, 130];
const pdfZoom = [75, 85, 100, 115, 130, 150, 175, 200, 250, 300];

new ResizeObserver(([entry]) => {
  if (entry.contentRect.width > 0) {
    documentScroll.style.setProperty('--pdf-fit', Math.min(1, entry.contentRect.width / 660));
  }
}).observe(documentScroll);

function setViewer(pdf) {
  const panel = byId('editor-window');
  const wasPdf = panel.classList.contains('pdf-viewer');
  panel.classList.toggle('pdf-viewer', pdf);
  const name = pdf ? 'PDF 查看器' : 'Word';
  if (panel.dataset.name !== name) {
    panel.dataset.name = name;
    byId('editor-window-label').textContent = name;
    panel.querySelector('[data-window-action="close"]').setAttribute('aria-label', '关闭 ' + name);
    panel.querySelector('[data-window-action="minimize"]').setAttribute('aria-label', '最小化 ' + name);
    setFullScreenButton(panel, panel === fullScreenWindow);
    updateDesktop();
  }
  if (wasPdf !== pdf) {
    zoomControl.replaceChildren(...(pdf ? pdfZoom : standardZoom).map((level) => new Option(level + '%')));
    zoomControl.value = '100%';
    documentScroll.style.setProperty('--zoom', 1);
    documentScroll.scrollLeft = 0;
  }
}

function renderGreetingCard(record) {
  const field = make('textarea', 'greeting-text');
  field.value = record.greetingText ?? '';
  field.setAttribute('aria-label', '贺词正文');
  field.readOnly = record.sealed;
  if (!record.sealed) {
    const hint = '（请随意填写，不影响结局）';
    field.placeholder = '输入贺词\n' + hint;
    field.setAttribute('aria-description', hint);
    field.addEventListener('input', () => {
      record.greetingText = field.value;
      if (!saveDesk()) announce('贺词未能保存在本机。');
    });
  }
  draft.replaceChildren(field);
}

function renderDraft() {
  const file = currentFile();
  const record = currentRecord();
  const available = desk.downloaded.includes(desk.active);
  const pdf = file.attachmentType === 'pdf';
  const fontsReady = pdf || document.documentElement.classList.contains('document-fonts-ready');
  setViewer(pdf);
  byId('editor-document').hidden = !available || !fontsReady;
  byId('editor-empty').hidden = available;
  byId('editor-fonts').hidden = !available || fontsReady;
  if (!available || !fontsReady) return;
  const readOnly = record.sealed;
  const greeting = Boolean(file.greetingCard);
  const needle = query.value.trim().toLocaleLowerCase();
  matches = [];
  byId('file-name').textContent = fileName(desk.active);
  byId('file-name').title = fileName(desk.active);
  const last = desk.outbox.find((message) => message.index === desk.active);
  byId('draft-status').textContent = record.sealed ? '已通过' : last ? '已退回' : greeting ? '待填写' : '待校对';
  byId('draft-status').classList.toggle('stage-sealed', record.sealed);
  byId('draft-status').classList.toggle('stage-returned', !!last && !record.sealed);
  const title = byId('document-title');
  title.replaceChildren();
  const characterMode = Boolean(file.titleParts);
  const paper = title.closest('.paper');
  paper.classList.toggle('character-proof', characterMode && !file.redaction);
  paper.classList.toggle('redaction-proof', Boolean(file.redaction));
  paper.classList.toggle('resume-paper', Boolean(file.resume));
  paper.classList.toggle('greeting-paper', greeting);
  const header = byId('resume-header');
  header.hidden = !file.resume;
  if (file.resume && header.dataset.case !== file.id) {
    const photo = make('img', 'resume-photo');
    photo.src = file.resume.portrait;
    photo.alt = file.title + '的简历照片';
    header.replaceChildren(make('p', 'resume-role', file.resume.role), photo);
    header.dataset.case = file.id;
  }
  if (characterMode) renderDraftLine(title, file.titleParts, needle, record, file.redaction);
  else addText(title, file.title, matchRanges(file.title, needle));
  const renderParagraph = (paragraph) => renderDraftLine(make('p'), paragraph, needle, record, file.redaction);
  const content = file.paragraphs.flatMap((paragraph, index) => {
    const heading = file.resume?.sections[index];
    const line = renderParagraph(paragraph);
    return heading ? [make('h3', 'resume-section', heading), line] : [line];
  });
  if (greeting) {
    renderGreetingCard(record);
  } else if (file.table) {
    const table = renderDraftTable(file.table, needle, record);
    draft.replaceChildren(...content, table, ...file.footer.map(renderParagraph));
  } else {
    draft.replaceChildren(...content);
  }
  const signoff = byId('doc-signoff');
  signoff.hidden = !file.signoff;
  signoff.replaceChildren();
  addText(signoff, file.signoff, matchRanges(file.signoff, needle));
  for (const id of ['proof', 'original', 'find', 'undo', 'redo']) byId(id).hidden = greeting;
  if (greeting) {
    byId('find-bar').hidden = true;
    byId('find').setAttribute('aria-expanded', 'false');
  }
  byId('original').setAttribute('aria-pressed', String(!original));
  byId('proof').disabled = readOnly;
  byId('undo').disabled = readOnly || !record.history.length;
  byId('redo').disabled = readOnly || !record.future.length;
  byId('attach-draft').hidden = record.sealed;
  byId('open-receipt').hidden = !record.sealed;
  byId('proof').lastChild.nodeValue = file.redaction ? '涂黑选区' : '标错';
  byId('original').lastChild.nodeValue = file.redaction ? '显示涂黑' : '显示标记';
  byId('attach-draft').firstChild.nodeValue = greeting ? '附上贺卡 ' : file.redaction ? '附上脱敏版 ' : '附上校对记录 ';
  byId('show-edits').textContent = greeting ? '预览贺卡' : file.redaction ? '预览脱敏版' : '已标记 ' + record.marks.length + ' 处';
  updateMatches();
}

function resetMessage() {
  if (currentRecord().sealed) announce('复核通过');
  else if (currentFile().greetingCard) announce('');
  else if (original) announce('标记已隐藏');
  else announce(currentFile().proofHint ?? '点击文段标错，再点一次可取消。');
}

function render() {
  renderFiles();
  renderDraft();
  resetMessage();
}

function setMark(record, id, marked) {
  if (marked) record.marks.push(id);
  else record.marks = record.marks.filter((item) => item !== id);
}

function toggleMark(id, source) {
  const record = currentRecord();
  if (record.sealed) return;
  const selector = '[data-phrase="' + id + '"]';
  const paper = draft.closest('.paper');
  const position = [...paper.querySelectorAll(selector)].indexOf(source);
  selectedId = id;
  original = false;
  const before = record.marks.includes(id);
  setMark(record, id, !before);
  record.history.push({ id, before });
  record.future = [];
  const saved = saveDesk();
  renderDraft();
  paper.querySelectorAll(selector)[Math.max(0, position)]?.focus({ preventScroll: true });
  const success = currentFile().redaction
    ? (before ? '已恢复文字。' : '已涂黑。')
    : (before ? '已取消标记。' : '已标为错误。');
  announce(saved ? success : '标记未能保存在本机。');
}

function redactSelection() {
  const record = currentRecord();
  const selection = window.getSelection();
  const paper = draft.closest('.paper');
  if (record.sealed || !selection?.rangeCount || selection.isCollapsed
    || !paper.contains(selection.anchorNode) || !paper.contains(selection.focusNode)) return false;
  const range = selection.getRangeAt(0);
  const ids = Array.from(paper.querySelectorAll('[data-phrase]'))
    .filter((part) => range.intersectsNode(part)).map((part) => part.dataset.phrase);
  if (!ids.length) return false;
  selection.removeAllRanges();
  return applyRedaction(ids);
}

function applyRedaction(ids) {
  const record = currentRecord();
  if (record.sealed || !ids.length) return false;
  const marked = new Set(record.marks);
  const restore = ids.every((id) => marked.has(id));
  const changed = ids.filter((id) => marked.has(id) === restore);
  selectedId = changed[0];
  original = false;
  for (const id of changed) setMark(record, id, !restore);
  record.history.push({ id: selectedId, ids: changed, before: restore });
  record.future = [];
  const saved = saveDesk();
  renderDraft();
  announce(saved ? (restore ? '已恢复所选文字。' : '已涂黑所选文字。') : '标记未能保存在本机。');
  return true;
}

function proofSelected() {
  if (currentFile().redaction && redactSelection()) return;
  const selection = window.getSelection();
  let id = selectedId;
  if (selection?.rangeCount && !selection.isCollapsed && draft.closest('.paper').contains(selection.anchorNode) && draft.closest('.paper').contains(selection.focusNode)) {
    const range = selection.getRangeAt(0);
    const targets = [...draft.closest('.paper').querySelectorAll('[data-phrase]')].filter((item) => range.intersectsNode(item));
    const ids = new Set(targets.map((item) => item.dataset.phrase));
    id = ids.size === 1 ? targets[0].dataset.phrase : undefined;
  }
  if (id) toggleMark(id);
  else announce('请选中一处文段。');
}

function stepEdit(reverse) {
  const record = currentRecord();
  const entry = (reverse ? record.history : record.future).pop();
  if (!entry) return;
  selectedId = entry.id;
  for (const id of entry.ids ?? [entry.id]) setMark(record, id, reverse ? entry.before : !entry.before);
  (reverse ? record.future : record.history).push(entry);
  saveDesk();
  renderDraft();
  announce(reverse ? '已撤销上次标记操作。' : '已重做上次标记操作。');
}

function openChanges() {
  if (currentFile().greetingCard) {
    showTextFile('跨年贺卡（预览）.doc', currentRecord().greetingText ?? '', true);
    return;
  }
  if (currentFile().redaction) {
    showTextFile('验收纪要（脱敏预览）.doc', reviewText(desk.active, currentRecord()));
    return;
  }
  const marks = unitsOf(currentFile()).filter((part) => currentRecord().marks.includes(part.id));
  const changes = byId('changes-list');
  if (!marks.length) changes.replaceChildren(make('p', 'empty', '这份原稿还没有标记。'));
  else changes.replaceChildren(...marks.map((part) => {
    const row = make('div', 'change-row');
    row.append(make('strong', '', part.reportText ?? part.text));
    return row;
  }));
  byId('changes').showModal();
}

function assess(index, marks, greetingText = '') {
  const file = CASES[index];
  if (file.greetingCard) {
    const passed = Boolean(greetingText.trim());
    return { passed, missing: passed ? 0 : 1, extra: 0 };
  }
  const units = unitsOf(file);
  const marked = new Set(marks);
  if (file.redaction) {
    const missed = new Set();
    const over = new Set();
    for (const { id, block, rule, mustRedact } of units) {
      if (!block) continue;
      if (mustRedact && !marked.has(id)) missed.add(block);
      if (rule === undefined && marked.has(id)) over.add(block);
    }
    return { passed: !missed.size && !over.size, missing: missed.size, extra: over.size };
  }
  const errors = units.filter((part) => part.rule !== undefined);
  const missing = errors.filter((part) => !marked.has(part.id)).length;
  const extra = marked.size - (errors.length - missing);
  return { passed: missing === 0 && extra === 0, missing, extra };
}

function renderReceipt(index, result) {
  if (result.passed) return [];
  if (CASES[index].greetingCard) return [button('send', '继续写贺词', () => openAttachment(index))];
  const box = make('div', 'receipt-result returned');
  const counts = make('dl', 'receipt-counts');
  const redaction = CASES[index].redaction;
  const labels = redaction ? ['机密漏涂', '应保留信息误涂'] : ['原稿错误漏标', '正确文段误标'];
  for (const [i, count] of [result.missing, result.extra].entries()) {
    const label = labels[i];
    const row = make('div');
    row.append(make('dt', '', label), make('dd', '', count + ' 处'));
    counts.append(row);
  }
  box.append(counts);
  box.append(button('send', redaction ? '重新脱敏' : '重新校对', () => openAttachment(index)));
  return [box];
}

function toggleFind(show) {
  byId('find-bar').hidden = !show;
  byId('find').setAttribute('aria-expanded', String(show));
  if (show) {
    query.focus();
    query.select();
  } else {
    query.value = '';
    matchIndex = 0;
    renderDraft();
    byId('find').focus();
  }
}

document.querySelectorAll('dialog [data-close]').forEach((control) => {
  control.addEventListener('click', () => control.closest('dialog').close());
});
byId('proof').addEventListener('pointerdown', (event) => event.preventDefault());
byId('proof').addEventListener('click', proofSelected);
const proofPaper = draft.closest('.paper');
let redactionDrag;
function clearRedactionPreview() {
  redactionDrag?.preview.forEach((part) => part.classList.remove('redaction-preview'));
  redactionDrag = undefined;
}
proofPaper.addEventListener('pointerdown', (event) => {
  if (!currentFile().redaction || currentRecord().sealed || event.pointerType !== 'mouse' || event.button !== 0) return;
  const start = event.target.closest('[data-phrase]');
  if (!start) return;
  clearRedactionPreview();
  const parts = [...proofPaper.querySelectorAll('[data-phrase]')];
  redactionDrag = { parts, start: parts.indexOf(start), x: event.clientX, y: event.clientY, pointer: event.pointerId, preview: [] };
  window.getSelection()?.removeAllRanges();
  event.preventDefault();
});
proofPaper.addEventListener('pointermove', (event) => {
  const drag = redactionDrag;
  if (drag?.pointer !== event.pointerId || !event.buttons) return;
  const end = drag.parts.indexOf(event.target.closest('[data-phrase]'));
  if (end < 0 || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
  drag.preview.forEach((part) => part.classList.remove('redaction-preview'));
  drag.preview = drag.parts.slice(Math.min(drag.start, end), Math.max(drag.start, end) + 1);
  drag.preview.forEach((part) => part.classList.add('redaction-preview'));
});
document.addEventListener('pointerup', (event) => {
  if (redactionDrag?.pointer !== event.pointerId) return;
  const ids = redactionDrag.preview.map((part) => part.dataset.phrase);
  clearRedactionPreview();
  if (currentFile().redaction) applyRedaction(ids);
});
document.addEventListener('pointercancel', clearRedactionPreview);
proofPaper.addEventListener('mouseup', () => {
  if (currentFile().redaction) redactSelection();
});
byId('find').setAttribute('aria-expanded', 'false');
byId('find').addEventListener('click', () => toggleFind(byId('find-bar').hidden));
byId('close-find').addEventListener('click', () => toggleFind(false));
query.addEventListener('input', () => { matchIndex = 0; renderDraft(); updateMatches(true); });
query.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') toggleFind(false);
  if (event.key === 'Enter') { matchIndex += event.shiftKey ? -1 : 1; updateMatches(true); }
});
byId('previous-match').addEventListener('click', () => { matchIndex--; updateMatches(true); });
byId('next-match').addEventListener('click', () => { matchIndex++; updateMatches(true); });
byId('undo').addEventListener('click', () => stepEdit(true));
byId('redo').addEventListener('click', () => stepEdit(false));
byId('original').addEventListener('click', () => {
  original = !original;
  renderDraft();
  resetMessage();
});
byId('show-edits').addEventListener('click', openChanges);
byId('zoom').addEventListener('change', (event) => {
  byId('document-scroll').style.setProperty('--zoom', parseInt(event.target.value, 10) / 100);
});
document.addEventListener('keydown', (event) => {
  if ((!event.metaKey && !event.ctrlKey) || event.altKey || document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if (byId('desktop-shell').hidden) return;
  if (key === 'o') {
    event.preventDefault();
    openWindow('files');
  }
  if (byId('desktop-shell').hidden || frontWindow?.dataset.window !== 'editor' || byId('editor-document').hidden || currentFile().greetingCard) return;
  if (key === 'f') {
    event.preventDefault();
    toggleFind(true);
  }
  if (key === 'z' && !(event.target instanceof HTMLInputElement)) {
    const control = byId(event.shiftKey ? 'redo' : 'undo');
    if (control.disabled) return;
    event.preventDefault();
    control.click();
  }
});
saveDesk();
render();
