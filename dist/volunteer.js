const JIHE_VOLUNTEER = {
  key: 'jihe-volunteer-form',
  file: '校史馆志愿讲解员报名表',
  address: 'xsg@jhu.edu.cn',
  subject: '济河大学校史馆志愿报名',
  fields: [
    { key: 'name', label: '姓名', maxLength: 40 },
    { key: 'year', label: '年级', options: ['大一', '大二', '大三', '大四及以上', '研一', '研二及以上'] },
    { key: 'language', label: '讲解语言', options: ['中文', '英文', '中文及英文'] },
    { key: 'experience', label: '讲解经历', options: ['暂无', '校园活动讲解', '场馆或展览讲解', '其他讲解经历'] },
    { key: 'availability', label: '可值班时段', options: ['工作日课余', '周末', '均可'] },
    { key: 'commitment', label: '每学期可服务不少于 20 小时', options: ['可以', '需另行确认'] },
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

function downloadVolunteerForm() {
  if (desk.volunteerForm === undefined) {
    desk.volunteerForm = {};
    saveDesk();
    renderFiles();
  }
  openWindow('files');
  byId('file-list').querySelector('[data-file-key="' + JIHE_VOLUNTEER.key + '"]')?.focus();
}

function openVolunteerForm(values = desk.volunteerForm, readOnly = false) {
  const form = byId('volunteer-form');
  const fields = make('div', 'volunteer-fields');
  for (const field of JIHE_VOLUNTEER.fields) {
    const line = make('label', 'volunteer-field');
    const control = make(field.options ? 'select' : 'input', '');
    control.name = field.key;
    if (field.options) {
      control.append(new Option('请选择', ''), ...field.options.map((option) => new Option(option, option)));
      control.disabled = readOnly;
    } else {
      control.maxLength = field.maxLength;
      control.autocomplete = 'off';
      control.readOnly = readOnly;
    }
    control.value = values[field.key] ?? '';
    line.append(make('span', '', field.label), control);
    fields.append(line);
  }
  form.replaceChildren(fields);
  if (!readOnly) {
    const actions = make('div', 'volunteer-actions');
    const save = make('button', 'send', '保存报名表');
    save.type = 'submit';
    const status = make('p', '');
    status.setAttribute('role', 'status');
    actions.append(save, status);
    form.append(actions);
    form.onsubmit = (event) => {
      event.preventDefault();
      desk.volunteerForm = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      status.textContent = saveDesk() ? '报名表已保存。' : '报名表未能保存在本机。';
      renderFiles();
    };
  } else {
    form.onsubmit = (event) => event.preventDefault();
  }
  byId('volunteer-label').textContent = JIHE_VOLUNTEER.file + (readOnly ? '（附件预览）' : '');
  openWindow('volunteer');
}
