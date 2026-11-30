const byId = (id) => document.getElementById(id);
const storageKey = 'language-desk:v1';
const correction = byId('correction');
const draft = byId('doc-content');
const query = byId('query');

function freshRecord() {
  return { edits: {}, history: [], future: [], sealed: false };
}

function loadDesk() {
  const initial = { active: 0, records: CASES.map(freshRecord) };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved?.records || saved.records.length !== CASES.length || !CASES[saved.active]) return initial;
    return { ...saved, records: saved.records.map((record) => ({ ...freshRecord(), ...record })) };
  } catch {
    return initial;
  }
}

const desk = loadDesk();
let selectedId;
let editingPart;
let original = false;
let desktopSelection = desk.active;
let mailIndex;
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

function normalize(value) {
  return value.normalize('NFKC').replace(/\s+/gu, '');
}

function knownValue(part, value) {
  return [part.text, ...part.options].find((option) => normalize(option) === normalize(value));
}

function valueOf(record, part) {
  return record.edits[part.id] ?? part.text;
}

function announce(message) {
  byId('editor-message').textContent = message;
}

function openFile(index) {
  if (index !== desk.active) {
    desk.active = index;
    original = false;
    selectedId = undefined;
    query.value = '';
    matchIndex = 0;
    byId('document-scroll').scrollTop = 0;
    saveDesk();
  }
  desktopSelection = index;
  openWindow('editor');
  render();
  byId('document-title').focus({ preventScroll: true });
}

