const mailFolders = [
  ['work', '工作信函'],
  ['personal', '私人信函'],
  ['drafts', '草稿'],
  ['sent', '已发送'],
];

let mailboxOpen = false;
let folder = 'work';
let selectedMail;
let composeSource;
let draftToDelete;
let showMessage = false;

function recentTime(stamp) {
  const date = new Date(stamp);
  const now = new Date();
  const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (date.toDateString() === now.toDateString()) return time.format(date);
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
}

function inboxMessages() {
  const personal = MAIL_CONTENT.personal.map((message) => ({
    ...message, kind: 'personal', id: 'personal-' + message.id, time: '昨天 ' + message.time,
  })).reverse();
  const work = [];
  for (const [index, message] of MAIL_CONTENT.tasks.entries()) {
    if (index > 0 && !desk.records[index - 1].sealed) break;
    const prior = desk.outbox.find((item) => item.index === index - 1);
    work.unshift({
      ...message, kind: 'work', id: 'work-' + index, index, time: prior ? recentTime(prior.stamp) : '昨天 ' + message.time,
    });
    const receipts = desk.outbox.filter((item) => item.index === index).map((sent) => {
      const { passed } = sent.result;
      const isLegacyLibrary = index === 0 && sent.attachment.name.startsWith('闭馆通知');
      const preview = passed
        ? (!isLegacyLibrary && message.passedBody || (index + 1 < CASES.length ? '复核通过。下一份原稿另发。' : '复核通过。今天的稿件都校完了。'))
        : (!isLegacyLibrary && message.returnedBody || '这份校对记录有出入，麻烦重新核对规则再发。');
      return {
        id: 'receipt-' + sent.id, kind: 'receipt', index, from: message.from, address: message.address,
        subject: (isLegacyLibrary ? '闭馆通知' : CASES[index].short) + (passed ? ' · 复核通过' : ' · 退回重校') + '（第 ' + sent.attachment.attempt + ' 次）',
        preview, body: [preview], time: recentTime(sent.stamp), result: sent.result,
      };
    });
    work.unshift(...receipts);
  }
  for (const item of desk.storyInbox) {
    (item.folder === 'work' ? work : personal).unshift({
      ...item, kind: item.folder === 'work' ? 'story-work' : 'personal', time: recentTime(item.stamp),
    });
  }
  return { work, personal };
}

function sourceMessage(id) {
  const inbox = inboxMessages();
  return [...inbox.work, ...inbox.personal].find((message) => message.id === id);
}

function viewedFolder(inbox) {
  if (folder === 'work' || folder === 'personal') return inbox[folder];
  if (folder === 'sent') return desk.outbox.map((mail) => ({
    ...mail, kind: 'sent', from: mail.to, address: MAIL_CONTENT.profile.address,
    subject: mail.subject || '无主题', preview: mail.body.split('\n')[0], time: recentTime(mail.stamp),
  }));
  return Object.values(desk.drafts).map((draft) => ({
    ...draft, kind: 'draft', id: draft.sourceId, from: draft.to || '未填写收件人',
    subject: draft.subject || '无主题', address: MAIL_CONTENT.profile.address,
    preview: draft.body.split('\n')[0], time: recentTime(draft.stamp),
  })).sort((a, b) => b.stamp - a.stamp);
}

function isUnread(message) {
  return ['work', 'personal', 'receipt', 'story-work'].includes(message.kind) && !desk.read.includes(message.id);
}

function canReply(message) {
  return mailboxOpen && !!message &&
    (message.kind === 'personal' || (message.kind === 'work' && !desk.records[message.index].sealed));
}

function activateMessage(message) {
  selectedMail = message.id;
  showMessage = true;
  if (isUnread(message)) {
    desk.read.push(message.id);
    saveDesk();
  }
  renderMail();
  if (!message) return;
  const pane = byId('message-pane');
  pane.scrollTop = 0;
  if (window.matchMedia('(max-width: 760px)').matches) pane.querySelector('h2')?.focus({ preventScroll: true });
  else byId('mail-list').querySelector('[aria-current]')?.focus({ preventScroll: true });
}

