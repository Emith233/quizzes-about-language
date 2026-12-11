const achievementStorageKey = 'yubao:achievements';

const Achievements = (() => {
  const catalog = [
    ['review-01', 'work', '开馆大吉', '提交济河大学图书馆通告的校对记录，并收到通过回执。'],
    ['review-02', 'work', '上班就是看展', '提交沧澜市美术馆参观通告的校对记录，并收到通过回执。'],
    ['review-03', 'work', '都是钱啊', '核对差旅费报销单，提交附件并收到通过回执。'],
    ['review-04', 'work', '成句', '完成内部文稿核对与归档须知的校对，提交附件并收到通过回执。'],
    ['review-05', 'work', '兼职HR', '复核新招主管的背调材料，提交附件并收到通过回执。'],
    ['review-06', 'work', '看不见就是没有', '提交脱敏后的标书附件，并收到通过回执。'],
    ['review-07', 'work', '再相见', '写好并寄出跨年贺卡，收到通过回执。'],
    ['bmail-installed', 'outside', '借一步说话', '在游戏内的 App Store 下载并安装 Bmail。'],
    ['review-MK01', 'outside', '情况就是这么个情况', '通过 Bmail 提交优品仓情况说明的校对记录，并收到通过回执。'],
    ['review-MK02', 'outside', '好地方', '通过 Bmail 提交第二面节点迁移公告的校对记录，并收到通过回执。'],
    ['review-MK03', 'outside', '清除！清除！', '通过 Bmail 提交云汀酒店通稿的校对记录，并收到通过回执。'],
    ['volunteer', 'outside', '重返校园', '提交济河大学校史馆志愿报名表，通过初审并收到访客编号。'],
    ['mizu', 'outside', '安乐椅神探', '提交济河大学三大未解之谜的答案，并收到全部答对的回信。'],
    ['mk-identity', 'outside', '你的名字是…', '把代号 MK 的真名写进 Bmail 邮件主题，收到对方确认身份的回信。'],
    ['hotel-police', 'outside', '好市民', '把云汀酒店事件的线索和佐证材料发给警方，并收到确认回信。'],
    ['E-01', 'ending', '我们的工作是语言', 'E-01', 'E-01'],
    ['E-02', 'ending', '工作结束', 'E-02', 'E-02'],
    ['E-03', 'ending', '我们的语言', 'E-03', 'E-03'],
    ['milk-frog', 'hidden', '时尚单品', '在第二面的集市里点开奶蛙立牌。'],
    ['greedy-worm', 'hidden', '快来玩吧！', '搜索「贪吃虫怪谈」，点开存档点 BBS 的游戏帖子。'],
    ['carrot', 'hidden', 'CARRRROT', '在浏览器中搜索「胡萝卜」。', '祂无处不在'],
  ].map(([id, category, title, description, lockedDescription]) => ({ id, category, title, description, lockedDescription }));
  const badgeDesigns = {
    'review-01': ['gold', 'M2.5 10 12 4l9.5 6M4 10h16M6 10v8m4-8v8m4-8v8m4-8v8M4 18h16M3 21h18'],
    'review-02': ['violet', 'M4 4h16v16H4zM7 16l3.5-4 2.5 3 2-2 2 3M15 8h.01'],
    'review-03': ['gold', 'M20 7c0 2.2-3.6 4-8 4s-8-1.8-8-4 3.6-4 8-4 8 1.8 8 4ZM4 7v5c0 2.2 3.6 4 8 4s8-1.8 8-4V7M4 12v5c0 2.2 3.6 4 8 4s8-1.8 8-4v-5'],
    'review-04': ['blue', 'M17 13V4H5v15h8M8 8h6M8 11h6M8 14h3m2 5 4-4 2 2-4 4h-2z'],
    'review-05': ['teal', 'M4 5h16v14H4zM13 10h4m-4 4h4M7 15c0-2.4 4-2.4 4 0m-2-3a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z'],
    'review-06': ['blue', 'M6 21V3h8l4 4v14H6Zm8-18v5h4M9 11h6M9 14h6M9 17h3'],
    'review-07': ['rose', 'M3 8h18v12H3zm0 1 9 6 9-6M12 2v3m-4-1 1 1m7-1-1 1'],
    'bmail-installed': ['violet', 'M3 9V5h18v12h-4M3 6l9 6 9-6M5 16h9v5H5zm2 0v-1a2.5 2.5 0 0 1 5 0v1'],
    'review-MK01': ['gold', 'M4 7l8-4 8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10m-4-3.5 2 1'],
    'review-MK02': ['violet', 'M12 3v3m0 6v9M8 21h8M4 6h13l4 3-4 3H4zM7 9h6'],
    'review-MK03': ['rose', 'M5 21V3h14v18M3 21h18m-11 0v-4h4v4M9 7v5m6-5v5M9 9.5h6'],
    volunteer: ['teal', 'M3 10l9-5 9 5-9 5-9-5Zm3.5 2v5c3.6 2.6 7.4 2.6 11 0v-5M21 10v6'],
    mizu: ['blue', 'M9 20H4V3h12v5M7 7h6M7 11h3m9.5 6.5 2.5 2.5M21 14a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z'],
    'mk-identity': ['violet', 'M4 8h16v13H4zM10 8V4h4v4M9.5 12.5a2.5 2.5 0 0 1 5 .2c0 1.5-2.5 1.7-2.5 3.3m0 2.5h.01'],
    'hotel-police': ['teal', 'M12 3 4.5 6v5c0 4.5 3.1 8 7.5 10 4.4-2 7.5-5.5 7.5-10V6L12 3Zm-3 9 2 2 4-4'],
    'E-01': ['gold', 'M3 5h18v12H10l-5 4v-4H3zM7 9h10M7 13h7'],
    'E-02': ['blue', 'M9 4h9v16H9m6-8H3m3-3-3 3 3 3'],
    'E-03': ['violet', 'M13 5h7v9h-4l-3 3v-3h-2M3 8h8v9H8l-3 3v-3H3zM5.5 12h3M15 9h2.5'],
    'greedy-worm': ['teal', 'M5 20h10a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h10m0 0-2.5-2.5M18 8l-2.5 2.5M20 4h.01'],
    carrot: ['orange', 'M4.5 20c-1.2.5-1.7 0-1.2-1.2l5.5-11a3 3 0 0 1 4.8-.8l3.4 3.4a3 3 0 0 1-.8 4.8L4.5 20zM15 8l1-5m1 7 5-1m-6-1 4-4M8 12l2 2m2-4 2 2'],
    'milk-frog': ['teal', 'M4 12V9a3 3 0 0 1 6-.3h4a3 3 0 0 1 6 .3v3c1.5.7 2 2 1.5 3.5C21 18 17 20 12 20S3 18 2.5 15.5c-.5-1.5 0-2.8 1.5-3.5Zm3-1h.01M17 11h.01M8 15c2 2 6 2 8 0'],
  };
  const hiddenBadge = ['gold', 'M8.5 8a3.5 3.5 0 1 1 5.4 2.9c-1.3.9-1.9 1.5-1.9 3.1m0 4h.01'];
  const defaultBadge = ['gold', 'm12 3 2.7 5.6 6.2.9-4.4 4.4 1 6.1-5.5-2.9-5.5 2.9 1-6.1-4.4-4.4 6.2-.9L12 3Z'];
  const byAchievementId = new Map(catalog.map((item) => [item.id, item]));
  const panel = document.getElementById('achievements-window');
  const categories = [...panel.querySelectorAll('[data-achievement-category]')];
  const statuses = [...panel.querySelectorAll('[data-achievement-status]')];
  const heading = document.getElementById('achievement-section-title');
  const progress = document.getElementById('achievement-progress');
  const filters = document.getElementById('achievement-filters');
  const search = document.getElementById('achievement-search');
  const results = document.getElementById('achievement-results');
  const notices = document.getElementById('achievement-notices');
  const endingDialog = document.getElementById('ending-screen');
  const unlocked = new Set(readUnlocked());
  const pendingNotices = [];
  let category = 'all';
  let status = 'all';

  function readUnlocked() {
    try {
      const saved = JSON.parse(localStorage.getItem(achievementStorageKey));
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  function element(tag, className, label) {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = label;
    return node;
  }

  function makeBadge(item, concealed = false) {
    const [tone, outline] = concealed ? hiddenBadge : badgeDesigns[item.id] ?? defaultBadge;
    const badge = element('span', 'achievement-badge', '');
    badge.setAttribute('aria-hidden', 'true');
    badge.dataset.tone = tone;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.65');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', outline);
    svg.append(path);
    badge.append(svg);
    return badge;
  }

  function render() {
    progress.max = catalog.length || 1;
    progress.value = catalog.filter(({ id }) => unlocked.has(id)).length;
    filters.hidden = catalog.length === 0;

    const query = search.value.trim().toLocaleLowerCase();
    const cards = [];
    for (const item of catalog) {
      if (category !== 'all' && item.category !== category) continue;
      const earned = unlocked.has(item.id);
      if (status !== 'all' && earned !== (status === 'unlocked')) continue;

      const concealed = !earned && item.lockedDescription !== undefined;
      const title = concealed ? '？？？' : item.title;
      const description = displayMkClue((earned ? item.description : item.lockedDescription) ?? '');
      if (query && ![title, description].some((text) => text.toLocaleLowerCase().includes(query))) continue;

      const card = element('article', earned ? 'achievement-card is-unlocked' : 'achievement-card is-locked', '');
      card.dataset.category = item.category;

      const badge = makeBadge(item, concealed);

      const body = element('div', 'achievement-body', '');
      const head = element('div', 'achievement-card-head', '');
      head.append(element('h3', '', title), element('span', 'achievement-card-status', earned ? '已解锁' : '未解锁'));
      body.append(head);
      if (description) body.append(element('p', '', description));
      card.append(badge, body);
      cards.push(card);
    }
    if (cards.length === 0) {
      const message = query || status !== 'all' ? '没有符合条件的成就' : '暂无成就';
      cards.push(element('p', 'achievement-empty', message));
    }
    results.replaceChildren(...cards);
  }

  function showNotice(item, sound) {
    if (!desktopNotificationsAvailable() || endingDialog.open) {
      pendingNotices.push({ item, sound });
      return;
    }
    const notice = element('div', 'achievement-notice', '');
    const icon = makeBadge(item);
    icon.classList.add('achievement-notice-icon');
    const copy = element('div', 'achievement-notice-copy', '');
    copy.append(element('span', 'achievement-notice-label', '成就已解锁'), element('strong', '', item.title));
    notice.append(icon, copy);
    notices.append(notice);
    if (sound) NotificationSound.play('achievement');

    setTimeout(() => {
      notice.classList.add('is-leaving');
      const exit = notice.getAnimations().find((animation) => animation.animationName === 'desktop-notice-out');
      if (exit) exit.finished.then(() => notice.remove(), () => notice.remove());
      else notice.remove();
    }, 4600);
  }

  function flushPendingNotices() {
    if (desktopNotificationsAvailable() && !endingDialog.open) {
      for (const { item, sound } of pendingNotices.splice(0)) showNotice(item, sound);
    }
  }

  endingDialog.addEventListener('close', flushPendingNotices);
  window.addEventListener('game:desktop-access', () => {
    if (desktopNotificationsAvailable()) flushPendingNotices();
    else notices.replaceChildren();
  });

  function unlock(id, { notify = true, sound = true } = {}) {
    const item = byAchievementId.get(id);
    if (!item || unlocked.has(id)) return false;
    for (const savedId of readUnlocked()) unlocked.add(savedId);
    if (unlocked.has(id)) {
      render();
      return false;
    }
    unlocked.add(id);
    try {
      localStorage.setItem(achievementStorageKey, JSON.stringify([...unlocked]));
    } catch {
      // Keep the unlock available for the current session if storage is denied.
    }
    render();
    window.dispatchEvent(new CustomEvent('game:achievement-unlocked', { detail: id }));
    if (notify) showNotice(item, sound);
    return true;
  }

  function checkMailAchievements(notify = true) {
    const now = Date.now();
    const arrived = new Set(desk.storyInbox.filter(({ stamp }) => stamp <= now).map(({ id }) => id));
    const award = (id) => unlock(id, { notify });
    for (const mail of desk.outbox) {
      if (mail.result?.passed && (mail.receiptAt ?? mail.stamp) <= now) {
        const file = CASES[mail.index];
        if (file && mail.attachment?.legacyCase === undefined && !mail.attachment?.legacyReading) {
          award('review-' + file.id);
        }
      }
      if (mail.attachment?.type === JIHE_VOLUNTEER.key && mail.subject === JIHE_VOLUNTEER.subject
          && arrived.has('volunteer-reply-' + mail.id) && completeVolunteerForm(mail.attachment.values)) {
        award('volunteer');
      }
      if (mail.attachment?.type === MIZU_ANSWER_FILE.key && mail.subject === MIZU_ANSWER_FILE.subject
          && arrived.has('mizu-reply-' + mail.id) && correctMizuAnswers(mail.attachment.values)) {
        award('mizu');
      }
    }
    if (arrived.has(MAIL_CONTENT.police.hotel.id)) award('hotel-police');
    if (Bmail.getProgress().arrived.has(MAIL_CONTENT.mkIdentity.reply.id)) award('mk-identity');
  }

  // Wait for both mail clients to initialize before inspecting receipts from an existing game.
  document.addEventListener('DOMContentLoaded', () => {
    checkMailAchievements(false);
    const endings = new Set([...(desk.mindflowEndings ?? []), desk.ending]);
    for (const id of Object.keys(endingTitles)) {
      if (endings.has(id)) unlock(id, { notify: false });
    }
    if (AppStore.isInstalled('bmail')) unlock('bmail-installed', { notify: false });
    render();
    window.addEventListener('game:mk-searched', render);
    window.addEventListener('game:mail-access', () => checkMailAchievements());
    window.addEventListener('game:bmail-delivery', () => checkMailAchievements());
  }, { once: true });
  window.addEventListener('appstore:install', ({ detail }) => {
    if (detail.id === 'bmail') unlock('bmail-installed');
  });

  for (const button of categories) {
    button.addEventListener('click', () => {
      category = button.dataset.achievementCategory;
      heading.textContent = button.textContent;
      for (const option of categories) {
        if (option === button) option.setAttribute('aria-current', 'true');
        else option.removeAttribute('aria-current');
      }
      render();
    });
  }
  for (const button of statuses) {
    button.addEventListener('click', () => {
      status = button.dataset.achievementStatus;
      for (const option of statuses) option.setAttribute('aria-pressed', String(option === button));
      render();
    });
  }
  search.addEventListener('input', render);
  render();

  return {
    unlock,
    hasUnlocked: (id) => id === undefined
      ? unlocked.size > 0 || readUnlocked().length > 0
      : unlocked.has(id) || readUnlocked().includes(id),
  };
})();
