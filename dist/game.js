const byId = (id) => document.getElementById(id);
const storageKey = 'language-desk:v1';

function freshRecord() {
  return { edits: {}, history: [], sealed: false };
}

function loadDesk() {
  const initial = { active: 0, records: CASES.map(freshRecord) };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.records) || saved.records.length !== CASES.length) return initial;
    if (!Number.isInteger(saved.active) || !CASES[saved.active]) return initial;
    return saved;
  } catch {
    return initial;
  }
}

const desk = loadDesk();

function saveDesk() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(desk));
  } catch {
    // A browser session can still play when local storage is unavailable.
  }
}

function make(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== undefined) el.textContent = content;
  return el;
}

function makeButton(className, label, action) {
  const el = make('button', className, label);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}

const draft = byId('doc-content');
const editor = byId('editor');
const receipt = byId('receipt');
const workTabs = [byId('reference-tab'), byId('edits-tab')];
const workPanels = [byId('reference-panel'), byId('edits-panel')];
let editingId;
let receiptOrigin;

function selectTab(index, focus = false) {
  workTabs.forEach((tab, position) => {
    tab.setAttribute('aria-selected', String(index === position));
    tab.tabIndex = index === position ? 0 : -1;
    workPanels[position].hidden = index !== position;
  });
  if (focus) workTabs[index].focus();
}

function unitsOf(file) {
  return file.paragraphs.flat().filter((part) => typeof part !== 'string');
}

function focusPhrase(id) {
  document.getElementById('phrase-' + id)?.focus({ preventScroll: true });
}

function selectFile(index) {
  if (index === desk.active) return;
  desk.active = index;
  saveDesk();
  selectTab(0);
  render();
  byId('draft-heading').focus();
}

function renderQueue() {
  byId('queue').replaceChildren(...CASES.map((file, index) => {
    const entry = makeButton('queue-item', '', () => selectFile(index));
    if (index === desk.active) entry.setAttribute('aria-current', 'step');
    entry.append(make('span', 'queue-number', file.id));
    const label = make('span', 'queue-label');
    label.append(make('strong', '', file.short), make('small', '', file.kind));
    entry.append(label);
    if (desk.records[index].sealed) entry.append(make('span', 'file-state', '已签'));
    return entry;
  }));
}

function renderDraft(file, record) {
  byId('draft-status').textContent = record.sealed ? '已签发' : '待签发';
  byId('draft-status').classList.toggle('is-sealed', record.sealed);
  byId('doc-meta').textContent = 'DOC–' + file.id + '  /  ' + file.type;
  byId('draft-heading').textContent = file.title;
  draft.replaceChildren(...file.paragraphs.map((paragraph) => {
    const line = make('p');
    for (const part of paragraph) {
      if (typeof part === 'string') {
        line.append(part);
        continue;
      }
      const changed = Object.hasOwn(record.edits, part.id);
      const current = changed ? record.edits[part.id] : part.text;
      if (record.sealed) {
        line.append(make('span', changed ? 'phrase changed sealed' : '', current));
        continue;
      }
      const el = makeButton(changed ? 'phrase changed' : 'phrase', current, () => openEditor(part));
      el.id = 'phrase-' + part.id;
      el.setAttribute('aria-label', '修订「' + current + '」');
      line.append(el);
    }
    return line;
  }));
  byId('doc-signoff').textContent = file.signoff;
  byId('draft-hint').textContent = record.sealed ? '此页显示已签发的成稿' : '点击正文中的词句，查看可选改法';
  byId('signed-copy').hidden = !record.sealed;
  byId('jump-reference').hidden = record.sealed;
}

function renderReference(file) {
  byId('ref-source').textContent = '来源 · ' + file.source;
  byId('facts').replaceChildren(...file.facts.map(([label, value]) => {
    const fact = make('div', 'fact');
    fact.append(make('h3', '', label), make('p', '', value));
    return fact;
  }));
}

function renderEdits(file, record) {
  const changed = unitsOf(file).filter((part) => Object.hasOwn(record.edits, part.id));
  const count = changed.length;
  byId('edit-count').textContent = count;
  byId('edit-summary').textContent = '已修订 ' + count + ' 处';
  byId('undo').disabled = record.sealed || !record.history.length;
  const log = byId('edits-panel');
  if (!count) {
    log.replaceChildren(make('p', 'empty', '还没有修订。修改过的词句会显示在这里。'));
    return;
  }
  log.replaceChildren(...changed.map((part) => {
    const row = make('div', 'edit-row');
    row.append(make('del', '', part.text), make('span', 'edit-arrow', '→'), make('strong', '', record.edits[part.id]));
    if (!record.sealed) row.append(makeButton('quiet', '修改', () => openEditor(part)));
    return row;
  }));
}

function render() {
  const file = CASES[desk.active];
  const record = desk.records[desk.active];
  renderQueue();
  renderDraft(file, record);
  renderReference(file);
  renderEdits(file, record);
  byId('publish').hidden = record.sealed;
  byId('progress').textContent = '已签发 ' + desk.records.filter((entry) => entry.sealed).length + ' / ' + CASES.length + ' 份';
}