function renderMailFolders(inbox) {
  const sidebar = byId('mail-sidebar');
  const section = make('p', 'mail-sidebar-label', '信箱');
  sidebar.replaceChildren(section, ...mailFolders.map(([key, label]) => {
    const item = button('mail-folder', '', () => {
      if (folder !== key) selectedMail = undefined;
      folder = key;
      showMessage = false;
      byId('mail-status').textContent = '';
      renderMail();
      sidebar.querySelector('[aria-current]')?.focus({ preventScroll: true });
    });
    const glyph = make('span', 'mailbox-icon icon-' + key);
    glyph.setAttribute('aria-hidden', 'true');
    const count = inbox[key]?.filter(isUnread).length ?? (key === 'drafts' ? Object.keys(desk.drafts).length : 0);
    item.append(glyph, make('span', '', label));
    if (count) item.append(make('span', 'folder-count', String(count)));
    if (folder === key) item.setAttribute('aria-current', 'true');
    return item;
  }));
}

function renderMailList(messages) {
  const list = byId('mail-list');
  const heading = make('p', 'mail-list-label', mailFolders.find(([key]) => key === folder)[1]);
  const count = make('span', '', messages.length + ' 封');
  heading.append(count);
  const rows = messages.map((message) => {
    const row = button('mail-row' + (isUnread(message) ? ' unread' : ''), '', () => activateMessage(message));
    if (message.id === selectedMail) row.setAttribute('aria-current', 'true');
    const top = make('span', 'mail-row-top');
    top.append(make('strong', '', message.from), make('time', '', message.time));
    row.append(top, make('span', 'mail-row-subject', message.subject), make('span', 'mail-row-preview', message.preview));
    return row;
  });
  const emptyLabels = { drafts: '没有草稿', sent: '没有已发送的邮件', work: '暂无工作信函', personal: '暂无私人信函' };
  if (!rows.length) rows.push(make('p', 'mail-empty', emptyLabels[folder]));
  list.replaceChildren(heading, ...rows);
}