function renderFiles() {
  const icons = CASES.map((file, index) => {
    const item = button('desktop-file', '', (event) => {
      if (event.detail === 0 || window.matchMedia('(pointer: coarse)').matches) {
        openFile(index);
        return;
      }
      desktopSelection = index;
      for (const [position, icon] of [...byId('desktop-files').children].entries()) {
        icon.classList.toggle('file-selected', position === desktopSelection);
      }
    });
    item.addEventListener('dblclick', () => openFile(index));
    item.classList.toggle('file-selected', desktopSelection === index);
    const icon = make('span', 'desktop-doc', '校');
    icon.setAttribute('aria-hidden', 'true');
    item.append(icon, make('span', '', file.short + '.稿'));
    return item;
  });
  byId('desktop-files').replaceChildren(...icons);

  const entries = CASES.map((file, index) => {
    const item = button('file-row', '', () => openFile(index));
    const icon = make('span', 'file-sheet', '校');
    icon.setAttribute('aria-hidden', 'true');
    item.append(icon);
    const labels = make('span', 'file-row-labels');
    labels.append(make('strong', '', file.short + '.稿'), make('small', '', file.kind));
    item.append(labels, make('span', 'file-row-status', desk.records[index].sealed ? '已签发' : '待校对'));
    return item;
  });
  byId('file-list').replaceChildren(...entries);
  byId('file-progress').textContent = '已签发 ' + desk.records.filter((record) => record.sealed).length + ' / ' + CASES.length + ' 份';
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
  const readOnly = record.sealed || original;
  const needle = query.value.trim().toLocaleLowerCase();
  matches = [];
  byId('file-name').textContent = file.short + '.稿';
  byId('draft-status').textContent = original ? '查看原稿' : record.sealed ? '已签发' : '待校对';
  byId('draft-status').classList.toggle('stage-sealed', record.sealed && !original);
  byId('doc-meta').textContent = file.type + '　·　' + file.id;
  const title = byId('document-title');
  title.replaceChildren();
  addText(title, file.title, matchRanges(file.title, needle));
  draft.replaceChildren(...file.paragraphs.map((paragraph) => {
    const line = make('p');
    const texts = paragraph.map((part) => typeof part === 'string' ? part : original ? part.text : valueOf(record, part));
    const ranges = matchRanges(texts.join(''), needle);
    let offset = 0;
    paragraph.forEach((part, index) => {
      const text = texts[index];
      if (typeof part === 'string') addText(line, text, ranges, offset);
      else {
        const edited = !original && Object.hasOwn(record.edits, part.id);
        const phrase = make('span', 'phrase' + (edited ? ' edited' : ''));
        phrase.dataset.phrase = part.id;
        if (!readOnly) {
          phrase.tabIndex = 0;
          phrase.setAttribute('role', 'button');
          phrase.setAttribute('aria-label', '校对「' + text + '」');
          phrase.classList.toggle('selected', part.id === selectedId);
          phrase.addEventListener('click', () => selectPhrase(part.id));
          phrase.addEventListener('dblclick', () => openCorrection(part));
          phrase.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            openCorrection(part);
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
  byId('original').setAttribute('aria-pressed', String(original));
  byId('proof').disabled = readOnly;
  byId('undo').disabled = readOnly || !record.history.length;
  byId('redo').disabled = readOnly || !record.future.length;
  byId('publish').hidden = record.sealed;
  byId('open-receipt').hidden = !record.sealed;
  byId('show-edits').textContent = '已修改 ' + Object.keys(record.edits).length + ' 处';
  updateMatches();
}

function selectPhrase(id) {
  selectedId = id;
  for (const element of draft.querySelectorAll('[data-phrase]')) {
    element.classList.toggle('selected', element.dataset.phrase === id);
  }
}

function renderReference() {
  const file = currentFile();
  byId('reference-title').textContent = file.short;
  byId('ref-source').textContent = file.source;
  byId('facts').replaceChildren(...file.facts.map(([label, value]) => {
    const fact = make('div', 'fact');
    fact.append(make('h3', '', label), make('p', '', value));
    return fact;
  }));
}

function resetMessage() {
  if (original) announce('正在查看原稿');
  else if (currentRecord().sealed) announce('成稿 · 已签发');
  else announce('双击词句，或选中文字后点「校对」');
}

function render() {
  renderFiles();
  renderDraft();
  renderReference();
  renderMailbox();
  resetMessage();
}

function focusPhrase(id) {
  draft.querySelector('[data-phrase="' + id + '"]')?.focus({ preventScroll: true });
}

function openCorrection(part) {
  if (!part || currentRecord().sealed || original) return;
  editingPart = part;
  selectPhrase(part.id);
  byId('correction-original').textContent = '原文　' + part.text;
  const input = byId('replacement');
  input.value = valueOf(currentRecord(), part);
  input.setCustomValidity('');
  const suggestions = [part.text, ...part.options].map((option) => {
    const chip = button('suggestion', option, () => {
      input.value = option;
      input.setCustomValidity('');
      input.focus();
    });
    chip.setAttribute('aria-label', '填入「' + option + '」');
    return chip;
  });
  byId('suggestions').replaceChildren(...suggestions);
  correction.showModal();
  input.focus();
  input.select();
}

function proofSelected() {
  const selection = window.getSelection();
  let id = selectedId;
  if (selection && !selection.isCollapsed && selection.rangeCount && draft.contains(selection.anchorNode) && draft.contains(selection.focusNode)) {
    const range = selection.getRangeAt(0);
    const targets = [...draft.querySelectorAll('[data-phrase]')].filter((item) => range.intersectsNode(item));
    id = targets.length === 1 ? targets[0].dataset.phrase : undefined;
  }
  const part = unitsOf(currentFile()).find((item) => item.id === id);
  if (!part) {
    announce('先选中正文中的一个词或短句。');
    return;
  }
  openCorrection(part);
}

function setValue(record, part, value) {
  if (value === part.text) delete record.edits[part.id];
  else record.edits[part.id] = value;
}

function submitCorrection(event) {
  event.preventDefault();
  const input = byId('replacement');
  const typed = input.value.trim();
  if (!typed) {
    input.setCustomValidity('请输入替换文字。');
    input.reportValidity();
    return;
  }
  const record = currentRecord();
  const before = valueOf(record, editingPart);
  const after = knownValue(editingPart, typed) ?? typed;
  if (before !== after) {
    record.history.push({ id: editingPart.id, before, after });
    record.future = [];
    setValue(record, editingPart, after);
    const saved = saveDesk();
    renderDraft();
    announce(saved ? '修改已保存。' : '修改未能保存在本机。');
  }
  correction.close();
  focusPhrase(editingPart.id);
}

function stepEdit(reverse) {
  const record = currentRecord();
  const entry = (reverse ? record.history : record.future).pop();
  if (!entry) return;
  const part = unitsOf(currentFile()).find((item) => item.id === entry.id);
  if (!Object.hasOwn(entry, 'after')) entry.after = valueOf(record, part);
  setValue(record, part, reverse ? entry.before : entry.after);
  (reverse ? record.future : record.history).push(entry);
  saveDesk();
  renderDraft();
  announce(reverse ? '已撤销上一次修改。' : '已恢复上一次修改。');
}

function openChanges() {
  const record = currentRecord();
  const edited = unitsOf(currentFile()).filter((part) => Object.hasOwn(record.edits, part.id));
  const changes = byId('changes-list');
  if (!edited.length) changes.replaceChildren(make('p', 'empty', '这份稿件还没有修改。'));
  else changes.replaceChildren(...edited.map((part) => {
    const row = make('div', 'change-row');
    row.append(make('del', '', part.text), make('span', '', '→'), make('strong', '', record.edits[part.id]));
    return row;
  }));
  byId('changes').showModal();
}

function assess(file, record) {
  return unitsOf(file).map((part) => {
    const value = valueOf(record, part);
    const changed = value !== part.text;
    if (!part.correct.length && !changed) return null;
    let verdict = 'missed';
    if (part.correct.includes(value)) verdict = 'fixed';
    else if (changed) verdict = knownValue(part, value) ? 'wrong' : 'pending';
    return { part, value, verdict };
  }).filter(Boolean);
}

const verdicts = { fixed: '改对了', missed: '漏改', wrong: '这处改错了', pending: '自拟改法 · 待复核' };

function renderReceipt(index) {
  const file = CASES[index];
  const record = desk.records[index];
  const parts = unitsOf(file);
  const get = (id) => valueOf(record, parts.find((part) => part.id === id));
  const custom = parts.find((part) => !knownValue(part, get(part.id)));
  const [reader, quote] = custom
    ? ['读者', '这里写着「' + get(custom.id) + '」。我该怎么办？']
    : file.reader(get);
  const heading = make('h2', '', file.short);
  const feedback = make('figure', 'reader-feedback');
  feedback.append(make('figcaption', '', reader), make('blockquote', '', quote));
  const review = make('details', 'review');
  const list = make('ul');
  for (const { part, value, verdict } of assess(file, record)) {
    const row = make('li', 'verdict ' + verdict);
    row.append(make('span', 'verdict-label', verdicts[verdict]));
    row.append(make('strong', '', value === part.text ? '「' + value + '」' : '「' + part.text + '」→「' + value + '」'));
    row.append(make('p', '', part.why));
    const [label, evidence] = file.facts[part.fact];
    row.append(make('small', '', label + ' · ' + evidence));
    list.append(row);
  }
  review.append(make('summary', '', '逐处核对'), list);
  const footer = make('div', 'mail-footer');
  const order = CASES.map((_, step) => (index + step + 1) % CASES.length);
  const next = order.find((position) => !desk.records[position].sealed);
  footer.append(button('text-button', '重新校对', () => {
    desk.records[index] = freshRecord();
    mailIndex = undefined;
    saveDesk();
    openFile(index);
  }));
  if (next !== undefined) footer.append(button('send', '打开下一份', () => openFile(next)));
  return [heading, feedback, review, footer];
}

function renderMailbox() {
  const content = byId('mail-content');
  const sealed = CASES.map((file, index) => ({ file, index })).filter(({ index }) => desk.records[index].sealed);
  byId('mail-label').textContent = sealed.length ? '收件箱 · ' + sealed.length : '收件箱';
  if (!sealed.length) {
    content.replaceChildren(make('h2', '', '暂时没有回执'), make('p', 'empty', '稿件签发后，读者的回复会送到这里。'));
    return;
  }
  const active = sealed.some(({ index }) => index === mailIndex) ? mailIndex : sealed.at(-1).index;
  const tabs = make('div', 'mail-tabs');
  for (const { file, index } of sealed) {
    const tab = button('mail-tab', file.short, () => {
      mailIndex = index;
      renderMailbox();
      content.querySelector('.mail-tab[aria-current]')?.focus();
    });
    if (index === active) tab.setAttribute('aria-current', 'true');
    tabs.append(tab);
  }
  content.replaceChildren(tabs, ...renderReceipt(active));
}

function showReceipt() {
  mailIndex = desk.active;
  renderMailbox();
  openWindow('mail');
}

function signOff() {
  currentRecord().sealed = true;
  original = false;
  saveDesk();
  render();
  showReceipt();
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

byId('correction-form').addEventListener('submit', submitCorrection);
byId('replacement').addEventListener('input', (event) => event.target.setCustomValidity(''));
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
byId('help').addEventListener('click', () => byId('guide-dialog').showModal());
byId('show-edits').addEventListener('click', openChanges);
byId('publish').addEventListener('click', signOff);
byId('open-receipt').addEventListener('click', showReceipt);
byId('zoom').addEventListener('change', (event) => {
  byId('document-scroll').style.setProperty('--zoom', parseInt(event.target.value, 10) / 100);
});
document.addEventListener('keydown', (event) => {
  if ((!event.metaKey && !event.ctrlKey) || event.altKey || document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if (key === 'o') {
    event.preventDefault();
    openWindow('files');
  }
  if (frontWindow?.dataset.window !== 'editor') return;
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
