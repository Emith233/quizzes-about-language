(() => {
  const panel = byId('mindflow-window');
  const frame = byId('mindflow-frame');
  const localFile = location.protocol === 'file:';
  const origin = localFile ? '*' : location.origin;
  const taskIds = ['library', 'museum', 'expense', 'archive', 'background-check', 'bid-redaction', 'new-year-card'];
  const seenKey = 'yubao-office:mindflow-seen';
  let fallback;
  let snapshot;
  let unreadCount;
  let previousPercent;
  try {
    const saved = localStorage.getItem(seenKey);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) fallback = { snapshot: saved, count: 0 };
      else if (typeof parsed?.snapshot === 'string' && Number.isSafeInteger(parsed.count) && parsed.count >= 0) {
        fallback = parsed;
      }
    }
  } catch {}

  function updateBadge(count) {
    for (const badge of document.querySelectorAll('[data-app-unread="mindflow"]')) {
      setNotificationBadge(badge, count, { dot: true, label: '有新进度' });
    }
  }

  function saveBadge(count) {
    if (!snapshot || (fallback?.snapshot === snapshot && fallback.count === count)) return;
    fallback = { snapshot, count };
    try { localStorage.setItem(seenKey, JSON.stringify(fallback)); } catch {}
  }

  const taskCases = [
    ['library', '01'], ['museum', '02'], ['expense', '03'], ['archive', '04'],
    ['background-check', '05'], ['bid-redaction', '06'], ['new-year-card', '07'],
  ];
  const commissionCases = [
    ['mk-mail-01', 'MK01', MAIL_CONTENT.mkJob.id],
    ['mk-mail-02', 'MK02', MAIL_CONTENT.mkMigration.id],
    ['mk-mail-03', 'MK03', MAIL_CONTENT.mkHotel.id],
  ];

  function getUpdates() {
    const inbox = inboxMessages();
    const discoveries = new Set(desk.mindflowDiscoveries ?? []);
    const discovered = (id) => discoveries.has(id);
    const endings = new Set([...(desk.mindflowEndings ?? []), desk.ending].filter(Boolean));
    const finishedWork = endings.has('E-01') || endings.has('E-02');
    const policeAccepted = (id) => inbox.personal.some((mail) => mail.id === id);
    const bmail = Bmail.getProgress();
    const zhou = window.getZhouChatProgress();
    const acceptedVolunteer = desk.outbox.some((mail) => mail.subject === JIHE_VOLUNTEER.subject
      && mail.attachment?.type === JIHE_VOLUNTEER.key
      && completeVolunteerForm(mail.attachment.values)
      && inbox.personal.some(({ id }) => id === 'volunteer-reply-' + mail.id));
    const solvedMizu = desk.outbox.some((mail) => mail.to.toLowerCase() === MIZU_ANSWER_FILE.address
      && mail.subject === MIZU_ANSWER_FILE.subject && mail.attachment?.type === MIZU_ANSWER_FILE.key
      && correctMizuAnswers(mail.attachment.values));
    const updates = {};
    function mark(id, completed, revealed = completed) {
      updates[id] = { completed: Boolean(completed), revealed: Boolean(completed || revealed) };
    }

    mark('desk', true);
    mark('restore', StickyNotes.isRestored(), true);
    mark('mail', mailboxOpen || desk.mailSignedIn || desk.read.length || desk.downloaded.length, true);
    for (const [id, caseId] of taskCases) {
      const index = CASES.findIndex((file) => file.id === caseId);
      mark(id, desk.records[index]?.sealed || (id === 'new-year-card' && finishedWork),
        inbox.work.some((mail) => mail.id === 'work-' + index));
    }
    const readFinalReceipt = desk.finalReceiptReadAt !== undefined || finishedWork;
    mark('e01', endings.has('E-01'), readFinalReceipt);
    mark('e02', endings.has('E-02'), readFinalReceipt && policeAccepted(MAIL_CONTENT.police.yang.id));
    mark('e03', endings.has('E-03'), updates.e02.revealed || desk.timeMachineSecretOpenedAt !== undefined);

    mark('volunteer', desk.volunteerForm !== undefined || acceptedVolunteer, discovered('jihe'));
    mark('volunteer-reply', acceptedVolunteer, updates.volunteer.completed);
    mark('mk-admin', desk.jiheGuestAuthenticated || discovered('jihe-guest-login'),
      acceptedVolunteer);
    mark('mizu-form', desk.mizuAnswers !== undefined || solvedMizu, updates['mk-admin'].completed);
    mark('mizu-solve', solvedMizu, updates['mizu-form'].completed);

    const identity = MAIL_CONTENT.mkIdentity;
    const searchedMk = discovered('mk-search');
    const readChallenge = searchedMk && bmail.read.has(identity.challenge.id);
    mark('mk-search', searchedMk);
    mark('mk-challenge', readChallenge, searchedMk);
    mark('mk-identity', readChallenge && bmail.arrived.has(identity.reply.id), readChallenge);
    mark('mk-contact', searchedMk && bmail.arrived.has(MAIL_CONTENT.mkJob.id), searchedMk);

    for (const [id, caseId, mailId] of commissionCases) {
      const index = CASES.findIndex((file) => file.id === caseId);
      mark(id, desk.records[index]?.sealed, bmail.arrived.has(mailId));
    }
    mark('hotel-news', discovered('yunting-news'), discovered('hotel-search'));
    const hotelIndex = CASES.findIndex((file) => file.id === 'MK03');
    const hotelReported = policeAccepted(MAIL_CONTENT.police.hotel.id);
    mark('hotel-colleague', hotelReported,
      updates['hotel-news'].completed && (desk.rulesDownloaded.includes(hotelIndex) || updates['mk-mail-03'].revealed));
    mark('yang-chat', window.hasCompletedYangChat(), hotelReported);
    mark('fangtong', discovered('fangtong-search') && discovered('fangtong-ledger'), discovered('fangtong-search'));
    mark('ermian-ledger', readErmianState().ledgerFound, updates.fangtong.completed || updates['mk-mail-02'].completed);
    mark('mk-evidence', bmail.arrived.has(MAIL_CONTENT.mkEvidence.id),
      updates['mk-identity'].completed && updates['ermian-ledger'].completed && updates['yang-chat'].completed);
    mark('zhou-games', zhou.completed, zhou.added || updates['mk-evidence'].completed);
    mark('yang-evidence', policeAccepted(MAIL_CONTENT.police.yang.id),
      desk.chatDownloads.includes(MAIL_CONTENT.police.yang.attachment) || zhou.completed);
    return updates;
  }

  const percentOf = (updates) => mindflowPercent((id) => updates[id]?.completed);
  window.getMindflowPercent = () => percentOf(getUpdates());

  function sync() {
    const updates = getUpdates();
    const percent = percentOf(updates);
    if (percent !== previousPercent) {
      previousPercent = percent;
      window.dispatchEvent(new Event('game:mindflow-progress'));
    }
    if (!AppStore.isInstalled('mindflow')) return;
    snapshot = JSON.stringify(Object.entries(updates).map(([id, node]) => [id, node.completed, node.revealed]));
    if (unreadCount === undefined) {
      if (!fallback) saveBadge(0);
      updateBadge(fallback.snapshot === snapshot ? fallback.count : Math.max(1, fallback.count));
    } else updateBadge(unreadCount);
    if (frame.hasAttribute('src')) frame.contentWindow?.postMessage({ type: 'mindflow:sync', updates }, origin);
  }

  window.addEventListener('appstore:open', ({ detail }) => {
    if (detail.id === 'mindflow' && !frame.hasAttribute('src')) frame.src = './mindflow.html?v=8';
  });
  for (const event of ['appstore:install', 'game:desk-change', 'game:mail-access', 'game:stickies-restore', 'game:bmail-delivery', 'game:bmail-read', 'game:ermian-ledger-found', 'game:yang-chat-completed', 'game:zhou-chat-change']) {
    window.addEventListener(event, sync);
  }
  frame.addEventListener('load', () => {
    unreadCount = undefined;
    sync();
  });
  const observer = new MutationObserver(sync);
  observer.observe(panel, { attributes: true, attributeFilter: ['class', 'hidden', 'inert'] });
  observer.observe(byId('desktop-shell'), { attributes: true, attributeFilter: ['hidden'] });
  sync();
  window.addEventListener('message', ({ source, origin: sender, data }) => {
    if (source !== frame.contentWindow || (sender !== location.origin && !(localFile && sender === 'null')) || !AppStore.isInstalled('mindflow')) return;
    if (data?.type === 'mindflow:ready') sync();
    if (data?.type === 'mindflow:unread' && Number.isSafeInteger(data.count)
      && data.count >= 0 && data.count <= MINDFLOW_NODES.length) {
      unreadCount = data.count;
      updateBadge(unreadCount);
      saveBadge(unreadCount);
    }
    if (panel.hidden || byId('desktop-shell').hidden || panel.inert) return;
    if (data?.type === 'mindflow:focus') bringToFront(panel);
    if (data?.type === 'mindflow:escape' && fullScreenWindow === panel) leaveFullScreen();
  });
})();
