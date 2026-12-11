const MIZU_ANSWER_FILE = {
  key: 'mizu-answers',
  name: '济河大学三大未解之谜答题表',
  address: 'mizu@jihe.edu.cn',
  subject: '济河大学三大未解之谜解答',
};

function downloadMizuAnswers() {
  if (desk.mizuAnswers === undefined) {
    desk.mizuAnswers = ['', '', ''];
    if (saveDesk()) NotificationSound.play('download');
    renderFiles();
  }
  showDownloadFolder('all');
  openWindow('files');
  byId('file-list').querySelector('[data-file-key="mizu-answers"]')?.focus();
}

function openMizuAnswers(values = desk.mizuAnswers, readOnly = false) {
  const form = byId('mizu-answers-form');
  const [teacher, founder, logistics] = values;
  form.elements.teacher.value = teacher;
  form.elements.founder.value = founder;
  form.elements.logistics.value = logistics === '为提升冬季高峰期包裹分拣效率与自提体验' ? 'winter-service' : logistics;
  for (const field of form.querySelectorAll('fieldset')) field.disabled = readOnly;
  form.oninput = readOnly ? null : () => {
    desk.mizuAnswers = [form.elements.teacher.value, form.elements.founder.value, form.elements.logistics.value];
    saveDesk();
  };
  form.onsubmit = (event) => event.preventDefault();
  openWindow('mizu-answers');
}

function correctMizuAnswers(values) {
  if (!Array.isArray(values) || values.length !== 3) return false;
  const [teacher, founder, logistics] = values.map((value) => value.normalize('NFKC').trim());
  return teacher === '柏渡' && founder === '陆明凯' && logistics === 'winter-service';
}

function mizuReply(mail) {
  const header = '（自动回复）欢迎解答谜zu本周谜题，';
  if (mail.subject !== MIZU_ANSWER_FILE.subject || mail.attachment?.type !== MIZU_ANSWER_FILE.key) {
    return header + '您的邮件存在格式问题，请修改。';
  }
  return correctMizuAnswers(mail.attachment.values)
    ? header + '您的答案完全正确，恭喜您破解了济河大学三大未解之谜。'
    : header + '您的答案不正确。';
}
