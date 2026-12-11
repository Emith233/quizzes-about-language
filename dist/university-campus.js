function recordJiheDiscovery(id) {
  const discoveries = new Set(desk.mindflowDiscoveries ?? []);
  if (discoveries.has(id)) return false;
  discoveries.add(id);
  desk.mindflowDiscoveries = [...discoveries];
  return true;
}

function matchesJiheGuest(name, number) {
  if (number !== JIHE_VOLUNTEER.visitorNumber) return false;
  const replies = new Set(inboxMessages().personal
    .filter((mail) => mail.id.startsWith('volunteer-reply-') && mail.preview.includes(number))
    .map((mail) => mail.id));
  return desk.outbox.some((mail) => replies.has('volunteer-reply-' + mail.id)
    && mail.subject === JIHE_VOLUNTEER.subject
    && mail.attachment?.type === JIHE_VOLUNTEER.key
    && mail.attachment.values?.name?.normalize('NFKC').trim() === name);
}

function jiheRecord(title, entries, { date, hours, status, summary } = {}) {
  const card = make('article', 'university-campus-record');
  const body = make('div', 'university-campus-record-body');
  const header = make('header', '');
  header.append(make('h2', '', title));
  if (status) header.append(make('span', 'university-campus-status', status));
  const fields = make('dl', '');
  for (const [label, value] of entries) {
    const row = make('div', '');
    row.append(make('dt', '', label), make('dd', '', value));
    fields.append(row);
  }
  body.append(header, fields);
  if (summary) body.append(make('p', 'university-campus-abstract', summary));
  if (date) {
    const [year, month, day] = date.split('-');
    const datePanel = make('div', 'university-campus-date');
    const time = make('time', '');
    time.dateTime = date;
    time.append(make('span', '', year + ' 年'), make('strong', '', month + ' / ' + day));
    datePanel.append(time, make('span', '', hours));
    card.append(datePanel);
  }
  card.append(body);
  return card;
}

function renderJiheCampusRecords(section, page, visit) {
  const nav = make('nav', 'university-campus-sections');
  nav.setAttribute('aria-label', '校内信息栏目');
  const labels = ['讲座纪要', '社团公示', '物流服务点'];
  JIHE_CAMPUS_PAGES.slice(1).forEach((entry, index) => {
    if (page === entry) {
      const current = make('span', '', labels[index]);
      current.setAttribute('aria-current', 'page');
      nav.append(current);
    } else {
      nav.append(button('', labels[index], () => visit(entry)));
    }
  });

  const list = make('div', 'university-campus-records campus-' + page.campus);
  let records;
  if (page.campus === 'lectures') {
    records = JIHE_CAMPUS_LECTURES.map(([title, date, hours, location, speaker, role, summary]) =>
      jiheRecord('《' + title + '》', [['主讲人', speaker + '（' + role + '）'], ['地点', location]], { date, hours, summary }));
  } else if (page.campus === 'clubs') {
    records = JIHE_CAMPUS_CLUBS.map(([title, since, person, department]) =>
      jiheRecord(title, [['成立时间', since], ['现任负责人', person + '（' + department + '）']], { status: '存续' }));
  } else {
    records = JIHE_CAMPUS_LOGISTICS.map(([title, location, carriers, time]) =>
      jiheRecord(title, [['服务时间', time], ['所在位置', location], ['覆盖物流', carriers]]));
  }
  list.append(...records);
  section.append(nav, list);
}

