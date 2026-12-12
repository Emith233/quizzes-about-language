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

const receiptDelay = 1000;
const nextTaskDelay = 1500;
const museumTaskIndex = CASES.findIndex(({ id }) => id === '02');
const expenseTaskIndex = CASES.findIndex(({ id }) => id === '03');
let lastDeliveryCheck = Date.now();
let deliveryTimer;
let arrivalNoticeTimer;
let mailNoticePending = false;

function queueMkThreadMail() {
  const mail = MAIL_CONTENT.mkThreadMail;
  if (!mail || desk.storyInbox.some(({ id }) => id === mail.id)) return;
  NotificationSound.prepare();
  desk.storyInbox.push({ ...mail, stamp: Date.now() + nextTaskDelay });
  saveDesk();
  scheduleMailDelivery();
}

function scheduleChatGatedWorkMail(now) {
  let changed = false;
  if (desk.firstWorkMailAt === undefined && window.hasCompletedIntroChat?.('maomi')) {
    desk.firstWorkMailAt = now + nextTaskDelay;
    changed = true;
  }
  if (desk.expenseWorkMailAt === undefined) {
    const entry = desk.records[expenseTaskIndex];
    const source = 'work-' + expenseTaskIndex;
    const alreadyStarted = entry.sealed || entry.previousCasePassed || desk.read.includes(source)
      || desk.downloaded.includes(expenseTaskIndex) || Object.hasOwn(desk.drafts, source)
      || desk.outbox.some(({ index }) => index === expenseTaskIndex);
    const prior = desk.outbox.find((mail) => mail.index === museumTaskIndex && mail.result?.passed);
    const normalArrival = prior?.nextTaskAt ?? (prior ? (prior.receiptAt ?? prior.stamp) + nextTaskDelay : undefined);
    if (alreadyStarted) {
      desk.expenseWorkMailAt = Math.min(normalArrival ?? now, now);
      changed = true;
    } else if (normalArrival !== undefined && window.hasCompletedIntroChat?.('book')) {
      desk.expenseWorkMailAt = Math.max(normalArrival, now + nextTaskDelay);
      changed = true;
    }
  }
  if (changed) saveDesk();
}

function scheduleMailDelivery() {
  clearTimeout(deliveryTimer);
  const now = Date.now();
  scheduleChatGatedWorkMail(now);
  const deliveries = [desk.firstWorkMailAt, desk.expenseWorkMailAt].filter(Number.isFinite);
  for (const mail of desk.outbox) {
    if (mail.channel === 'bmail') continue;
    if (mail.receiptAt) deliveries.push(mail.receiptAt);
    if (mail.nextTaskAt && mail.index !== museumTaskIndex) deliveries.push(mail.nextTaskAt);
  }
  for (const mail of desk.storyInbox) deliveries.push(mail.stamp);
  const pending = deliveries.filter((stamp) => stamp > lastDeliveryCheck).sort((a, b) => a - b);
  const arrived = pending.some((stamp) => stamp <= now);
  lastDeliveryCheck = now;
  if (arrived) {
    renderMail();
    if (mailboxOpen) {
      showMailArrival();
      byId('mail-status').textContent = '收到一封新邮件';
    }
    window.dispatchEvent(new Event('game:mail-access'));
  }
  const next = pending.find((stamp) => stamp > now);
  if (next) deliveryTimer = setTimeout(scheduleMailDelivery, next - now);
}

function showMailArrival() {
  if (!desktopNotificationsAvailable()) {
    mailNoticePending = true;
    return;
  }
  mailNoticePending = false;
  const notice = byId('mail-arrival');
  notice.textContent = '收到一封新邮件';
  notice.classList.remove('is-leaving');
  notice.classList.add('is-visible');
  clearTimeout(arrivalNoticeTimer);
  arrivalNoticeTimer = setTimeout(dismissMailArrival, 1300);
  NotificationSound.play('mail');
}

window.addEventListener('game:desktop-access', () => {
  if (desktopNotificationsAvailable()) {
    if (mailNoticePending) showMailArrival();
    return;
  }
  clearTimeout(arrivalNoticeTimer);
  const notice = byId('mail-arrival');
  notice.classList.remove('is-visible', 'is-leaving');
  notice.textContent = '';
});

