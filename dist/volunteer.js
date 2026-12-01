const JIHE_VOLUNTEER = {
  key: 'jihe-volunteer-form',
  file: '校史馆志愿讲解员报名表',
  address: 'xsg@jhu.edu.cn',
  subject: '济河大学校史馆志愿报名',
  fields: [
    { key: 'name', section: '基本信息', label: '姓名', maxLength: 40 },
    { key: 'college', label: '学院', maxLength: 60 },
    { key: 'major', label: '专业', maxLength: 60 },
    { key: 'year', label: '年级', options: ['大一', '大二', '大三', '大四及以上', '研一', '研二及以上'] },
    { key: 'contact', label: '联系方式', maxLength: 80, hint: '手机号或邮箱' },
    { key: 'language', section: '讲解与服务', label: '讲解语言', options: ['中文', '英文', '中文及英文'] },
    { key: 'experience', label: '讲解经历', options: ['暂无', '校园活动讲解', '场馆或展览讲解', '其他讲解经历'] },
    { key: 'availability', label: '可值班时段', options: ['工作日课余', '周末', '均可'] },
    { key: 'commitment', label: '每学期可服务不少于 20 小时', options: ['可以', '需另行确认'] },
    { key: 'motivation', section: '申请陈述', label: '报名理由', maxLength: 400, multiline: true },
  ],
};

function validVolunteerForm(values) {
  return values !== null && typeof values === 'object' && !Array.isArray(values)
    && Object.entries(values).every(([key, value]) => {
      const field = JIHE_VOLUNTEER.fields.find((item) => item.key === key);
      return field && typeof value === 'string'
        && (!value || (field.options ? field.options.includes(value) : value.length <= field.maxLength));
    });
}

function completeVolunteerForm(values) {
  return validVolunteerForm(values) && JIHE_VOLUNTEER.fields.every(({ key }) => values[key]?.trim());
}

function downloadVolunteerForm() {
  if (desk.volunteerForm === undefined) {
    desk.volunteerForm = {};
    saveDesk();
    renderFiles();
  }
  showDownloadFolder('all');
  openWindow('files');
  byId('file-list').querySelector('[data-file-key="' + JIHE_VOLUNTEER.key + '"]')?.focus();
}

function openVolunteerForm(values = desk.volunteerForm, readOnly = false) {
  const form = byId('volunteer-form');
  const sheet = make('div', 'volunteer-sheet');
  const title = make('h2', '', '济河大学' + JIHE_VOLUNTEER.file);
  const table = make('table', 'volunteer-fields');
  table.append(make('caption', 'visually-hidden', '报名信息'));
  let row;
  let group;
  for (const field of JIHE_VOLUNTEER.fields) {
    if (field.section) {
      group = make('tbody', '');
      const headingRow = make('tr', '');
      const heading = make('th', '', field.section);
      heading.colSpan = 4;
      heading.scope = 'rowgroup';
      headingRow.append(heading);
      group.append(headingRow);
      table.append(group);
      row = undefined;
    }
    if (!row) {
      row = make('tr', 'volunteer-field-row');
      group.append(row);
    }
    const label = make('label', '', field.label);
    const control = make(field.options ? 'select' : field.multiline ? 'textarea' : 'input', '');
    control.name = field.key;
    control.id = 'volunteer-' + field.key;
    label.htmlFor = control.id;
    if (field.options) {
      control.append(new Option('请选择', ''), ...field.options.map((option) => new Option(option, option)));
      control.disabled = readOnly;
    } else {
      control.maxLength = field.maxLength;
      control.autocomplete = 'off';
      control.readOnly = readOnly;
      control.placeholder = field.hint ?? '';
    }
    control.value = values[field.key] ?? '';
    const name = make('th', 'volunteer-field-label');
    name.append(label);
    const value = make('td', 'volunteer-field-value');
    value.append(control);
    row.append(name, value);
    if (field.key === 'contact' || field.multiline) value.colSpan = 3;
    if (row.cells.length === 4 || value.colSpan === 3) row = undefined;
  }
  sheet.append(title, make('p', 'volunteer-instructions', readOnly ? '报名表附件预览' : '请填写全部栏目。保存后，从邮件的附件列表选取本表。'), table);
  form.replaceChildren(sheet);
  if (!readOnly) {
    const actions = make('div', 'volunteer-actions');
    const save = make('button', 'send', '保存报名表');
    save.type = 'submit';
    const status = make('p', '');
    status.setAttribute('role', 'status');
    actions.append(save, status);
    sheet.append(actions);
    form.onsubmit = (event) => {
      event.preventDefault();
      desk.volunteerForm = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      const saved = saveDesk();
      status.textContent = saved
        ? (completeVolunteerForm(desk.volunteerForm) ? '报名表已保存，信息已填齐。' : '报名表已保存，还有栏目待填写。')
        : '报名表未能保存在本机。';
      renderFiles();
    };
  } else {
    form.onsubmit = (event) => event.preventDefault();
  }
  byId('volunteer-label').textContent = JIHE_VOLUNTEER.file + (readOnly ? '（附件预览）' : '');
  openWindow('volunteer');
}
