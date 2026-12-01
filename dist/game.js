const byId = (id) => document.getElementById(id);
const storageKey = 'yubao-office:proof-v2';
const draft = byId('doc-content');
const query = byId('query');

function freshRecord() {
  return { marks: [], history: [], future: [], sealed: false };
}

function loadDesk() {
  const initial = {
    active: 0, records: CASES.map((file) => ({ ...freshRecord(), revision: file.revision })), downloaded: [],
    read: [], drafts: {}, outbox: [], rulesDownloaded: [], localReports: {}, storyInbox: [],
  };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved?.records || saved.records.length !== CASES.length || !CASES[saved.active]) return initial;
    const restored = { ...initial, ...saved, records: saved.records.map((record) => ({ ...freshRecord(), ...record })) };
    if (restored.records[0].revision !== CASES[0].revision) {
      restored.records[0] = { ...initial.records[0], sealed: restored.records[0].sealed };
      const oldDraft = restored.drafts['work-0'];
      if (oldDraft) oldDraft.attachment = null;
      delete restored.localReports[0];
    }
    return restored;
  } catch {
    return initial;
  }
}

const desk = loadDesk();
let selectedId;
let original = false;
let matchIndex = 0;
let matches = [];

function saveDesk() {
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

function currentFile() {
  return CASES[desk.active];
}

function currentRecord() {
  return desk.records[desk.active];
}

function unitsOf(file) {
  return file.paragraphs.flat().filter((part) => typeof part !== 'string');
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
  return (file.attachmentTitle ?? file.short) + '（原稿）.doc';
}

function reviewName(index, attempt) {
  return CASES[index].short + '（校对记录 ' + attempt + '）.txt';
}

function openAttachment(index) {
  if (!desk.downloaded.includes(index)) {
    desk.downloaded.push(index);
    saveDesk();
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

function showTextFile(name, content) {
  byId('reference-label').textContent = name;
  const text = byId('plain-text');
  text.textContent = content;
  text.parentElement.scrollTop = 0;
  openWindow('reference');
}

function showReport(index, attachment, name = attachment.name) {
  showTextFile(name, reviewText(index, attachment));
}

function showWorkReference(index) {
  if (!desk.rulesDownloaded.includes(index)) {
    desk.rulesDownloaded.push(index);
    saveDesk();
    renderFiles();
  }
  showTextFile(ruleName(index), ruleText(index));
}

function downloadedFiles() {
  const files = [];
  const add = (index, key, name, type, status, open) => {
    const display = CASES[index].id + name;
    files.push({ key: key + ':' + index, name: display, type, status, open: () => open(display) });
  };
  for (const [index] of CASES.entries()) {
    if (desk.downloaded.includes(index)) {
      add(index, 'doc', fileName(index), 'doc', desk.records[index].sealed ? '已通过' : '待校对', () => openFile(index));
    }
    if (desk.rulesDownloaded.includes(index)) {
      add(index, 'rule', ruleName(index), 'txt', '', (name) => showTextFile(name, ruleText(index)));
    }
    const sent = desk.outbox.filter((message) => message.index === index).sort((a, b) => a.attachment.attempt - b.attachment.attempt);
    for (const item of sent) {
      const attachment = item.attachment;
      add(index, 'report-' + attachment.attempt, attachment.name, 'txt', item.result.passed ? '已通过' : '已退回',
        (name) => showReport(index, attachment, name));
    }
    const local = desk.localReports[index] ?? desk.drafts['work-' + index]?.attachment;
    if (local && !sent.some((item) => item.attachment.attempt === local.attempt)) {
      add(index, 'report-' + local.attempt, local.name, 'txt', '未提交', (name) => showReport(index, local, name));
    }
  }
  if (desk.volunteerForm !== undefined) {
    files.push({ key: JIHE_VOLUNTEER.key, name: JIHE_VOLUNTEER.file, type: 'form', status: '', open: () => openVolunteerForm() });
  }
  return files;
}

function describeDownloadedFile(key) {
  return downloadedFiles().find((file) => file.key === key);
}

function openDownloadedFile(key) {
  describeDownloadedFile(key)?.open();
}

function fileRow(file) {
  const item = button('file-row', '', () => openDownloadedFile(file.key));
  item.dataset.fileKey = file.key;
  const icon = make('span', 'document-kind kind-' + file.type, file.type.toUpperCase());
  icon.setAttribute('aria-hidden', 'true');
  const name = make('span', 'file-row-name');
  name.append(icon, make('span', '', file.name));
  item.append(name, make('span', 'file-row-type', { doc: 'Word 文稿', txt: '纯文本', form: '可填写表单' }[file.type]), make('span', 'file-row-status', file.status));
  return item;
}

let downloadFolder = 'all';

function showDownloadFolder(folder) {
  downloadFolder = folder;
  renderFiles();
}

byId('download-all').addEventListener('click', () => showDownloadFolder('all'));
byId('download-favorites').addEventListener('click', () => showDownloadFolder('favorites'));

function renderFiles() {
  const showingFavorites = downloadFolder === 'favorites';
  const files = downloadedFiles().filter(({ key }) => !showingFavorites || iconLayout.favorites.includes(key));
  byId('download-all').setAttribute('aria-current', showingFavorites ? 'false' : 'page');
  byId('download-favorites').setAttribute('aria-current', showingFavorites ? 'page' : 'false');
  byId('download-path').textContent = '周宁 › ' + (showingFavorites ? '已收藏' : '下载');
  byId('file-progress').textContent = files.length + ' 个项目';
  const entries = files.length ? files.map(fileRow) : [make('p', 'downloads-empty', showingFavorites ? '暂无收藏' : '没有文件')];
  byId('file-list').replaceChildren(...entries);
  if (typeof renderDesktopShortcuts === 'function') renderDesktopShortcuts();
}

function reviewText(index, attachment) {
  const file = CASES[index];
  const legacy = index === 0 && attachment.name.startsWith('闭馆通知');
  const earlierMarks = index === 0 && attachment.marks.some((id) => Object.hasOwn(LEGACY_LIBRARY_MARKS, id));
  const texts = earlierMarks
    ? Object.entries(LEGACY_LIBRARY_MARKS).filter(([id]) => attachment.marks.includes(id)).map(([, text]) => text)
    : unitsOf(file).filter((part) => attachment.marks.includes(part.id)).map((part) => part.text);
  const lines = texts.map((text, i) => (i + 1) + '. ' + text);
  return [(legacy ? '图书馆临时闭馆通知' : file.title) + ' · 校对记录', '', '标记 ' + lines.length + ' 处', ...lines].join('\n');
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

function renderDraft() {
  const file = currentFile();
  const record = currentRecord();
  const available = desk.downloaded.includes(desk.active);
  const fontsReady = document.documentElement.classList.contains('document-fonts-ready');
  byId('editor-document').hidden = !available || !fontsReady;
  byId('editor-empty').hidden = available;
  byId('editor-fonts').hidden = !available || fontsReady;
  if (!available || !fontsReady) return;
  const readOnly = record.sealed;
  const needle = query.value.trim().toLocaleLowerCase();
  matches = [];
  byId('file-name').textContent = fileName(desk.active);
  byId('file-name').title = fileName(desk.active);
  const last = desk.outbox.find((message) => message.index === desk.active);
  byId('draft-status').textContent = record.sealed ? '已通过' : last ? '已退回' : '待校对';
  byId('draft-status').classList.toggle('stage-sealed', record.sealed);
  byId('draft-status').classList.toggle('stage-returned', !!last && !record.sealed);
  const title = byId('document-title');
  title.replaceChildren();
  addText(title, file.title, matchRanges(file.title, needle));
  draft.replaceChildren(...file.paragraphs.map((paragraph) => {
    const line = make('p');
    const texts = paragraph.map((part) => typeof part === 'string' ? part : part.text);
    const ranges = matchRanges(texts.join(''), needle);
    let offset = 0;
    paragraph.forEach((part, index) => {
      const text = texts[index];
      if (typeof part === 'string') addText(line, text, ranges, offset);
      else {
        const marked = record.marks.includes(part.id);
        const phrase = make('span', 'phrase' + (marked && !original ? ' marked' : ''));
        phrase.dataset.phrase = part.id;
        if (!readOnly) {
          phrase.tabIndex = 0;
          phrase.setAttribute('role', 'button');
          phrase.setAttribute('aria-label', text);
          phrase.setAttribute('aria-pressed', String(marked));
          phrase.classList.toggle('selected', part.id === selectedId);
          phrase.addEventListener('click', () => toggleMark(part.id));
          phrase.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            toggleMark(part.id);
          });
        }
        addText(phrase, text, ranges, offset);
        line.append(phrase);
      }
      offset += text.length;
    });
    return line;
  }));
  const signoff = byId('doc-signoff');
  signoff.replaceChildren();
  addText(signoff, file.signoff, matchRanges(file.signoff, needle));
  byId('original').setAttribute('aria-pressed', String(!original));
  byId('proof').disabled = readOnly;
  byId('undo').disabled = readOnly || !record.history.length;
  byId('redo').disabled = readOnly || !record.future.length;
  byId('attach-draft').hidden = record.sealed;
  byId('open-receipt').hidden = !record.sealed;
  byId('show-edits').textContent = '已标记 ' + record.marks.length + ' 处';
  updateMatches();
}

function resetMessage() {
  if (currentRecord().sealed) announce('复核通过');
  else if (original) announce('标记已隐藏');
  else announce('点击文段标错，再点一次可取消。');
}

function render() {
  renderFiles();
  renderDraft();
  resetMessage();
}

function focusPhrase(id) {
  draft.querySelector('[data-phrase="' + id + '"]')?.focus({ preventScroll: true });
}

function setMark(record, id, marked) {
  if (marked) record.marks.push(id);
  else record.marks = record.marks.filter((item) => item !== id);
}

function toggleMark(id) {
  const record = currentRecord();
  if (record.sealed) return;
  selectedId = id;
  original = false;
  const before = record.marks.includes(id);
  setMark(record, id, !before);
  record.history.push({ id, before });
  record.future = [];
  const saved = saveDesk();
  renderDraft();
  focusPhrase(id);
  announce(saved ? (before ? '已取消标记。' : '已标为错误。') : '标记未能保存在本机。');
}

function proofSelected() {
  const selection = window.getSelection();
  let id = selectedId;
  if (selection?.rangeCount && !selection.isCollapsed && draft.contains(selection.anchorNode) && draft.contains(selection.focusNode)) {
    const range = selection.getRangeAt(0);
    const targets = [...draft.querySelectorAll('[data-phrase]')].filter((item) => range.intersectsNode(item));
    id = targets.length === 1 ? targets[0].dataset.phrase : undefined;
  }
  if (id) toggleMark(id);
  else announce('请选中一处文段。');
}

function stepEdit(reverse) {
  const record = currentRecord();
  const entry = (reverse ? record.history : record.future).pop();
  if (!entry) return;
  selectedId = entry.id;
  setMark(record, entry.id, reverse ? entry.before : !entry.before);
  (reverse ? record.future : record.history).push(entry);
  saveDesk();
  renderDraft();
  announce(reverse ? '已撤销上次标记操作。' : '已重做上次标记操作。');
}

function openChanges() {
  const marks = unitsOf(currentFile()).filter((part) => currentRecord().marks.includes(part.id));
  const changes = byId('changes-list');
  if (!marks.length) changes.replaceChildren(make('p', 'empty', '这份原稿还没有标记。'));
  else changes.replaceChildren(...marks.map((part) => {
    const row = make('div', 'change-row');
    row.append(make('strong', '', part.text));
    return row;
  }));
  byId('changes').showModal();
}

function assess(index, marks) {
  const errors = unitsOf(CASES[index]).filter((part) => part.rule !== undefined);
  const marked = new Set(marks);
  const missing = errors.filter((part) => !marked.has(part.id)).length;
  const extra = marked.size - (errors.length - missing);
  return { passed: missing === 0 && extra === 0, missing, extra };
}

function renderReceipt(index, result) {
  if (result.passed) return [];
  const box = make('div', 'receipt-result returned');
  const counts = make('dl', 'receipt-counts');
  for (const [label, count] of [['原稿错误漏标', result.missing], ['正确文段误标', result.extra]]) {
    const row = make('div');
    row.append(make('dt', '', label), make('dd', '', count + ' 处'));
    counts.append(row);
  }
  box.append(counts);
  box.append(button('send', '重新校对', () => openAttachment(index)));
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
  if (byId('desktop-shell').hidden || frontWindow?.dataset.window !== 'editor' || byId('editor-document').hidden) return;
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
