(() => {
  const STORAGE_KEY = 'yubao-office:bmail';
  const SESSION_KEY = 'yubao:bmail';
  const fields = ['sender', 'recipient', 'subject', 'body', 'attachment'];
  const panel = byId('bmail-window');
  const login = byId('bmail-login-form');
  const form = byId('bmail-form');
  const status = byId('bmail-status');
  const list = byId('bmail-message-list');
  const views = [...panel.querySelectorAll('[data-bmail-view]')];
  let loggedIn = readSession(SESSION_KEY);
  let view = 'inbox';
  const jobs = new Map([
    ['MK01', MAIL_CONTENT.mkJob], ['MK02', MAIL_CONTENT.mkMigration],
    ['MK03', MAIL_CONTENT.mkHotel],
  ].map(([caseId, mail]) => [mail.id, {
    ...mail, index: CASES.findIndex((file) => file.id === caseId), replySubject: 'Re: ' + mail.subject,
  }]));
  const job = jobs.get(MAIL_CONTENT.mkJob.id);
  const identity = MAIL_CONTENT.mkIdentity;
  const evidence = MAIL_CONTENT.mkEvidence;
  const identityChallenge = {
    ...identity.challenge, sender: job.sender,
    recipient: MAIL_CONTENT.bmail.address, stamp: gameClockOrigin - 1,
  };
  let lastDelivery = Date.now();
  let deliveryTimer;

  function jobSent(index) {
    return desk.outbox.filter((message) => message.channel === 'bmail' && (index === undefined || message.index === index));
  }

  function inboxMessages(mailbox) {
    const receipts = jobSent().flatMap((message) => {
      const task = jobs.get(message.sourceId);
      if (!task) return [];
      const receipt = {
        id: 'bmail-receipt-' + message.id, sender: task.sender, subject: task.replySubject,
        recipient: MAIL_CONTENT.bmail.address, stamp: message.receiptAt,
        body: message.result.passed ? task.passedBody : task.returnedBody,
        jobReceipt: true, result: message.result, index: task.index,
      };
      return [receipt];
    });
    const tasks = [...jobs.values()];
    for (const [index, task] of tasks.slice(1).entries()) {
      const accepted = jobSent(tasks[index].index).find((message) => message.result.passed);
      if (accepted) receipts.push({
        ...task, recipient: MAIL_CONTENT.bmail.address, stamp: accepted.receiptAt + 1500,
      });
    }
    return [identityChallenge, ...mailbox.inbox, ...receipts].sort((a, b) => b.stamp - a.stamp);
  }

  function scheduleDelivery() {
    clearTimeout(deliveryTimer);
    const now = Date.now();
    const mailbox = readMailbox();
    const identityReply = mailbox.inbox.find(({ id }) => id === identity.reply.id);
    if (identityReply?.stamp <= now && readErmianState().ledgerFound && window.hasCompletedYangChat()
      && !mailbox.inbox.some(({ id }) => id === evidence.id)) {
      const { id, sender, subject, body } = evidence;
      mailbox.inbox.unshift({ id, sender, subject, body,
        recipient: MAIL_CONTENT.bmail.address, stamp: now + 1200 });
      if (!writeMailbox(mailbox)) mailbox.inbox.shift();
    }
    const pending = inboxMessages(mailbox).filter(({ stamp }) => stamp > lastDelivery);
    lastDelivery = now;
    if (pending.some(({ stamp }) => stamp <= now)) {
      if (loggedIn) {
        if (view === 'inbox') showView('inbox');
        else updateUnread();
        showMailArrival();
      }
      window.dispatchEvent(new Event('game:bmail-delivery'));
    }
    const next = pending.filter(({ stamp }) => stamp > now).at(-1);
    if (next) deliveryTimer = setTimeout(scheduleDelivery, next.stamp - now);
  }

  function draftFields(value) {
    return Object.fromEntries(fields.map((key) => [key, typeof value?.[key] === 'string' ? value[key] : '']));
  }

  function validMessages(messages) {
    return Array.isArray(messages) ? messages.filter((message) => message
      && typeof message.recipient === 'string' && typeof message.subject === 'string'
      && typeof message.body === 'string' && Number.isFinite(message.stamp)
      && Math.abs(message.stamp) <= 8.64e15) : [];
  }

  function readMailbox() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch {}
    const draft = draftFields(saved?.draft);
    if (draft.recipient.toLowerCase() === job.sender && draft.subject === 'Re: 我这一笔大单子，做不做？') draft.subject = job.replySubject;
    const inbox = validMessages(saved?.inbox).map((message) => {
      if (message.id === job.id) return { ...message, subject: job.subject, body: job.body };
      if (message.id === identity.reply.id) return { ...message, ...identity.reply };
      if (message.id === evidence.id) return { ...message, body: evidence.body };
      return message;
    });
    return {
      draft, sent: validMessages(saved?.sent), inbox,
      read: Array.isArray(saved?.read) ? saved.read.filter((id) => typeof id === 'string') : [],
    };
  }

  function writeMailbox(mailbox) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mailbox));
      return true;
    } catch {
      return false;
    }
  }

  function updateUnread(mailbox = readMailbox()) {
    const count = loggedIn ? inboxMessages(mailbox)
      .filter(({ id, stamp }) => id && stamp <= Date.now() && !mailbox.read.includes(id)).length : 0;
    for (const badge of document.querySelectorAll('[data-app-unread="bmail"], #bmail-inbox-unread')) {
      setNotificationBadge(badge, count, { label: count + ' 封未读邮件' });
    }
  }

  function fillCompose(draft) {
    for (const key of fields) byId('bmail-' + key).value = draft[key];
  }

  function readCompose() {
    return { ...Object.fromEntries(fields.map((key) => [key, byId('bmail-' + key).value])),
      sender: MAIL_CONTENT.bmail.address };
  }

  function showCompose() {
    const draft = readMailbox().draft;
    fillCompose({ ...draft, sender: MAIL_CONTENT.bmail.address });
    renderAttachment();
  }

  function renderAttachment() {
    const container = byId('bmail-attachment-panel');
    const field = byId('bmail-attachment');
    const choose = button('tool', field.value ? '更换附件…' : '选择附件…', () => {
      chooseDownloadedFile((file) => setAttachment(file.key));
    });
    choose.id = 'bmail-choose-file';
    if (!field.value) {
      container.replaceChildren(choose);
      return;
    }
    const file = describeDownloadedFile(field.value);
    const card = file ? mailAttachment(file.name, '附件', file.open, file.type)
      : make('p', 'bmail-record-meta', '附件不可用');
    const controls = make('div', 'attachment-controls');
    controls.append(choose, button('tool', '移除', () => setAttachment('')));
    container.replaceChildren(card, controls);
  }

  function setAttachment(key) {
    byId('bmail-attachment').value = key;
    const mailbox = readMailbox();
    mailbox.draft = readCompose();
    status.textContent = writeMailbox(mailbox) ? '草稿已保存' : '草稿未能保存';
    renderAttachment();
    byId('bmail-choose-file').focus();
  }

  function replyTo(message) {
    const mailbox = readMailbox();
    if (Object.values(mailbox.draft).some(Boolean)
      && !window.confirm('用这封回复替换当前草稿？')) return;
    mailbox.draft = {
      ...draftFields(), sender: MAIL_CONTENT.bmail.address, recipient: message.sender,
      subject: /^re:/i.test(message.subject) ? message.subject : 'Re: ' + message.subject,
      body: jobs.get(message.id)?.replyBody ?? '',
    };
    if (writeMailbox(mailbox)) showView('compose');
  }

  function messageCard(message) {
    const entry = make('details', 'bmail-record');
    if (message.id) entry.dataset.messageId = message.id;
    const isIdentityChallenge = message.id === identity.challenge.id;
    const sender = isIdentityChallenge ? 'not***@relay-****.cc' : (message.sender || '未记录');
    const meta = make('p', 'bmail-record-meta',
      '发件人：' + sender + ' · 收件人：' + message.recipient + ' · ' + gameEventTime(message.stamp));
    const heading = make('summary', '', displayMkClue(message.subject));
    const paragraphs = message.body.replace(/\r\n/g, '\n').split('\n');
    const lines = message.id === evidence.id ? paragraphs : paragraphs.filter((line) => line.trim());
    const hasSignature = message.sender === job.sender && lines.at(-1)?.trim() === identity.signature;
    if (hasSignature) lines.pop();
    const body = make('p', 'bmail-record-body', displayMkClue(lines.join('\n').trimEnd()));
    if (isIdentityChallenge) body.append(make('strong', '', message.bold), message.ending);
    if (isIdentityChallenge) body.append('\n\n代号＊＊');
    else if (hasSignature || message.id === identity.reply.id) body.append('\n\n' + displayMkClue(identity.signature));
    entry.append(heading, meta, body);
    const attachments = make('div', 'attachment-list');
    const task = jobs.get(message.id);
    if (task) {
      const { index } = task;
      const { scans = [], references = [] } = CASES[index];
      scans.forEach((scan, i) => attachments.append(
        mailAttachment(scan.name + '.png', '图片', () => showWorkReference(index, i), 'png'),
      ));
      references.forEach((reference, i) => attachments.append(
        mailAttachment(reference.name, '参考资料', () => showWorkReference(index, i), 'txt'),
      ));
      attachments.append(mailAttachment(fileName(index), '原稿', () => openAttachment(index)));
    }
    if (message.id === evidence.id) {
      for (const scan of evidence.images) {
        attachments.append(mailAttachment(scan.name + '.png', '图片', () => downloadMkEvidence(scan), 'png'));
      }
    }
    if (message.jobReceipt && !message.result.passed) {
      entry.append(make('p', 'bmail-record-meta', '漏标 ' + message.result.missing + ' 处，误标 ' + message.result.extra + ' 处。'));
      entry.append(button('bmail-link', '重新校对', () => openAttachment(message.index)));
    }
    if (message.review) {
      attachments.append(mailAttachment(message.review.name, '校对记录', () => showReport(message.index, message.review)));
    } else if (message.attachment) {
      const file = describeDownloadedFile(message.attachment);
      const name = file?.name ?? message.attachmentName ?? '附件不可用';
      attachments.append(file ? mailAttachment(name, '附件', file.open, file.type) : make('p', 'bmail-record-meta', name));
    }
    if (attachments.childElementCount) entry.append(attachments);
    if (view === 'inbox' && message.id && !readMailbox().read.includes(message.id)) {
      entry.classList.add('bmail-unread');
      entry.addEventListener('toggle', () => {
        if (!entry.open) return;
        const mailbox = readMailbox();
        if (!mailbox.read.includes(message.id)) mailbox.read.push(message.id);
        if (writeMailbox(mailbox)) {
          entry.classList.remove('bmail-unread');
          updateUnread(mailbox);
          window.dispatchEvent(new Event('game:bmail-read'));
        }
      });
    }
    if (view === 'inbox' && !isIdentityChallenge && message.sender && !message.jobReceipt && (!task || !desk.records[task.index].sealed)) {
      entry.append(button('bmail-link', '回复', () => replyTo(message)));
    }
    return entry;
  }

  document.addEventListener('game:cycle-change', () => {
    if (view === 'inbox' || view === 'sent') showView(view);
  });

  function showView(nextView) {
    if (!loggedIn) return;
    const opened = view === nextView
      ? new Set([...list.querySelectorAll('details[open]')].map((entry) => entry.dataset.messageId))
      : new Set();
    view = nextView;
    byId('bmail-compose').hidden = view !== 'compose';
    byId('bmail-folder').hidden = view === 'compose';
    for (const control of views) {
      if (control.dataset.bmailView === view) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    status.textContent = '';
    list.replaceChildren();
    updateUnread();
    if (view === 'compose') {
      showCompose();
      return;
    }

    const mailbox = readMailbox();
    const empty = byId('bmail-empty');
    const labels = { inbox: ['收件箱', '暂无来信。'], draft: ['草稿箱', '暂无草稿。'], sent: ['已发送', '暂无发件记录。'] };
    byId('bmail-folder-title').textContent = labels[view][0];
    empty.textContent = labels[view][1];
    if (view === 'draft') {
      empty.hidden = Object.values(mailbox.draft).some(Boolean);
      if (empty.hidden) {
        const row = make('div', 'bmail-record');
        row.append(make('strong', '', mailbox.draft.subject || '无主题'),
          button('bmail-link', '继续编辑', () => showView('compose')),
          button('bmail-link', '删除草稿…', () => {
            if (!window.confirm('永久删除这封草稿？')) return;
            const latest = readMailbox();
            latest.draft = draftFields();
            if (writeMailbox(latest)) showView('draft');
          }));
        list.append(row);
      }
      return;
    }

    const messages = view === 'inbox'
      ? inboxMessages(mailbox).filter(({ stamp }) => stamp <= Date.now())
      : [...mailbox.sent, ...jobSent().map((sent) => ({ ...sent, sender: sent.from, recipient: sent.to, review: sent.attachment }))]
        .sort((a, b) => b.stamp - a.stamp);
    empty.hidden = messages.length > 0;
    list.append(...messages.map((message) => {
      const card = messageCard(message);
      card.open = opened.has(message.id);
      return card;
    }));
  }

  function setAccess(allowed) {
    loggedIn = allowed;
    writeSession(SESSION_KEY, allowed);
    byId('bmail-login').hidden = allowed;
    byId('bmail-layout').hidden = !allowed;
    login.reset();
    byId('bmail-login-error').textContent = '';
    if (allowed) showView('inbox');
    else {
      fillCompose(draftFields());
      list.replaceChildren();
      updateUnread();
    }
  }

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    if (panel.hidden || desktopShell.hidden || !AppStore.isInstalled('bmail')) return;
    const account = byId('bmail-login-account');
    const password = byId('bmail-login-password');
    const accountMatches = account.value.normalize('NFKC').trim().toLowerCase() === MAIL_CONTENT.bmail.address;
    if (accountMatches && password.value.normalize('NFKC').trim() === MAIL_CONTENT.bmail.password) {
      NotificationSound.prepare();
      setAccess(true);
      views.find((control) => control.dataset.bmailView === 'inbox')?.focus({ preventScroll: true });
      return;
    }
    byId('bmail-login-error').textContent = MAIL_CONTENT.bmail.error;
    (accountMatches ? password : account).focus();
  });
  login.addEventListener('input', () => { byId('bmail-login-error').textContent = ''; });
  byId('bmail-logout').addEventListener('click', () => {
    setAccess(false);
    byId('bmail-login-account').focus();
  });

  for (const control of views) control.addEventListener('click', () => showView(control.dataset.bmailView));

  form.addEventListener('input', () => {
    if (!loggedIn) return;
    const mailbox = readMailbox();
    mailbox.draft = readCompose();
    status.textContent = writeMailbox(mailbox) ? '草稿已保存' : '草稿未能保存';
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!loggedIn || panel.hidden || desktopShell.hidden || !AppStore.isInstalled('bmail')) return;
    const draft = readCompose();
    const { sender, recipient, subject, body, attachment } = draft;
    const address = recipient.normalize('NFKC').trim();
    const target = address.toLowerCase();
    if (target === MIZU_ANSWER_FILE.address) {
      status.textContent = '谜zu答题请通过「邮件」发送，Bmail 无法投递。';
      return;
    }
    if (![recipient, subject, body].every((value) => value.trim())) {
      status.textContent = '请填写收件人、主题和正文。';
      return;
    }
    if (target !== job.sender && !/^[^\s@<>]+@bmail\.cn$/.test(target)) {
      status.textContent = '该邮箱不支持接收 Bmail 加密邮件。';
      byId('bmail-recipient').focus();
      return;
    }
    const file = attachment && describeDownloadedFile(attachment);
    if (attachment && !file) {
      status.textContent = '附件不可用，请重新选择。';
      return;
    }
    const message = {
      id: globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random(),
      sender, recipient: address, subject: subject.trim(), body: body.trim(),
      stamp: Date.now(), ...(file ? { attachment, attachmentName: file.name } : {}),
    };
    const mailbox = readMailbox();
    const task = [...jobs.values()].find(({ id, sender, replySubject }) =>
      target === sender && message.subject === replySubject
      && inboxMessages(mailbox).some((mail) => mail.id === id && mail.stamp <= message.stamp));
    NotificationSound.prepare();
    if (task) {
      sendJobReview(mailbox, message, task);
      return;
    }
    if (target === job.sender && !mailbox.inbox.some(({ id }) => id === job.id)) {
      mailbox.inbox.unshift({ id: job.id, sender: job.sender, recipient: MAIL_CONTENT.bmail.address,
        subject: job.subject, body: job.body, stamp: message.stamp + 1000 });
    }
    if (target === job.sender && subject === identity.requiredSubject
      && !mailbox.inbox.some(({ id }) => id === identity.reply.id)) {
      mailbox.inbox.unshift({ ...identity.reply, sender: job.sender,
        recipient: MAIL_CONTENT.bmail.address, stamp: message.stamp + 1800 });
    }
    mailbox.sent.unshift(message);
    mailbox.draft = draftFields();
    if (!writeMailbox(mailbox)) {
      status.textContent = '未能保存发件记录，请重试。';
      return;
    }
    showView('compose');
    status.textContent = '已发送给 ' + message.recipient;
    window.dispatchEvent(new CustomEvent('bmail:send', { detail: { ...message } }));
    scheduleDelivery();
  });

  function attachReview() {
    openWindow('bmail');
    if (!loggedIn) {
      announce('请先登录 Bmail。');
      return;
    }
    const mailbox = readMailbox();
    const jobIndex = desk.active;
    const task = [...jobs.values()].find(({ index }) => index === jobIndex);
    if (!task || desk.records[jobIndex].sealed
      || !inboxMessages(mailbox).some(({ id, stamp }) => id === task.id && stamp <= Date.now())) return;
    if (Object.values(mailbox.draft).some(Boolean) && mailbox.draft.subject !== task.replySubject
      && !window.confirm('用这封回复替换当前草稿？')) return;
    const attempt = jobSent(jobIndex).length + 1;
    const attachment = { name: reviewName(jobIndex, attempt), attempt, marks: [...desk.records[jobIndex].marks] };
    desk.localReports[jobIndex] = attachment;
    if (!saveDesk()) {
      announce('未能保存校对记录，请重试。');
      return;
    }
    mailbox.draft = { sender: MAIL_CONTENT.bmail.address, recipient: task.sender, subject: task.replySubject,
      body: task.replyBody, attachment: 'report-' + attempt + ':' + jobIndex };
    if (writeMailbox(mailbox)) {
      renderFiles();
      showView('compose');
    }
  }

  function sendJobReview(mailbox, message, task) {
    const jobIndex = task.index;
    const record = desk.records[jobIndex];
    if (record.sealed) {
      status.textContent = '这份稿件已复核通过。';
      return;
    }
    const attachment = desk.localReports[jobIndex];
    if (!attachment || message.attachment !== 'report-' + attachment.attempt + ':' + jobIndex) {
      status.textContent = '请附上这份草稿的校对记录。';
      return;
    }
    if (attachment.marks.length !== record.marks.length || !record.marks.every((id) => attachment.marks.includes(id))) {
      status.textContent = '标记有变动，请从原稿更新校对记录。';
      return;
    }
    const result = assess(jobIndex, attachment.marks);
    desk.outbox.unshift({
      id: message.id, sourceId: task.id, index: jobIndex, channel: 'bmail', from: message.sender,
      to: message.recipient, subject: message.subject, body: task.replyBody, stamp: message.stamp,
      receiptAt: message.stamp + 1000, attachment: { ...attachment, marks: [...attachment.marks] }, result,
    });
    record.sealed = result.passed;
    if (!saveDesk()) {
      desk.outbox.shift();
      record.sealed = false;
      status.textContent = '未能保存发件记录，请重试。';
      return;
    }
    mailbox.draft = draftFields();
    writeMailbox(mailbox);
    render();
    showView('inbox');
    scheduleDelivery();
  }

  function showAccepted() {
    openWindow('bmail');
    if (!loggedIn) return;
    showView('inbox');
    const latest = jobSent(desk.active).find((message) => message.result.passed);
    if (latest?.receiptAt <= Date.now()) {
      const id = 'bmail-receipt-' + latest.id;
      list.querySelector('[data-message-id="' + CSS.escape(id) + '"]')?.setAttribute('open', '');
    }
  }

  function receive({ id, sender, subject, body, stamp = Date.now() } = {}) {
    if (![id, sender, subject, body].every((value) => typeof value === 'string' && value.trim())
      || !Number.isFinite(stamp) || Math.abs(stamp) > 8.64e15) return false;
    const mailbox = readMailbox();
    if (mailbox.inbox.some((message) => message.id === id)) return true;
    mailbox.inbox.unshift({ id, sender, recipient: MAIL_CONTENT.bmail.address, subject, body, stamp });
    if (!writeMailbox(mailbox)) return false;
    if (loggedIn && !panel.hidden && view === 'inbox') showView('inbox');
    scheduleDelivery();
    return true;
  }

  window.addEventListener('appstore:install', ({ detail }) => {
    if (detail.id === 'bmail') updateUnread();
  });
  window.addEventListener('game:mk-searched', () => {
    if (loggedIn && view !== 'compose') showView(view);
  });
  window.addEventListener('game:ermian-ledger-found', scheduleDelivery);
  window.addEventListener('game:yang-chat-completed', scheduleDelivery);

  setAccess(loggedIn);
  window.Bmail = {
    receive, attachReview, showAccepted,
    hasJob: () => readMailbox().inbox.some(({ id, stamp }) => id === job.id && stamp <= Date.now()),
    getProgress() {
      const mailbox = readMailbox();
      return {
        arrived: new Set(inboxMessages(mailbox).filter(({ stamp }) => stamp <= Date.now()).map(({ id }) => id)),
        read: new Set(mailbox.read),
      };
    },
  };
  scheduleDelivery();
})();