function dismissMailArrival() {
  const notice = byId('mail-arrival');
  notice.classList.remove('is-visible');
  notice.classList.add('is-leaving');
  const exit = notice.getAnimations().find((animation) => animation.animationName === 'desktop-notice-out');
  const finish = () => {
    if (!notice.classList.contains('is-leaving')) return;
    notice.classList.remove('is-leaving');
    notice.textContent = '';
  };
  if (exit) exit.finished.then(finish, finish);
  else finish();
}

function inboxMessages() {
  const now = Date.now();
  const personal = MAIL_CONTENT.personal.map((message) => ({
    ...message, kind: 'personal', id: 'personal-' + message.id, time: '昨天 ' + message.time,
  })).reverse();
  const work = [];
  for (const [task, message] of MAIL_CONTENT.tasks.entries()) {
    if (desk.firstWorkMailAt === undefined) break;
    const index = WORK_CASE_INDICES[task];
    const priorIndex = WORK_CASE_INDICES[task - 1];
    const priorRecord = desk.records[priorIndex];
    if (priorRecord && !priorRecord.sealed && !(index === 2 && priorRecord.previousCasePassed)) break;
    const prior = priorRecord && desk.outbox.find((item) => item.index === priorIndex && item.result?.passed);
    const stamp = index === expenseTaskIndex ? desk.expenseWorkMailAt
      : task === 0 ? desk.firstWorkMailAt : prior?.nextTaskAt ?? prior?.stamp ?? desk.firstWorkMailAt;
    if (stamp === undefined || stamp > now) break;
    work.unshift({
      ...message, kind: 'work', id: 'work-' + index, index, stamp, time: gameEventTime(stamp),
    });
    const receipts = desk.outbox.filter((item) => item.index === index && !(item.receiptAt > now)).map((sent) => {
      const { passed } = sent.result;
      const isLegacyLibrary = index === 0 && sent.attachment.name.startsWith('闭馆通知');
      const response = passed
        ? (!isLegacyLibrary && message.passedBody || (task + 1 < MAIL_CONTENT.tasks.length ? '复核通过。下一份原稿另发。' : '复核通过。今天的稿件都校完了。'))
        : (!isLegacyLibrary && message.returnedBody || '这份校对记录有出入，麻烦重新核对规则再发。');
      const body = response.split('\n\n');
      return {
        id: 'receipt-' + sent.id, kind: 'receipt', index, from: message.from, address: message.address,
        subject: (isLegacyLibrary ? '闭馆通知' : CASES[index].short) + (passed ? ' · 复核通过' : ' · 退回重校') + '（第 ' + sent.attachment.attempt + ' 次）',
        preview: body[0], body, stamp: sent.receiptAt ?? sent.stamp, time: gameEventTime(sent.receiptAt ?? sent.stamp), result: sent.result,
      };
    });
    work.unshift(...receipts);
  }
  for (const item of desk.storyInbox) {
    if (item.stamp > now) continue;
    const mkThreadMail = MAIL_CONTENT.mkThreadMail;
    const message = item.id === mkThreadMail.id
      ? { ...item, preview: mkThreadMail.preview, body: mkThreadMail.body }
      : item;
    (item.folder === 'work' ? work : personal).unshift({
      ...message, kind: item.folder === 'work' ? 'story-work' : 'personal', time: gameEventTime(item.stamp),
    });
  }
  work.sort((a, b) => b.stamp - a.stamp);
  return { work, personal };
}

function sourceMessage(id) {
  const inbox = inboxMessages();
  return [...inbox.work, ...inbox.personal].find((message) => message.id === id);
}

function viewedFolder(inbox) {
  if (folder === 'work' || folder === 'personal') return inbox[folder];
  if (folder === 'sent') return desk.outbox.filter((mail) => mail.channel !== 'bmail').map((mail) => ({
    ...mail, kind: 'sent', from: mail.to, address: MAIL_CONTENT.profile.address,
    subject: mail.subject || '无主题', preview: mail.body.split('\n')[0], time: gameEventTime(mail.stamp),
  }));
  return Object.values(desk.drafts).map((draft) => ({
    ...draft, kind: 'draft', id: draft.sourceId, from: draft.to || '未填写收件人',
    subject: draft.subject || '无主题', address: MAIL_CONTENT.profile.address,
    preview: draft.body.split('\n')[0], time: gameEventTime(draft.stamp),
  })).sort((a, b) => b.stamp - a.stamp);
}