function mailAttachment(title, type, action, fileType) {
  const card = button('attachment-card', '', action);
  const extension = fileType ?? (title.endsWith('.doc') ? 'doc' : 'txt');
  const icon = make('span', 'document-kind kind-' + extension, extension.toUpperCase());
  icon.setAttribute('aria-hidden', 'true');
  const copy = make('span', 'attachment-copy');
  copy.append(make('strong', '', title), make('small', '', type));
  const arrow = make('span', 'attachment-arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  card.append(icon, copy, arrow);
  return card;
}

function renderMessage(message) {
  const pane = byId('message-pane');
  byId('mail-reply').disabled = !canReply(message);
  if (!message) {
    pane.replaceChildren(make('p', 'mail-placeholder', '未选择邮件'));
    return;
  }
  const subject = make('h2', '', message.subject);
  subject.tabIndex = -1;
  const head = make('div', 'message-heading');
  const meta = make('div', 'message-meta');
  const nameAddress = ['sent', 'draft'].includes(message.kind) ? MAIL_CONTENT.profile.name : message.from;
  const recipient = ['sent', 'draft'].includes(message.kind) ? message.to : MAIL_CONTENT.profile.name;
  const preview = make('div', 'message-sender');
  preview.append(make('strong', '', nameAddress), make('span', '', message.address ?? ''));
  const details = make('div', 'message-meta-details');
  details.append(preview, make('p', '', '收件人：' + recipient));
  meta.append(details, make('time', '', message.time));
  head.append(subject, meta);
  const body = make('div', 'message-text');
  const paragraphs = Array.isArray(message.body) ? message.body : message.body.split(/\n\s*\n/);
  body.append(...paragraphs.map((paragraph) => make('p', '', paragraph)));
  const attachments = make('div', 'attachment-list');
  if (message.kind === 'work') {
    attachments.append(
      mailAttachment(fileName(message.index), '原稿', () => openAttachment(message.index)),
      mailAttachment(ruleName(message.index), '规则文件', () => showWorkReference(message.index)),
    );
  }
  if (['sent', 'draft'].includes(message.kind) && message.attachment) {
    const attachment = message.attachment;
    attachments.append(message.newMail
      ? selectedMailAttachment(attachment)
      : mailAttachment(attachment.name, '校对记录', () => showReport(message.index, attachment)));
  }
  if (message.kind === 'draft') {
    attachments.append(
      button('send', '继续编辑', () => openCompose(message.id)),
      button('tool', '删除草稿…', () => askToDeleteDraft(message.id)),
    );
  }
  if (message.kind === 'receipt') body.append(...renderReceipt(message.index, message.result));
  pane.replaceChildren(head, body, attachments);
}

function renderMail() {
  byId('mail-login').hidden = mailboxOpen;
  byId('mail-main').hidden = !mailboxOpen;
  byId('mail-account').hidden = !mailboxOpen;
  const badge = byId('mail-unread');
  badge.hidden = true;
  if (!mailboxOpen) return;
  const inbox = inboxMessages();
  const count = [...inbox.work, ...inbox.personal].filter(isUnread).length;
  if (count) {
    badge.hidden = false;
    badge.textContent = count;
    badge.setAttribute('aria-label', count + ' 封未读邮件');
  }
  const messages = viewedFolder(inbox);
  if (!messages.some((message) => message.id === selectedMail)) {
    selectedMail = undefined;
    showMessage = false;
  }
  renderMailFolders(inbox);
  renderMailList(messages);
  renderMessage(messages.find((message) => message.id === selectedMail));
  byId('mail-layout').classList.toggle('show-message', showMessage);
}

function selectMailbox(nextFolder, id) {
  folder = nextFolder;
  selectedMail = id;
  showMessage = !!id;
  renderMail();
}

function setMailAccess(allowed) {
  mailboxOpen = allowed;
  byId('mail-login-error').textContent = '';
  byId('mail-login-form').reset();
  if (!allowed) {
    const composer = byId('compose-window');
    if (!composer.hidden) hideWindow(composer, false);
    composeSource = undefined;
    folder = 'work';
    selectedMail = undefined;
    showMessage = false;
    byId('mail-status').textContent = '';
  }
  renderMail();
}

function labelRecipient(source) {
  return source.from.split(' · ')[0] + ' <' + source.address + '>';
}

function draftReply(source) {
  if (desk.drafts[source.id]) return desk.drafts[source.id];
  const item = {
    sourceId: source.id, index: source.index, to: labelRecipient(source),
    subject: 'Re: ' + source.subject, body: source.replyBody ?? '', stamp: Date.now(), attachment: null,
  };
  desk.drafts[source.id] = item;
  saveDesk();
  return item;
}

function isAttachmentCurrent(draft) {
  const marks = desk.records[draft.index].marks;
  const snapshot = draft.attachment.marks;
  return marks.length === snapshot.length && marks.every((id) => snapshot.includes(id));
}

function updateAttachment(draft) {
  const attempt = desk.outbox.filter((message) => message.index === draft.index).length + 1;
  draft.attachment = { name: reviewName(draft.index, attempt), attempt, marks: [...desk.records[draft.index].marks] };
  desk.localReports[draft.index] = draft.attachment;
  draft.stamp = Date.now();
  const saved = saveDesk();
  renderFiles();
  return saved;
}

function selectedMailAttachment(attachment) {
  if (attachment.type === JIHE_VOLUNTEER.key) {
    return mailAttachment(JIHE_VOLUNTEER.file, '报名表', () => openVolunteerForm(attachment.values, true), 'form');
  }
  return mailAttachment(attachment.name, '附件', () => {
    const file = describeDownloadedFile(attachment.key);
    if (file) file.open();
    else showTextFile(attachment.name, '此文件已不在下载中。');
  }, attachment.fileType);
}

function openAttachmentPicker(draft) {
  const dialog = byId('attachment-picker');
  const list = byId('attachment-picker-files');
  const add = byId('attachment-picker-add');
  let selection;
  add.disabled = true;
  const rows = downloadedFiles().map((file) => {
    const row = mailAttachment(file.name, file.type === 'form' ? '报名表' : '下载文件', () => {
      selection = file;
      for (const option of list.children) option.setAttribute('aria-pressed', String(option === row));
      add.disabled = false;
    }, file.type);
    row.setAttribute('aria-pressed', 'false');
    row.dataset.attachmentKey = file.key;
    return row;
  });
  list.replaceChildren(...(rows.length ? rows : [make('p', '', '下载中没有文件。')]));
  add.onclick = () => {
    if (!selection || desk.drafts[composeSource] !== draft) return;
    draft.attachment = selection.key === JIHE_VOLUNTEER.key
      ? { type: JIHE_VOLUNTEER.key, values: { ...desk.volunteerForm } }
      : { type: 'download', key: selection.key, name: selection.name, fileType: selection.type };
    draft.stamp = Date.now();
    byId('compose-status').textContent = saveDesk() ? '已添加附件。' : '附件未能保存在本机。';
    dialog.close();
    renderComposerAttachment(draft);
    byId('compose-choose-file').focus();
  };
  dialog.showModal();
}

function renderComposerAttachment(draft) {
  const container = byId('compose-attachment');
  if (draft.newMail) {
    container.hidden = false;
    const choose = button('tool', draft.attachment ? '更换附件…' : '选择附件…', () => openAttachmentPicker(draft));
    choose.id = 'compose-choose-file';
    if (draft.attachment) {
      const controls = make('div', 'attachment-controls');
      controls.append(choose, button('tool', '移除', () => {
        draft.attachment = null;
        saveDesk();
        renderComposerAttachment(draft);
        byId('compose-choose-file').focus();
      }));
      container.replaceChildren(selectedMailAttachment(draft.attachment), controls);
    } else {
      container.replaceChildren(choose);
    }
    return;
  }
  if (draft.index === undefined) {
    container.replaceChildren();
    container.hidden = true;
    return;
  }
  container.hidden = false;
  if (!draft.attachment) {
    container.replaceChildren(make('p', '', '请先附上校对记录。'), button('tool', '打开文稿', () => openAttachment(draft.index)));
    return;
  }
  const file = mailAttachment(draft.attachment.name, '校对记录', () => showReport(draft.index, draft.attachment));
  const remove = button('tool', '移除', () => {
    draft.attachment = null;
    saveDesk();
    renderFiles();
    renderComposerAttachment(draft);
  });
  const controls = make('div', 'attachment-controls');
  if (!isAttachmentCurrent(draft)) {
    const update = button('tool', '更新附件', () => {
      const stored = updateAttachment(draft);
      renderComposerAttachment(draft);
      byId('compose-status').textContent = stored ? '已附上最新校对记录。' : '附件未能保存在本机。';
    });
    controls.append(update);
  }
  controls.append(remove);
  container.replaceChildren(file, controls);
}

function startNewMail() {
  if (!mailboxOpen) return;
  const id = 'new-' + crypto.randomUUID();
  desk.drafts[id] = { sourceId: id, newMail: true, to: '', subject: '', body: '', stamp: Date.now(), attachment: null };
  saveDesk();
  openCompose(id);
}

function openCompose(id) {
  const source = sourceMessage(id);
  const fresh = desk.drafts[id]?.newMail === true;
  if (!mailboxOpen || (!fresh && !canReply(source))) return;
  const item = fresh ? desk.drafts[id] : draftReply(source);
  const fixed = source?.kind === 'work';
  const recipient = byId('compose-to');
  const subject = byId('compose-subject');
  const body = byId('compose-body');
  composeSource = id;
  recipient.value = item.to;
  recipient.readOnly = !fresh;
  subject.value = fixed ? 'Re: ' + source.subject : item.subject;
  subject.readOnly = fixed;
  body.value = fixed ? source.replyBody : item.body;
  body.readOnly = fixed;
  byId('compose-label').textContent = fresh ? '新邮件' : '回复';
  byId('compose-status').textContent = '草稿已保存';
  renderComposerAttachment(item);
  renderMail();
  openWindow('compose');
  if (fresh) recipient.focus({ preventScroll: true });
  else if (!fixed) body.focus({ preventScroll: true });
}

function replyToVolunteerApplication(mail) {
  const accepted = mail.subject === JIHE_VOLUNTEER.subject && mail.attachment?.type === JIHE_VOLUNTEER.key;
  let reply = '请核对您发送的邮件主题或内容。';
  if (accepted) {
    reply = completeVolunteerForm(mail.attachment.values)
      ? '您的报名已经收到，请等待初审。'
      : '请完善您的报名信息';
  }
  desk.storyInbox.push({
    id: 'volunteer-reply-' + mail.id, folder: 'personal', from: '济河大学校史馆',
    address: JIHE_VOLUNTEER.address, subject: 'Re: ' + (mail.subject || '无主题'),
    stamp: mail.stamp, preview: reply, body: [reply],
  });
}

function replyToConfiguredMail(mail) {
  for (const [index, rule] of (MAIL_CONTENT.storyReplies ?? []).entries()) {
    if (desk.storyInbox.some((entry) => entry.id === 'story-' + index)) continue;
    if (mail.to.toLowerCase() !== rule.to.toLowerCase() || mail.subject !== rule.subject || mail.body !== rule.body) continue;
    desk.storyInbox.push({
      ...rule.reply, id: 'story-' + index, stamp: Date.now(),
      preview: rule.reply.preview ?? rule.reply.body[0],
    });
  }
}

function askToDeleteDraft(id) {
  if (!mailboxOpen || !Object.hasOwn(desk.drafts, id)) return;
  draftToDelete = id;
  byId('delete-draft-dialog').showModal();
}

function deleteSelectedDraft() {
  const id = draftToDelete;
  if (!mailboxOpen || !Object.hasOwn(desk.drafts, id)) return;
  delete desk.drafts[id];
  draftToDelete = undefined;
  const saved = saveDesk();
  byId('delete-draft-dialog').close();
  if (composeSource === id) {
    const composer = byId('compose-window');
    if (!composer.hidden || composer.dataset.minimized === 'true') hideWindow(composer, false);
    composeSource = undefined;
  }
  renderFiles();
  openWindow('mail');
  selectMailbox('drafts');
  byId('mail-status').textContent = saved ? '已删除草稿。' : '本次删除未能保存在本机。';
}

function attachReview() {
  if (!mailboxOpen) {
    openWindow('mail');
    announce('请先登录邮箱。');
    return;
  }
  const item = draftReply(sourceMessage('work-' + desk.active));
  updateAttachment(item);
  openCompose(item.sourceId);
}

function showAccepted() {
  openWindow('mail');
  if (!mailboxOpen) return;
  const sent = desk.outbox.find((message) => message.index === desk.active);
  if (sent) selectMailbox('work', 'receipt-' + sent.id);
}

function sendReply(event) {
  event.preventDefault();
  const source = sourceMessage(composeSource);
  const draft = desk.drafts[composeSource];
  if (!mailboxOpen || !draft || (!draft.newMail && !canReply(source))) return;
  const fixed = source?.kind === 'work';
  const to = draft.to.trim();
  if (draft.newMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    byId('compose-status').textContent = '请填写有效的收件地址。';
    return;
  }
  const subject = fixed ? 'Re: ' + source.subject : draft.subject.trim();
  const body = fixed ? source.replyBody : draft.body.trim();
  const volunteerApplication = draft.newMail && to.toLowerCase() === JIHE_VOLUNTEER.address;
  if (!volunteerApplication && (!subject || !body)) {
    byId('compose-status').textContent = '请填写主题和正文。';
    return;
  }
  if (fixed && !draft.attachment) {
    byId('compose-status').textContent = '请先附上校对记录。';
    return;
  }
  if (fixed && !isAttachmentCurrent(draft)) {
    byId('compose-status').textContent = '标记有变动，请更新附件。';
    renderComposerAttachment(draft);
    return;
  }
  const stamp = Date.now();
  const result = fixed ? assess(source.index, draft.attachment.marks) : undefined;
  const sent = { ...draft, to, subject, body, stamp, id: 'sent-' + composeSource + '-' + (desk.outbox.length + 1), result };
  desk.outbox.unshift(sent);
  if (volunteerApplication) replyToVolunteerApplication(sent);
  else if (draft.newMail) replyToConfiguredMail(sent);
  if (result?.passed) desk.records[source.index].sealed = true;
  delete desk.drafts[composeSource];
  composeSource = undefined;
  saveDesk();
  hideWindow(byId('compose-window'), false);
  render();
  openWindow('mail');
  selectMailbox('sent', sent.id);
  byId('mail-status').textContent = result
    ? (result.passed ? '复核通过，回执已到。' : '复核退回，请查看工作信函。')
    : (volunteerApplication ? '已发送，有新回信，请查看私人信函。' : '已发送');
}

byId('mail-back').addEventListener('click', () => { showMessage = false; renderMail(); });
byId('mail-refresh').addEventListener('click', () => {
  renderMail();
  byId('mail-status').textContent = '收取完成';
});
byId('mail-compose').addEventListener('click', startNewMail);
byId('mail-reply').addEventListener('click', () => openCompose(selectedMail));
byId('attach-draft').addEventListener('click', attachReview);
byId('open-receipt').addEventListener('click', showAccepted);
byId('compose-form').addEventListener('submit', sendReply);
byId('compose-delete').addEventListener('click', () => askToDeleteDraft(composeSource));
byId('delete-draft-confirm').addEventListener('click', deleteSelectedDraft);
byId('compose-form').addEventListener('input', () => {
  const draft = desk.drafts[composeSource];
  if (!draft) return;
  if (draft.newMail) draft.to = byId('compose-to').value;
  if (!byId('compose-subject').readOnly) draft.subject = byId('compose-subject').value;
  if (!byId('compose-body').readOnly) draft.body = byId('compose-body').value;
  draft.stamp = Date.now();
  byId('compose-status').textContent = saveDesk() ? '草稿已保存' : '草稿未能保存在本机';
  if (folder === 'drafts') renderMail();
});
renderMail();