function createJiheCampusAccess(page, visit, mountDialog) {
  const access = make('div', 'university-access');
  const section = make('section', 'university-wrap university-campus');
  const heading = make(page.campus ? 'h1' : 'h2', '', page.campus ? page.title : '校内信息');
  heading.tabIndex = -1;
  const content = make('div', 'university-campus-content');
  const directory = JIHE_CAMPUS_PAGES[0];
  if (page.campus) {
    const trail = make('div', 'university-breadcrumb');
    trail.append(button('', '首页', () => visit(JIHE_UNIVERSITY_PAGES[0])), make('span', '', '/'));
    if (page !== directory) trail.append(button('', '校内信息', () => visit(directory)), make('span', '', '/'));
    trail.append(make('span', '', page.title));
    section.append(trail);
  }
  section.append(heading, content);

  const layer = make('div', 'university-login-layer');
  layer.hidden = true;
  const dialog = make('dialog', 'university-login-dialog');
  dialog.setAttribute('aria-labelledby', 'university-login-heading');
  const title = make('h2', '', '济河大学登录');
  title.id = 'university-login-heading';
  const form = make('form', 'university-login-form');
  const fields = make('div', 'university-login-fields');
  const feedback = make('p', 'university-campus-feedback');
  feedback.setAttribute('role', 'status');
  const actions = make('div', 'university-login-actions');
  const submit = make('button', 'university-campus-action', '登录');
  submit.type = 'submit';
  const changeMode = button('university-login-secondary', '访客登录', () => setMode(!guest));
  const cancel = button('university-login-secondary', '取消', () => dialog.close());
  actions.append(submit, changeMode, cancel);
  form.append(fields, feedback, actions);
  dialog.append(title, form);
  layer.append(dialog);
  const setBrowserBlocked = mountDialog(layer);
  let opener;
  layer.addEventListener('click', (event) => {
    if (event.target === layer) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    layer.hidden = true;
    setBrowserBlocked(false);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    else access.querySelector('button')?.focus({ preventScroll: true });
  });

  let guest;
  let credentials;
  let pass;
  function field(text, type) {
    const label = make('label', '');
    const input = make('input', '');
    input.type = type;
    input.placeholder = '输入' + text;
    input.required = true;
    input.maxLength = 80;
    input.autocomplete = 'off';
    label.append(make('span', '', text), input);
    fields.append(label);
    return input;
  }
  function setMode(next) {
    guest = next;
    title.textContent = guest ? '访客登录' : '济河大学登录';
    changeMode.textContent = guest ? '学生登录' : '访客登录';
    fields.replaceChildren();
    feedback.textContent = '';
    credentials = field(guest ? '姓名' : '学生证号', 'text');
    pass = field(guest ? '访客编号' : '密码', guest ? 'text' : 'password');
    if (guest) pass.inputMode = 'numeric';
    if (dialog.open) credentials.focus();
  }
  function openLogin(event) {
    opener = event.currentTarget;
    setMode(false);
    layer.hidden = false;
    setBrowserBlocked(true);
    dialog.show();
    credentials.focus({ preventScroll: true });
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!guest) {
      feedback.textContent = '当前存档未配置学生账号，可通过访客通道登录。';
      return;
    }
    const name = credentials.value.normalize('NFKC').trim();
    const number = pass.value.normalize('NFKC').trim();
    if (!matchesJiheGuest(name, number)) {
      feedback.textContent = '姓名或访客编号错误';
      return;
    }
    desk.jiheGuestAuthenticated = true;
    recordJiheDiscovery('jihe-guest-login');
    saveDesk();
    dialog.close();
    refresh();
  });

  function refresh() {
    const login = button('university-access-button', '登录', openLogin);
    if (!desk.jiheGuestAuthenticated) {
      access.replaceChildren(login);
      const lock = make('div', 'university-campus-lock');
      const sign = make('span', 'university-campus-lock-icon');
      sign.setAttribute('aria-hidden', 'true');
      lock.append(sign, make('p', '', '该区域仅限登录后查看'),
        button('university-campus-action', '登录', openLogin));
      content.replaceChildren(lock);
      return;
    }
    const logout = button('university-access-button', '退出登录', () => {
      delete desk.jiheGuestAuthenticated;
      saveDesk();
      refresh();
      access.querySelector('button').focus({ preventScroll: true });
    });
    access.replaceChildren(make('span', '', '访客已登录'), logout);
    content.replaceChildren();
    if (!page.campus || page === directory) {
      const links = make('ul', 'university-campus-directory');
      for (const entry of JIHE_CAMPUS_PAGES.slice(1)) {
        const row = make('li', '');
        row.append(button('university-campus-link', entry.title, () => visit(entry)));
        links.append(row);
      }
      content.append(links);
    } else {
      renderJiheCampusRecords(content, page, visit);
    }
  }

  refresh();
  return { access, section };
}