function isUnread(message) {
  return ['work', 'personal', 'receipt', 'story-work'].includes(message.kind) && !desk.read.includes(message.id);
}

function canReply(message) {
  return mailboxOpen && !!message &&
    (message.kind === 'personal' || (message.kind === 'work' && !desk.records[message.index].sealed));
}

function noteMessageOpened(message) {
  if (!message) return;
  const unread = isUnread(message);
  if (unread) desk.read.push(message.id);
  const caseId = message.kind === 'receipt' && message.result.passed ? CASES[message.index]?.id : undefined;
  const openingFinal = caseId === '07' && desk.finalReceiptReadAt === undefined;
  const findingFatherClue = caseId === '03' && desk.fatherClueAt === undefined;
  if (openingFinal) desk.finalReceiptReadAt = Date.now();
  if (findingFatherClue) desk.fatherClueAt = Date.now();
  if (unread || openingFinal || findingFatherClue) saveDesk();
}

function activateMessage(message) {
  selectedMail = message.id;
  showMessage = true;
  noteMessageOpened(message);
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
    const glyph = make('span', 'ui-icon mailbox-icon icon-' + key);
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
  const arrow = makeUiIcon('arrow-up-right', 'attachment-arrow');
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
  preview.append(make('strong', '', nameAddress));
  if (message.address && message.address !== nameAddress) preview.append(make('span', '', message.address));
  const details = make('div', 'message-meta-details');
  details.append(preview, make('p', '', '收件人：' + recipient));
  meta.append(details, make('time', '', message.time));
  head.append(subject, meta);
  const body = make('div', 'message-text');
  const paragraphs = Array.isArray(message.body) ? message.body : message.body.split(/\n\s*\n/);
  body.append(...paragraphs.map((paragraph, index) => {
    const isMkSignature = message.id === MAIL_CONTENT.mkThreadMail.id && index === paragraphs.length - 1;
    return make('p', isMkSignature ? 'mail-signature' : '', displayMkClue(paragraph));
  }));
  const attachments = make('div', 'attachment-list');
  if (message.kind === 'work') {
    const index = message.index;
    const file = CASES[index];
    attachments.append(mailAttachment(fileName(index), '原稿', () => openAttachment(index), file.attachmentType));
    if (file.scans) {
      file.scans.forEach((scan, i) => {
        attachments.append(mailAttachment(scan.name + '.png', '图片', () => showWorkReference(index, i), 'png'));
      });
    } else if (file.references) {
      file.references.forEach(({ name }, i) => {
        attachments.append(mailAttachment(name, '核验参考', () => showWorkReference(index, i)));
      });
    } else if (file.ruleTitle) {
      attachments.append(mailAttachment(ruleName(index), '规则文件', () => showWorkReference(index)));
    }
  }
  if (['sent', 'draft'].includes(message.kind) && message.attachment) {
    const attachment = message.attachment;
    attachments.append(message.newMail
      ? selectedMailAttachment(attachment)
      : mailAttachment(attachment.name, CASES[message.index]?.reportLabel ?? '校对记录', () => showReport(message.index, attachment)));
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
  const inbox = mailboxOpen ? inboxMessages() : null;
  const count = inbox ? [...inbox.work, ...inbox.personal].filter(isUnread).length : 0;
  for (const badge of document.querySelectorAll('[data-app-unread="mail"]')) {
    setNotificationBadge(badge, count, { label: count + ' 封未读邮件' });
  }
  if (!inbox) return;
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
  if (showMessage) noteMessageOpened(sourceMessage(id));
  renderMail();
}

function setMailAccess(allowed) {
  mailboxOpen = allowed;
  if (allowed && !desk.mailSignedIn) {
    desk.mailSignedIn = true;
    saveDesk();
  }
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
    clearTimeout(arrivalNoticeTimer);
    const notice = byId('mail-arrival');
    notice.classList.remove('is-visible', 'is-leaving');
    notice.textContent = '';
  }
  renderMail();
  window.dispatchEvent(new Event('game:mail-access'));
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
  const record = desk.records[draft.index];
  if (CASES[draft.index].greetingCard) return (record.greetingText ?? '') === (draft.attachment.greetingText ?? '');
  const marks = record.marks;
  const snapshot = draft.attachment.marks;
  return marks.length === snapshot.length && marks.every((id) => snapshot.includes(id));
}

