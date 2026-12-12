// Each row is a milestone. Connections describe how the player can find it.
const MINDFLOW_NODES = [
  // 工作线
  ['desk', [], 40, 225, '综合办桌面', '校对工作', '进入综合办电脑。'],
  ['restore', ['desk'], 320, 65, '恢复云端便签', '校对工作', '打开便签，恢复云端存档。'],
  ['mail', ['desk'], 320, 225, '登录工作邮箱', '校对工作', '或许便签里有什么线索。'],
  ['library', ['mail'], 600, 225, '图书馆通告', '邮件01', '按入馆管理办法校对通告，提交校对记录。'],
  ['museum', ['library'], 880, 225, '美术馆参观通告', '邮件02', '对照参观须知校对通告，提交校对记录。'],
  ['expense', ['museum'], 1160, 225, '差旅费报销单', '邮件03', '对照原始凭证核对报销单。'],
  ['archive', ['expense'], 1440, 225, '文稿核对与归档须知', '邮件04', '找出内部须知里的错别字，提交校对记录。'],
  ['background-check', ['archive'], 1720, 225, '仓储主管背调', '邮件05', '对照两份材料核验简历，提交核验记录。'],
  ['bid-redaction', ['background-check'], 2000, 225, '标书附件脱敏', '邮件06', '按脱敏规范处理验收纪要，提交脱敏版。'],
  ['new-year-card', ['bid-redaction'], 2280, 225, '跨年贺卡', '邮件07', '写一张新年贺卡吧。'],
  ['e01', ['new-year-card'], 2840, 145, '我们的工作是语言', 'E‑01', '平淡的终点。'],
  ['e02', ['new-year-card', 'yang-evidence'], 2840, 325, '工作结束', 'E‑02', '艰难的终点。'],
  ['e03', ['e02'], 2840, 505, '我们的语言', 'E‑03', '告别。'],

  // 谜zu与MK共用校内信息，社团资料通向菠菠萝的公开报道。
  ['volunteer', ['desk'], 320, 425, '校史馆报名表', '济河大学', '有好多值得搜索的。'],
  ['volunteer-reply', ['volunteer'], 600, 425, '校史馆报名', '济河大学', '别忘了报名的事。'],
  ['mk-admin', ['volunteer-reply'], 880, 425, '临时通行', '调查', '有新的可以探索的东西了。'],
  ['mizu-form', ['mk-admin'], 1160, 425, '济大三大未解之谜', '济河大学', '有好多值得搜索的。'],
  ['mizu-solve', ['mizu-form'], 1440, 425, '推理达人', '济河大学', '破解三大未解之谜。'],
  ['mk-search', ['desk'], 320, 625, '代号MK是谁？', '调查', '离职者的谜题。'],
  ['mk-challenge', ['mk-search'], 1160, 625, '不要搞小动作啊', '调查', '新的旧渠道。'],
  ['mk-identity', ['mk-challenge'], 1440, 625, '代号MK的真实身份', '调查', 'ta的身份是？'],

  // 三份委托。第二面从迁移公告取得入口，酒店材料也用于举报。
  ['mk-contact', ['mk-search'], 600, 825, '加密通话', '另一份工', '用其他邮箱软件联系ta'],
  ['mk-mail-01', ['mk-contact'], 880, 825, '另一份工', '另一份工', '提交优品仓情况说明的校对记录。'],
  ['mk-mail-02', ['mk-mail-01'], 1160, 825, '第二面迁移公告', '另一份工', '提交迁移公告的校对记录。'],
  ['mk-mail-03', ['mk-mail-02'], 1440, 825, '酒店情况通稿', '另一份工', '提交酒店通稿的校对记录'],
  ['hotel-news', ['desk'], 320, 1025, '哪里有些奇怪？', '调查', '有好多值得搜索的。'],
  ['hotel-colleague', ['hotel-news', 'mk-mail-03'], 1440, 1025, '向警方举报', '调查', '好像发生了什么不得了的事，该怎么办呢？'],
  ['yang-chat', ['hotel-colleague'], 1720, 1025, '与杨峰联络', '调查', '有人想继续谈谈这件事。'],
  ['fangtong', ['desk'], 320, 1225, '消失的台账', '调查', '有好多值得搜索的。'],
  ['ermian-ledger', ['fangtong', 'mk-mail-02'], 1720, 1225, '第二面的台账', '调查', '某样丢失的东西会在哪里呢？'],
  ['mk-evidence', ['mk-identity', 'ermian-ledger', 'yang-chat'], 2280, 1225, '朋友的来信', '调查', '当所有的线索聚集此处。'],
  ['zhou-games', ['mk-evidence'], 2560, 1225, '周平的陈述', '调查', '当所有的线索指向某人。'],
  ['yang-evidence', ['zhou-games'], 2840, 1225, '真凶', '调查', '向警方提供线索。'],
];

const MINDFLOW_START_HINTS = new Set(['volunteer', 'mk-search', 'hotel-news', 'fangtong']);

function mindflowPercent(completed) {
  return Math.round(MINDFLOW_NODES.filter(([id]) => completed(id)).length / MINDFLOW_NODES.length * 100);
}

// The first ID reveals the route tab. Shared milestones use one ID across routes.
const MINDFLOW_ROUTES = [
  ['all', '全部', []],
  ['work', '校对工作', ['desk', 'restore', 'mail', 'library', 'museum', 'expense', 'archive',
    'background-check', 'bid-redaction', 'new-year-card', 'e01', 'e02']],
  ['mizu', '济河大学', ['volunteer', 'volunteer-reply', 'mk-admin', 'mizu-form', 'mizu-solve']],
  ['mk', '代号MK', ['mk-search', 'mk-challenge', 'mk-identity']],
  ['commission', '另一份工', ['mk-contact', 'mk-mail-01', 'mk-mail-02', 'mk-mail-03']],
  ['hotel', '酒店调查', ['hotel-news', 'hotel-colleague', 'yang-chat']],
  ['logistics', '物流调查', ['fangtong', 'ermian-ledger']],
  ['shared', '父亲的踪迹', ['mk-evidence', 'yang-chat', 'zhou-games', 'yang-evidence', 'e02', 'e03']],
  ['endings', '结局', ['e01', 'e02', 'e03']],
];

function mindflowRoutes(id) {
  return MINDFLOW_ROUTES.filter(([, , ids]) => ids.includes(id)).map(([route]) => route);
}