function setEdit(record, part, value) {
  if (value === part.text) delete record.edits[part.id];
  else record.edits[part.id] = value;
}

function openEditor(part) {
  const record = desk.records[desk.active];
  if (record.sealed) return;
  editingId = part.id;
  const current = record.edits[part.id] ?? part.text;
  byId('original-phrase').textContent = '原稿 · ' + part.text;
  byId('options').replaceChildren(...[part.text, ...part.options].map((option, index) => {
    const chosen = option === current;
    const button = makeButton('option' + (chosen ? ' chosen' : ''), '', () => {
      if (!chosen) {
        record.history.push({ id: part.id, before: current });
        setEdit(record, part, option);
        saveDesk();
        render();
      }
      editor.close();
    });
    button.setAttribute('aria-pressed', String(chosen));
    button.append(make('span', '', option), make('small', '', chosen ? '当前' : index === 0 ? '原文' : '选用'));
    if (chosen) button.autofocus = true;
    return button;
  }));
  editor.showModal();
}

function undo() {
  const record = desk.records[desk.active];
  const prior = record.history.pop();
  if (!prior) return;
  const part = unitsOf(CASES[desk.active]).find(({ id }) => id === prior.id);
  setEdit(record, part, prior.before);
  saveDesk();
  render();
  if (byId('undo').disabled) focusPhrase(part.id);
}

function assess(file, get) {
  return unitsOf(file).map((part) => {
    const value = get(part.id);
    const changed = value !== part.text;
    if (!part.correct.length && !changed) return null;
    const verdict = part.correct.includes(value) ? 'fixed' : changed ? 'wrong' : 'missed';
    return { part, value, verdict };
  }).filter(Boolean);
}

const verdicts = { fixed: '改对了', missed: '这一处漏改了', wrong: '这一改有误' };

function openReceipt() {
  const index = desk.active;
  const file = CASES[index];
  const record = desk.records[index];
  if (!record.sealed) return;
  receiptOrigin = document.activeElement;
  const parts = unitsOf(file);
  const get = (id) => record.edits[id] ?? parts.find((part) => part.id === id).text;
  const [reader, quote] = file.reader(get);
  const feedback = make('figure', 'reader-feedback');
  feedback.append(make('figcaption', '', '读者反馈 · ' + reader), make('blockquote', '', '“' + quote + '”'));
  const results = assess(file, get);
  const rows = results.map(({ part, value, verdict }) => {
    const row = make('li', 'verdict ' + verdict);
    row.append(make('span', 'verdict-label', verdicts[verdict]));
    row.append(make('strong', '', value === part.text ? '「' + value + '」' : '「' + part.text + '」→「' + value + '」'));
    row.append(make('p', '', part.why));
    const [label, evidence] = file.facts[part.fact];
    row.append(make('small', '', '工作单 · ' + label + '｜' + evidence));
    return row;
  });
  const review = make('details', 'review');
  const summary = make('summary', '', '展开逐处核对');
  const list = make('ul', 'verdicts');
  list.append(...rows);
  review.append(summary, list);
  const content = byId('receipt-content');
  content.replaceChildren(make('p', 'receipt-doc', 'DOC–' + file.id + ' / ' + file.title), feedback, review);
  const order = [...CASES.slice(index + 1).keys()].map((n) => n + index + 1);
  const next = [...order, ...CASES.slice(0, index).keys()].find((n) => !desk.records[n].sealed);
  const retry = makeButton('quiet', '重新审阅本件', () => {
    desk.records[index] = freshRecord();
    saveDesk();
    receipt.close();
    selectTab(0);
    render();
    byId('draft-heading').focus();
  });
  const continuation = next === undefined
    ? makeButton('primary', '返回终审台', () => receipt.close())
    : makeButton('primary', '审阅下一份 ↗', () => {
      receipt.close();
      selectFile(next);
    });
  byId('receipt-actions').replaceChildren(retry, continuation);
  receipt.showModal();
}

function signOff() {
  desk.records[desk.active].sealed = true;
  saveDesk();
  render();
  openReceipt();
}

workTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(index));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    selectTab(event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index, true);
  });
});

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => dialog.close()));
});

editor.addEventListener('close', () => {
  if (document.activeElement === document.body) focusPhrase(editingId);
});
receipt.addEventListener('close', () => {
  if (document.activeElement !== document.body) return;
  if (receiptOrigin instanceof HTMLElement && receiptOrigin !== document.body && !receiptOrigin.hidden) receiptOrigin.focus();
  else if (!byId('signed-copy').hidden) byId('signed-copy').focus();
});

byId('jump-reference').addEventListener('click', () => selectTab(0, true));
byId('jump-draft').addEventListener('click', () => byId('draft-heading').focus());
byId('guide').addEventListener('click', () => byId('guide-dialog').showModal());
byId('undo').addEventListener('click', undo);
byId('publish').addEventListener('click', signOff);
byId('signed-copy').addEventListener('click', openReceipt);
render();