function updateAttachment(draft) {
  const attempt = desk.outbox.filter((message) => message.index === draft.index).length + 1;
  draft.attachment = { name: reviewName(draft.index, attempt), attempt, marks: [...desk.records[draft.index].marks] };
  if (CASES[draft.index].greetingCard) draft.attachment.greetingText = desk.records[draft.index].greetingText ?? '';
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
  if (attachment.type === MIZU_ANSWER_FILE.key) {
    return mailAttachment(MIZU_ANSWER_FILE.name, '答题表', () => openMizuAnswers(attachment.values, true), 'form');
  }
  return mailAttachment(attachment.name, '附件', () => {
    const file = describeDownloadedFile(attachment.key);
    if (file) file.open();
    else showTextFile(attachment.name, '此文件已不在下载中。');
  }, attachment.fileType);
}

function chooseDownloadedFile(onChoose) {
  const dialog = byId('attachment-picker');
  const list = byId('attachment-picker-files');
  const add = byId('attachment-picker-add');
  let selection;
  add.disabled = true;
  const rows = downloadedFiles().map((file) => {
    const row = mailAttachment(file.name, file.key === JIHE_VOLUNTEER.key ? '报名表' : '下载文件', () => {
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
    if (!selection) return;
    dialog.close();
    onChoose(selection);
  };
  dialog.showModal();
}

function openAttachmentPicker(draft) {
  chooseDownloadedFile((selection) => {
    if (desk.drafts[composeSource] !== draft) return;
    if (selection.key === JIHE_VOLUNTEER.key) {
      draft.attachment = { type: JIHE_VOLUNTEER.key, values: { ...desk.volunteerForm } };
    } else if (selection.key === MIZU_ANSWER_FILE.key) {
      draft.attachment = { type: MIZU_ANSWER_FILE.key, values: [...desk.mizuAnswers] };
    } else {
      draft.attachment = { type: 'download', key: selection.key, name: selection.name, fileType: selection.type };
    }
    draft.stamp = Date.now();
    byId('compose-status').textContent = saveDesk() ? '已添加附件。' : '附件未能保存在本机。';
    renderComposerAttachment(draft);
    byId('compose-choose-file').focus();
  });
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
    const label = CASES[draft.index].reportLabel ?? '校对记录';
    container.replaceChildren(make('p', '', '请先附上' + label + '。'), button('tool', '打开文稿', () => openAttachment(draft.index)));
    return;
  }
  const file = mailAttachment(draft.attachment.name, CASES[draft.index].reportLabel ?? '校对记录', () => showReport(draft.index, draft.attachment));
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
      byId('compose-status').textContent = stored ? '已更新附件。' : '附件未能保存在本机。';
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
  recipient.value = fixed ? labelRecipient(source) : item.to;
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
      ? '恭喜您通过初审，您志愿期间的访客编号为：' + JIHE_VOLUNTEER.visitorNumber + '，请查收保存。'
      : '请完善您的报名信息';
  }
  desk.storyInbox.push({
    id: 'volunteer-reply-' + mail.id, folder: 'personal', from: '济河大学校史馆',
    address: JIHE_VOLUNTEER.address, subject: 'Re: ' + (mail.subject || '无主题'),
    stamp: mail.stamp + receiptDelay, preview: reply, body: [reply],
  });
}

function replyToPoliceMail(mail) {
  const { address, hotel, yang, wrongSubject } = MAIL_CONTENT.police;
  const forYang = mail.subject === yang.subject;
  const route = forYang ? yang : hotel;
  const requiredKey = forYang ? yang.attachment : 'rule-0:' + CASES.findIndex(({ id }) => id === 'MK03');
  const requiredName = forYang ? '周平_陈述书.pdf' : '酒店事件的佐证材料';
  let id = 'police-feedback-' + mail.id;
  let from = address;
  let reply;
  if (mail.subject !== route.subject) {
    reply = wrongSubject;
  } else if (!mail.attachment) {
    reply = '邮件中未发现附件，请补附' + requiredName + '后重新发送。';
  } else if (mail.attachment.type !== 'download' || mail.attachment.key !== requiredKey) {
    reply = '附件与本次线索不符，请核对文件后重新发送。';
  } else {
    id = route.id;
    from = forYang ? '杨峰' : address;
    reply = route.reply;
  }
  if (desk.storyInbox.some((entry) => entry.id === id)) return;
  desk.storyInbox.push({
    id, from, address, folder: 'personal', subject: 'Re: ' + (mail.subject || '无主题'),
    stamp: mail.stamp + receiptDelay, preview: reply, body: [reply],
  });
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
  if (currentFile().channel === 'bmail') return Bmail.attachReview();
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
  if (currentFile().channel === 'bmail') return Bmail.showAccepted();
  openWindow('mail');
  if (!mailboxOpen) return;
  const sent = desk.outbox.find((message) => message.index === desk.active);
  if (!sent) return;
  const receiptId = 'receipt-' + sent.id;
  if (sourceMessage(receiptId)) selectMailbox('work', receiptId);
  else byId('mail-status').textContent = '复核回执待送达';
}

function sendReply(event) {
  event.preventDefault();
  const source = sourceMessage(composeSource);
  const draft = desk.drafts[composeSource];
  if (!mailboxOpen || !draft || (!draft.newMail && !canReply(source))) return;
  const fixed = source?.kind === 'work';
  const to = fixed ? labelRecipient(source) : draft.to.trim();
  if (draft.newMail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    byId('compose-status').textContent = '请填写有效的收件地址。';
    return;
  }
  const subject = fixed ? 'Re: ' + source.subject : draft.subject.trim();
  const body = fixed ? source.replyBody : draft.body.trim();
  const volunteerApplication = draft.newMail && to.toLowerCase() === JIHE_VOLUNTEER.address;
  const mizuSubmission = draft.newMail && to.toLowerCase() === MIZU_ANSWER_FILE.address;
  const policeSubmission = draft.newMail && to.toLowerCase() === MAIL_CONTENT.police.address;
  if (!volunteerApplication && !mizuSubmission && !policeSubmission && (!subject || !body)) {
    byId('compose-status').textContent = '请填写主题和正文。';
    return;
  }
  if (fixed && !draft.attachment) {
    byId('compose-status').textContent = '请先附上' + (CASES[source.index].reportLabel ?? '校对记录') + '。';
    return;
  }
  if (fixed && !isAttachmentCurrent(draft)) {
    byId('compose-status').textContent = '文稿有变动，请更新附件。';
    renderComposerAttachment(draft);
    return;
  }
  const stamp = Date.now();
  const result = fixed ? assess(source.index, draft.attachment.marks, draft.attachment.greetingText) : undefined;
  const sent = { ...draft, to, subject, body, stamp, id: 'sent-' + composeSource + '-' + (desk.outbox.length + 1), result };
  NotificationSound.prepare();
  if (fixed) {
    sent.receiptAt = stamp + receiptDelay;
    if (result.passed && source.index !== WORK_CASE_INDICES.at(-1)) sent.nextTaskAt = sent.receiptAt + nextTaskDelay;
  }
  desk.outbox.unshift(sent);
  if (volunteerApplication) replyToVolunteerApplication(sent);
  else if (mizuSubmission) {
    const reply = mizuReply(sent);
    desk.storyInbox.push({
      id: 'mizu-reply-' + sent.id, folder: 'personal', from: '谜zu',
      address: MIZU_ANSWER_FILE.address, subject: 'Re: ' + (sent.subject || '无主题'),
      stamp: sent.stamp + receiptDelay, preview: reply, body: [reply],
    });
  } else if (policeSubmission) replyToPoliceMail(sent);
  if (result?.passed) desk.records[source.index].sealed = true;
  delete desk.drafts[composeSource];
  composeSource = undefined;
  saveDesk();
  hideWindow(byId('compose-window'), false);
  render();
  openWindow('mail');
  selectMailbox('sent', sent.id);
  byId('mail-status').textContent = fixed ? '已发送，等待复核' : '已发送';
  scheduleMailDelivery();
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
document.addEventListener('game:cycle-change', renderMail);
renderMail();
scheduleMailDelivery();

window.addEventListener('game:mk-searched', () => { if (mailboxOpen) renderMail(); });
