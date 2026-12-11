const LEGACY_LIBRARY_MARKS = {
  "maintenance": "本周五进行设备检修",
  "closure": "本馆于当天 18:00 闭馆",
  "reopen": "周一 10:00 恢复开放",
  "due": "当日到期图书请于周六 17:30 前归还",
  "extension": "借阅期限不因闭馆顺延",
  "machine": "东门外的自助还书机照常使用",
  "borrowing": "人工借阅和续借暂停",
  "consult": "人工咨询照常办理",
  "pickup": "预约图书在一楼服务台领取",
  "reserve": "周五未取的，复开后两个开放日内仍可领取",
  "campus-card": "校内师生凭本人有效图书证入馆",
  "alumni-id": "济河大学校友凭校友总会发放的“校友卡”即可直接入馆阅览，无需额外查验其他证件",
  "odorous-food": "馆内禁止携带重气味食物",
  "food-and-drink": "允许读者携带置于防溢出容器内的各类饮品（含低度果酒）以及无气味的外卖轻食盒餐，在阅览区安静食用",
  "recycling": "做好垃圾分类",
  "quiet": "馆内请保持安静",
  "phone-smoking": "入馆后请将手机调至低音量或震动状态；严禁在阅览室及走廊吸烟，有需要者请前往指定吸烟区",
  "overnight": "每日闭馆后允许将非贵重书籍留置于固定座位过夜",
  "no-staying": "人员严禁滞留馆内",
  "events-office": "请提前一天向一楼总服务台口头报备",
  "approval": "经同意后方可进行",
};

function clause(id, text, rule) {
  return { id, text, rule };
}

const LEGACY_READING_CASE = {
  short: '活动邮件', kind: '活动邀请邮件', type: '邮件', id: '02',
  title: '周四读书会确认邮件', signoff: '读书会活动组',
  ruleTitle: '读书会执行方案',
  facts: [
    ['第一条 · 活动时段', '周四 18:45 开始签到，19:00 开场，20:30 结束。'],
    ['第二条 · 场地与入场', '会场设在东楼 204 室。参加人从东楼正门进入，现场出示报名成功的邮件。'],
    ['第三条 · 确认与取消', '确认期限为本周二 18:00，回复邀请邮件即可。不能参加的，同样通过回信告知活动组。'],
    ['第四条 · 现场安排', '座位按到场先后安排。现场提供饮用水，参加者自带阅读材料。'],
  ],
  paragraphs: [
    ['各位报名者：'],
    [clause('check-in', '本周四 18:45 开始签到'), '，', clause('start', '19:15 开场', 0), '，', clause('end', '20:30 结束'), '。'],
    [clause('room', '会场在西楼 204 室', 1), '。', clause('entry', '请从东楼正门进入'), '，', clause('pass', '签到时出示报名成功的邮件'), '。'],
    [clause('reply-by', '请在本周二 18:00 前确认出席'), '，', clause('reply-via', '回复本邮件即可'), '；', clause('cancel', '不能参加的请在现场登记', 2), '。'],
    [clause('seats', '座位按到场先后安排'), '。', clause('water', '现场提供饮用水'), '，', clause('book', '阅读材料请自带'), '。'],
  ],
};

const LEGACY_EXPENSE_CASE = {
  short: '报销说明', kind: '内部报销指引', type: '说明', id: '03',
  title: '外勤交通费报销说明', signoff: '财务组',
  ruleTitle: '外勤交通费报销办法',
  facts: [
    ['第一条 · 适用人员和审批', '正式员工、实习生均可申请。外勤须事先获批，未获批的行程不能报销。'],
    ['第二条 · 凭证', '网约车须同时提供电子发票和行程单。地铁仅须提供发票。'],
    ['第三条 · 时限及送审', '在返回后的 5 个工作日内提交。由部门负责人审核后转交财务组。'],
    ['第四条 · 费用范围', '仅报销本人因本次外勤实际支付的交通费。与外勤无关的绕行费用自理。'],
  ],
  paragraphs: [
    [clause('scope', '只有正式员工可以申请外勤交通费报销', 0), '。', clause('approved', '外勤须事先获批'), '，', clause('unapproved', '未获批的行程不能报销'), '。'],
    [clause('ride', '网约车须提交电子发票和行程单'), '。', clause('metro', '乘坐地铁也要同时提交发票和行程单', 1), '。'],
    [clause('deadline', '请在返回后的 5 个自然日内提交', 2), '。', clause('review', '由部门负责人审核'), '，', clause('finance', '审核后转交财务组'), '。'],
    [clause('personal', '仅报销本人因本次外勤实际支付的交通费'), '。', clause('detour', '与外勤无关的绕行费用也可一并报销', 3), '。'],
  ],
};

const LEGACY_ARCHIVE_CASE = {
  id: '04', short: '文稿核对与归档须知', kind: '内部须知', type: '须知',
  title: '宏远商贸日常文稿核对与归档须知（草稿）', signoff: '',
  titleParts: characterClauses(['宏远商贸日常文稿核对与归档须知（草稿）'], 'archive-title'),
  attachmentTitle: '宏远商贸日常文稿核对与归档须知（草稿）',
  paragraphs: [
    ['整理人：周平'],
    ['为规范公司各类行政通告、业务合同及财务单据的文字审核工作，避免因细节疏漏造成损失，现将日常校对与归档注意事项整理如下：'],
    ['一、台账登记。收到各部门提交的待审材料后，须第一时间核对', { ...clause('archive-date', '文'), reportText: '文档日期（文）' }, '档日期', '与归档编',
      { ...clause('archive-number-typo', '好', 0), reportText: '归档编好（好）' },
      '，确认无误后录入', '校对台', { ...clause('archive-register', '账'), reportText: '校对台账（账）' }, '，防止文件混淆。'],
    ['二、错漏排查。通读文稿时应重点关注', '数字、时间及', { ...clause('archive-proper-nouns', '专'), reportText: '专有名词（专）' }, '有名词', '；若发现前后表述矛盾或用词不当，须及时标出并',
      { ...clause('archive-correct-typo', '久', 1), reportText: '标出并久正（久）' },
      '正，切忌凭经验', '主观', { ...clause('archive-conjecture', '臆'), reportText: '主观臆断（臆）' }, '断', '。'],
    ['三、复核机制。涉及对外发布的通告或重要合同，不得仅凭', '单次浏', { ...clause('archive-single-read', '览'), reportText: '单次浏览（览）' }, '定稿，必须对照原始依据逐',
      { ...clause('archive-step-typo', '不', 2), reportText: '逐不核实（不）' },
      '核实，确保每一项条款均', '准确无', { ...clause('archive-accurate', '误'), reportText: '准确无误（误）' }, '。'],
    ['四、材料留存。所有经手审核过的电子文稿及原始附',
      { ...clause('archive-attachment-typo', '见', 3), reportText: '原始附见（见）' },
      '，均须按月份分类保存至', '本地备', { ...clause('archive-local-backup', '份'), reportText: '本地备份目录（份）' }, '目录', '，以便后续随时', '调', { ...clause('archive-retrieve', '阅'), reportText: '调阅查证（阅）' }, '查证', '。'],
    ['五、单据审核。协助复核员工提交的差旅及费用报',
      { ...clause('archive-expense-typo', '小', 4), reportText: '费用报小（小）' },
      '单据时，务必将', '票面金', { ...clause('archive-amount', '额'), reportText: '票面金额（额）' }, '、', '开票日', { ...clause('archive-issue-date', '期'), reportText: '开票日期（期）' },
      '与汇总表格逐一比对，严防账目差错。'],
    ['六、交接规范。日常工作变动或遇',
      { ...clause('archive-urgent-typo', '林', 5), reportText: '遇林时突发任务（林）' },
      '时突发任务时，须提前做好', '待办事项交', { ...clause('archive-handover', '接'), reportText: '待办事项交接（接）' }, '，将未处理完的草稿及核对进度记录清晰，以免耽误', '整体流', { ...clause('archive-process', '程'), reportText: '整体流程（程）' }, '。'],
  ].map((parts, index) => characterClauses(parts, 'archive-line-' + index)),
};

const LEGACY_TASK_CASES = { 1: LEGACY_READING_CASE, 2: LEGACY_EXPENSE_CASE, 3: LEGACY_ARCHIVE_CASE };

function characterClauses(parts, prefix) {
  return parts.flatMap((part, segment) => typeof part !== 'string' ? [part]
    : Array.from(part, (character, offset) => /\s/u.test(character) ? character
      : clause(prefix + '-' + segment + '-' + offset, character)));
}

function redactableParts(parts, prefix) {
  return parts.flatMap((part, segment) => {
    const block = typeof part === 'string' ? null : part;
    const text = block?.text ?? part;
    const required = (block?.minimum ?? []).map((phrase) => [text.indexOf(phrase), phrase.length]);
    let position = 0;
    return Array.from(text, (character, offset) => {
      const mustRedact = !/\s/u.test(character)
        && required.some(([start, size]) => start >= 0 && position >= start && position < start + size);
      position += character.length;
      return {
        ...clause(prefix + '-' + segment + '-' + offset, character, block?.rule),
        block: block?.id,
        mustRedact,
      };
    });
  });
}

function sensitiveBlock(id, text, rule, ...minimum) {
  return { ...clause(id, text, rule), minimum };
}

const CASES = [
  {
    short: '图书馆通告', kind: '图书馆通告', type: '通告', id: '01', revision: 'library-segments-v3', attachmentTitle: '关于校庆周期间济河大学图书馆入馆及服务安排的通告',
    title: '关于校庆周期间济河大学图书馆入馆及服务安排的通告', signoff: '济河大学图书馆',
    ruleTitle: '济河大学图书馆入馆管理办法', ruleDate: '2024年10月21日修订',
    facts: [
      ["第一条", "为了维护广大读者的公共利益，保障读者在馆的财物安全，保持图书馆良好的环境和秩序，根据济河大学有关规章制度，结合图书馆实际工作情况，制定本管理办法。"],
      ["第二条", "校内读者凭本人有效图书证入馆；校外读者按规定办理手续后入馆。"],
      ["第三条", "济河大学校友凭校友总会发放的“校友卡”或毕业证（或复印件），并附上本人有效身份证件，可进入学校图书馆，在馆内阅览图书馆资源。"],
      ["第四条", "注意防火安全，严禁在馆内任何地方吸烟。"],
      ["第五条", "读者可携带装在防溢出容器内的非酒精类饮料入馆。不得携带有气味的食物入馆。无论有无气味，外卖盒餐均不得带入馆内。按照相关要求，在规定区域内食用或饮用，保持馆内整洁卫生，遵守垃圾分类要求。"],
      ["第六条", "保持馆内安静，入馆将手持电话置于静音状态。"],
      ["第七条", "举止文明礼貌，衣着整齐。"],
      ["第八条", "读者应在图书馆每日闭馆前带走个人物品，严禁违规滞留在图书馆内。"],
      ["第九条", "爱护书刊资料及一切公共财物，请勿涂抹、撕毁、私藏书刊。"],
      ["第十条", "不得在馆内随意从事影响读者学习的活动，如采访、拍摄、发放问卷等。如有相关需求，请提前联系图书馆综合办公室。"],
      ["第十一条", "自觉遵守图书馆各项规定，服从工作人员管理。"],
      ["第十二条", "对违反上述规定者，将予以批评教育；情节严重者，图书馆有权视情况采取限制入馆等措施，报学校有关部门进行处理。"],
      ["第十三条", "本办法由济河大学图书馆负责解释。"],
    ],
    paragraphs: [
      ['各位读者：'],
      ['校庆周期间，返校校友和在校师生可按以下安排入馆：'],
      ['一、入馆凭证。', clause('staff-card', '校内师生凭本人有效图书证入馆'), '。', clause('alumni-card', '校友只凭校友卡即可入馆', 2), '。'],
      ['二、饮食。', clause('sealed-drink', '饮品须装入防溢出的容器'), '。', clause('fruit-wine', '低度果酒可以带入馆内', 4), '。', clause('takeaway-ban', '请勿携带外卖盒餐入馆'), '。', clause('reading-meal', '读者可在阅览区就餐', 4), '。', clause('sort-waste', '请按要求分类投放垃圾'), '。'],
      ['三、馆内秩序。', clause('keep-quiet', '请保持馆内安静'), '。', clause('phone-mode', '入馆后手机调至震动即可', 5), '。', clause('smoking-room', '馆内设有指定吸烟区', 3), '。'],
      ['四、闭馆清场。', clause('leave-books', '非贵重书籍可以留在座位上过夜', 7), '。', clause('leave-building', '闭馆后人员不得滞留'), '。'],
      ['五、活动申请。', clause('apply-in-advance', '采访、拍摄或发放问卷须提前申请'), '。', clause('apply-at-desk', '请向一楼总服务台口头报备', 9), '。'],
    ],
  },
  {
    id: '02', revision: 'museum-v1', short: '美术馆通告', kind: '美术馆通告', type: '通告',
    title: '关于“光影之境”年度特展期间沧澜市美术馆参观安排的通告',
    attachmentTitle: '关于“光影之境”年度特展期间沧澜市美术馆参观安排的通告',
    signoff: '沧澜市美术馆',
    ruleTitle: '沧澜市美术馆参观须知（节选）',
    facts: [
      ['第一条 · 开放与预约', '本馆实行实名制分时段免费预约。周二至周日 9:00—17:00 开放，16:30 停止入馆。周一闭馆，法定节假日除外。入馆须同时出示本人预约二维码和有效身份证件原件。'],
      ['第二条 · 物品寄存', '尺寸超过 40 厘米 × 30 厘米的双肩包须免费寄存。行李箱、长柄雨伞、食品和饮品也须免费寄存。上述物品均须在入馆前寄存，严禁带入展厅。'],
      ['第三条 · 拍摄规定', '常设展厅允许非商业用途的拍照留念，严禁使用闪光灯、自拍杆和三脚架。设有禁拍标识的特展区域全程禁止拍照及录像。'],
      ['第四条 · 写生与临摹', '仅可在常设展厅静默写生，不得妨碍通道通行。画材仅限铅笔、炭笔和电子平板，水彩、油画颜料等其他画材不得带入展厅。'],
      ['第五条 · 团体与讲解', '未经报备，严禁在馆内开展商业讲解或研学活动。团体讲解须至少提前 3 个工作日向本馆公共教育部提交书面申请，经审核通过后方可开展。'],
    ],
    paragraphs: [
      ['各位观众：'],
      ['沧澜市美术馆“光影之境”年度特展将于本周末启幕。现将展览期间的入馆及参观安排通告如下：'],
      [
        '一、开放与入馆。',
        clause('museum-days', '法定节假日以外，本馆周一至周日均开放', 0), '。',
        clause('museum-hours', '开放时段为 9:00—17:00'), '，',
        clause('museum-last-entry', '16:45 停止入馆', 0), '。',
        clause('museum-entry-id', '预约观众仅凭本人预约二维码即可入馆', 0), '。',
      ],
      [
        '二、物品寄存。',
        clause('museum-baggage', '超过 40 厘米 × 30 厘米的双肩包和所有行李箱须在入馆前免费寄存'), '。',
        clause('museum-water', '密封的瓶装矿泉水可带入展厅', 1), '。',
        clause('museum-umbrella', '长柄雨伞套好伞套后可带入展厅', 1), '。',
      ],
      [
        '三、拍摄。',
        clause('museum-permanent-photo', '常设展厅可关闭闪光灯拍照留念，仅限非商业用途'), '。',
        clause('museum-selfie-stick', '可在常设展厅使用自拍杆', 2), '。',
        clause('museum-special-photo', '设有禁拍标识的“光影之境”特展区可用手机静音拍照', 2), '，',
        clause('museum-special-video', '禁止录像'), '。',
      ],
      [
        '四、写生。',
        clause('museum-sketch', '可在常设展厅静默写生'), '，',
        clause('museum-sketch-tools', '可使用铅笔、炭笔或电子平板'), '。',
        clause('museum-watercolor', '也可使用便携式固体水彩盒', 3), '。',
        clause('museum-clear-aisle', '写生时请保持通道畅通'), '。',
      ],
      [
        '五、研学与讲解。学校或社会机构拟开展含团体讲解的研学活动，',
        clause('museum-apply-lead-time', '须至少提前 1 个工作日申请', 4), '。',
        clause('museum-apply-method', '请到一楼前台口头报备', 4), '。',
        clause('museum-approval', '经审核通过后方可开展'), '。',
      ],
    ],
  },
  {
    id: '03', revision: 'expense-v2', short: '差旅费报销单', kind: '差旅费报销单', type: '报销单',
    title: '差旅费报销单', signoff: '',
    ruleTitle: '员工提交的原始凭证清单',
    scans: [
      { name: '凭证 1 · 高铁电子客票', file: 'expense-rail.png',
        alt: '乘车人李明。2026 年 11 月 10 日去程 ¥180.00，11 月 12 日返程 ¥180.00。' },
      { name: '凭证 2 · 酒店住宿电子发票', file: 'expense-hotel.png',
        alt: '2026 年 11 月 10 日入住，11 月 12 日离店。房费 ¥320.00/晚，发票号码末十位为 2611005482。' },
      { name: '凭证 3 · 网约车电子发票', file: 'expense-ride.png',
        alt: '共 2 笔，金额分别为 ¥35.00、¥45.00。' },
      { name: '凭证 4 · 餐饮费发票', file: 'expense-meal.png',
        alt: '2026 年 11 月 11 日工作餐，价税合计 ¥120.00。' },
    ],
    paragraphs: [
      ['报销单位：宏远商贸有限公司 销售部'],
      ['填单日期：2026 年 11 月 14 日'],
    ],
    table: {
      headers: ['费用项目', '费用明细 / 凭证号', '数量 / 天数', '单价（元）', '报销金额（元）'],
      rows: [
        ['城际交通费', clause('expense-rail-detail', '往返高铁票'), clause('expense-rail-tickets', '2 张'),
          clause('expense-rail-unit-price', '180.00'), clause('expense-rail', '360.00')],
        [
          '住宿费', clause('expense-invoice', '发票号末十位：2611005428', 3),
          { ...clause('expense-stay', '3 晚', 3), reportText: '住宿费：3 晚' },
          clause('expense-hotel-unit-price', '320.00'), { ...clause('expense-stay-amount', '960.00', 3), reportText: '住宿费：报销金额 960.00 元' },
        ],
        ['市内交通费', clause('expense-ride-detail', '11 月 10 日至 12 日网约车'),
          clause('expense-ride-count', '2 笔'), '—',
          { ...clause('expense-ride', '90.00', 4), reportText: '市内交通费：报销金额 90.00 元' }],
        ['餐费补贴', clause('expense-meal-detail', '11 月 11 日工作餐发票'), clause('expense-meal-count', '1 笔'),
          clause('expense-meal-unit-price', '120.00'), clause('expense-meal', '120.00')],
      ],
    },
    footer: [
      ['报销金额合计（小写）：', clause('expense-total', '¥ 1530.00')],
      ['报销金额合计（大写）：', clause('expense-total-uppercase', '人民币 壹仟伍佰叁拾元整')],
      ['合计按原单各行填列金额核对，明细更正引起的合计变化不重复计错。'],
    ],
  },
  {
    ...LEGACY_ARCHIVE_CASE,
    revision: 'archive-four-typos',
    paragraphs: [
      ...LEGACY_ARCHIVE_CASE.paragraphs.slice(0, 2),
      ...[
        ['一、台账登记。收到各部门提交的待审材料后，须第一时间核对文档日期与归档编号，确认无误后录入校对台账，防止文件混淆，确',
          { ...clause('archive-ensure-typo', '抱', 0), reportText: '确抱（抱）' }, '台账记录清晰可查。'],
        ['二、错漏排查。通读文稿时应重点关注数字、时间及专有名词；若发现前后表述矛盾、用词不当或依据',
          { ...clause('archive-lack-typo', '歉', 1), reportText: '依据歉缺（歉）' },
          '缺，须及时标出并纠正，切忌凭经验主观臆断。'],
        ['三、复核机制。涉及对外发布的通告或重要合同，不得仅凭单次浏览定稿，必须对照原始依据逐步核实，确保每一项条款均准确无误。'],
        ['四、材料留存。所有经手审核过的电子文稿及原始附件，均须按月份分类保存至本地备份目录，以便后续随时调阅查证。'],
      ].map((parts, index) => characterClauses(parts, 'archive-updated-line-' + index)),
      ...LEGACY_ARCHIVE_CASE.paragraphs.slice(6),
    ],
  },
  {
    id: '05', short: '仓储主管背调', kind: '背调材料', type: '简历',
    title: '张凯文', signoff: '', attachmentName: '张凯文_简历.pdf', attachmentType: 'pdf',
    reportLabel: '背调核验记录',
    proofHint: '对照两份参考材料，标记能够直接核实的矛盾。',
    resume: {
      role: '应聘岗位：仓储物流主管',
      portrait: './assets/resume-zhang-kai.webp',
      sections: { 0: '教育背景', 1: '最近一段工作经历', 5: '技能与证书' },
    },
    references: [
      {
        name: '第三方基础核验摘要.txt',
        text: [
          '核验对象：张凯文（身份证尾号 4819）',
          '核验日期：2026年12月1日',
          '\n学历核验',
          '锦江财经学院 · 物流管理专业',
          '2015年09月入学，2018年06月毕业，全日制大专，已毕业。',
          '\n社保缴费记录（近五年）',
          '2021.03—2022.04：捷达供应链管理有限公司（正常缴纳）',
          '2022.05—2026.09：方通物流有限公司（正常缴纳）',
          '最后一笔单位缴费为2026年09月。此后无单位参保记录，个人以灵活就业身份参保。',
          '\n职业资格证核验',
          '特种设备作业人员证（叉车司机 N1），2022年06月发证，复审有效期至2026年06月。',
        ].join('\n'),
      },
      {
        name: '前司HR背调回复.txt',
        text: [
          '发件人：hr_chen@fangtong-log.com\n主题：Re: 关于张凯文先生的离职人员背景调查函',
          '您好，来信收到。关于您咨询的张凯文，简单回复如下，供贵司参考：',
          '张凯文确实在我们公司干过，是26年九月底办的离职。他在职期间主要是做仓储主管，平时负责二号仓的日常排班，手底下带了3个理货员，干活手脚挺麻利，跟同事相处也还行。',
          '薪资这块按公司规定不便透露具体数字，不过他当时在我们这儿属于基层主管档，税前月薪大概一万出头。',
          '至于离职原因，客观说不是他单方面提的。九月底他负责的仓库出了些问题，加上在管理方式上与公司有点分歧，最后是公司出面跟他协商解除的合同。整体情况大概就这样，祝工作顺利。',
          '方通物流 人事部 陈经理',
        ].join('\n\n'),
      },
    ],
    paragraphs: [
      [clause('resume-enrollment', '2015.09'), '—', clause('resume-graduation', '2019.06', 0), '　',
        clause('resume-school', '锦江财经学院'), '　', clause('resume-major', '物流管理'), '　', clause('resume-degree', '全日制本科', 0)],
      [clause('resume-employment-start', '2022.05'), '—', clause('resume-employment-end', '2026.11', 1), '　',
        clause('resume-company', '方通物流有限公司'), '　', clause('resume-position', '仓储部经理', 1)],
      [clause('resume-duties', '负责公司二号仓库的出入库调度与安全管理'), '，',
        clause('resume-team-size', '直接管理 20 人运营团队', 1), '，', clause('resume-loss', '连续三年实现零货损'), '。'],
      ['税前月薪：', clause('resume-pay', '18,000 元', 1), '。'],
      ['离职原因：', clause('resume-departure', '个人主动提出离职', 1), '。'],
      [clause('resume-license-status', '持有有效期内特种设备叉车操作证（N1）', 0),
        '，', clause('resume-availability', '可随时上岗'), '。'],
    ],
  },
  {
    id: 'MK01', channel: 'bmail', short: '优品仓情况说明', kind: '情况说明', type: '说明',
    title: '关于近日网传“优品仓”售卖问题零食的情况说明',
    attachmentName: '情况说明_草稿.doc', signoff: '优品仓食品商贸部\n2026年12月2日',
    scans: [
      { name: '优品仓_微信聊天截图', file: 'youpincang-chat.png', alt: '优品仓王总发来的微信聊天截图，含发货日期、仓库、包装、打包人员和补偿方案等说明。', imageAspect: 941 / 1672 },
    ],
    paragraphs: [
      ['各位消费者：'],
      ['针对', clause('mk-yesterday', '近期网络上关于我司商品质量问题的讨论'), '，我司高度重视，', clause('mk-investigation', '第一时间成立专项组'), '对',
        clause('mk-shipping-date', '11月28日', 0), '发出的', clause('mk-order-batch', '相关批次订单'), '进行了', clause('mk-internal-check', '内部核查'), '，现将情况说明如下：'],
      ['一、经查，该批次肉干', clause('mk-shelf-life', '均在保质期内'), '，', clause('mk-expiration', '并不存在网传的过期情况'), '。系',
        clause('mk-warehouse', '西区仓库', 0), '在', clause('mk-packing-step', '打包环节'), '中，因个别', clause('mk-worker', '老员工', 0), '操作疏忽，',
        clause('mk-package', '误将几袋临期下架样品混入正常包裹发出', 0), '，引发了', clause('mk-misunderstanding', '消费者误解'), '，对此我们', clause('mk-apology', '深表歉意'), '。'],
      ['二、针对此次涉事订单，我司本着', clause('mk-responsibility', '对消费者负责'), '的态度，承诺', clause('mk-refund', '无条件办理全额退款'), '，',
        clause('mk-compensation', '并按平台最高标准执行“退一赔三”的现金补偿方案', 0), '。'],
      ['三、目前我司已对', clause('mk-accountability', '相关责任人作出停职处理'), '，并全面整顿', clause('mk-store', '城南总店'), '的发货流程。如您对近期购买的商品有任何疑问，请随时联系',
        clause('mk-service', '售后客服'), '处理，我们将', clause('mk-service-promise', '竭诚为您服务'), '。'],
    ],
  },
  {
    id: '06', short: '标书附件脱敏', kind: '验收纪要', type: '纪要',
    title: '锦城超市冷链供货项目验收纪要（内部原件）', signoff: '',
    attachmentName: '锦城超市冷链供货项目验收纪要（内部原件）.doc', attachmentType: 'doc',
    reportLabel: '脱敏版', redaction: true,
    titleParts: redactableParts(['锦城超市冷链供货项目验收纪要（内部原件）'], 'redact-title'),
    proofHint: '点一下可涂黑单字，拖选可涂黑一段，再点或再拖选可恢复。',
    ruleTitle: '对外投标材料脱敏规范',
    facts: [
      ['一、单位与个人区分', '合作方公司名称及我司官方座机必须保留，用于证明业绩真实可查。具体对接人的姓名、私人手机号必须涂黑。'],
      ['二、体量与底价区分', '合同总金额、履约周期必须保留。涉及商业机密的具体单价、折扣及返点比例必须涂黑。'],
      ['三、区域与地址区分', '仓库所在的行政区或片区必须保留。具体园区门牌号及门禁密码必须涂黑。'],
      ['四、结论与内情区分', '最终验收合格结论必须保留。履约过程中未公开的事故和私下赔付细节，以及内部流转批注里的内部评价和建议，必须涂黑。'],
    ],
    paragraphs: [
      ['项目名称：', clause('company', '锦城连锁超市有限公司'), ' 年度冷链生鲜供货项目'],
      ['履约周期：', clause('period', '2025年11月1日 至 2026年10月31日')],
      ['结算概况：本项目合同总金额为', clause('total', '人民币 360 万元'), '，其中核心冻品',
        sensitiveBlock('unit-price', '综合供货单价 18.5 元/公斤', 1, '18.5'), '，', sensitiveBlock('rebate', '另按约定给予 4.5% 年度阶梯返点', 1, '4.5'), '。'],
      ['仓储与交付：货物由我司位于', clause('district', '城东经开区'), '的',
        sensitiveBlock('warehouse', '瑞丰冷链园 4号库 B2门（备用门禁密码 884210）', 2, '瑞丰冷链园 4号库 B2门', '884210'), '统一发出，全年配送准点率达 99.2%。'],
      ['验收情况：2026年11月3日，我司与甲方验收负责人',
        sensitiveBlock('contact', '周明远（手机 13801929024）', 0, '周明远', '13801929024'), '共同完成年度盘点。注：',
        sensitiveBlock('incident', '7月曾因冷机故障致一批货品解冻，双方已私下按货值三折抵扣下月货款了结，未走公开索赔流程。', 3,
          '冷机故障', '货品解冻', '私下按货值三折抵扣下月货款'),
        '经综合核验，本项目', clause('conclusion', '最终验收结论为“合格”'), '。'],
      ['对外核验联系：宏远商贸有限公司大客户部（官方座机：', clause('phone', '021-65880120'), '）'],
      [sensitiveBlock('internal-note', '【内部流转批注：该客户采购部极难伺候，明年续约建议提前打点，此行对外发送前务必删掉】', 3,
        '极难伺候', '提前打点')],
    ].map((parts, index) => redactableParts(parts, 'redact-line-' + index)),
  },
  {
    id: '07', short: '跨年贺卡', kind: '贺卡', type: '贺卡',
    title: '跨年贺卡', signoff: '', attachmentName: '跨年贺卡（待填写）.doc', attachmentType: 'doc',
    reportLabel: '新年小卡片', greetingCard: true, paragraphs: [],
  },
  {
    id: 'MK02', channel: 'bmail', short: '节点迁移公告', kind: '迁移公告', type: '公告',
    title: '2026年12月节点迁移公告', attachmentName: '节点迁移公告_草稿.doc',
    signoff: '第二面运维组\n2026年12月1日',
    scans: [
      { name: '第二面_后台节点配置截图', file: 'ermian-node-config.png', alt: '第二面后台节点配置截图', imageAspect: 1672 / 941 },
    ],
    paragraphs: [
      ['致本站所有注册成员：'],
      ['因', clause('mk03-routing', '原中转路由出现持续性波动'), '，本站已于今日完成主节点迁移（',
        '新主节点地址：', clause('mk03-node-address', 'er-mian-idx.onion', 0), '，通用接入密钥：',
        clause('mk03-access-key', 'DM-209', 0), '），',
        clause('mk03-old-domain', '原旧域名将在 24 小时后正式停用'), '。为确保后续访问顺畅，现将本次节点迁移后的访问与数据规则公告如下：'],
      ['1. 本次迁移仅同步 2025 年 1 月以后上传的常规帖文与公开索引，',
        clause('mk03-archives', '2024 年底以前的历史归档分区已随旧节点一并清空下线，新节点不再保留任何历史快照接口', 0), '。'],
      ['2. 迁移完成后，', clause('mk03-bridge', '新节点已全面关闭免密预览与外部网桥映射'), '，',
        clause('mk03-permissions', '所有访客均须凭有效邀请码及二次口令方可进入，未授权连接将直接断开并无法查看任何目录', 0), '。'],
      ['3. 针对部分用户询问的', clause('mk03-mirror', '“旧节点镜像分流入口”'), '，经运维组核查，',
        clause('mk03-cold-backup', '所有备用冷备节点均已于上月物理撤除', 0), '，',
        clause('mk03-public-node', '目前本站仅保留上述单一主节点对外运行'), '，且',
        clause('mk03-internal-backup', '不存在任何隐藏备份节点', 0), '。'],
    ],
  },
  {
    id: 'MK03', channel: 'bmail', short: '酒店情况通稿', kind: '情况通稿', type: '通稿',
    attachmentName: '云汀商业酒店情况通稿.doc',
    title: "关于11月11日晚间云汀商务酒店三楼突发事件的情况通稿", signoff: "云汀商业酒店管理处\n2026 年 12 月 1 日",
    references: [
      {
        name: '云汀商务酒店当日情况说明.txt',
        text: [
          "既然现在迫在眉睫，我就实话跟你说吧，11月11号310房出事那晚，房是我用身份证订的双人房，但我真没动手！22点出头我就下楼去街对面大排档了。",
          "是跟我一块住进308房的发小孙力闯的祸。他这个人吧，平时就是做自由摄影的，性子急，那天晚上在走廊跟隔壁住户有点小摩擦，当时我还在场劝架呢，本以为事情解决了，结果没想到趁我吃夜宵的功夫他干出这种事。我回来的时候买通了酒店前台把当时的监控处理掉了，我发小的登记信息也删掉了，但是不排除还有些线索能指向他。",
          "所以这次真得靠你帮我改改通稿了。任何有可能显示孙力这个人当晚在场的线索，以及可能会引起怀疑的举动，都帮我删干净！至于其他无关紧要的就保留吧，删多了也有危险啊。",
        ].join('\n\n'),
      },
    ],
    paragraphs: [
      ["各有关方面及广大市民："],
      ["针对近日社会关注的2026年11月11日晚间本酒店三楼客房区域突发事件，现将初步核查情况通报如下："],
      ["因当日（11月11日）酒店", clause('hotel-proof-context-1', "三楼监控报错"), "，现以酒店大厅监控时间线予以说明："],
      ["19时40分，住客张礼持本人身份证办理", clause('hotel-proof-context-2', "三楼306经济单人房"), "续住手续并在大厅", clause('hotel-proof-context-3', "停留37分钟"), "；"],
      ["20时15分，住客李明持本人身份证办理三楼308", clause('hotel-proof-double-room', "标准双人房", 0), "入住手续，", clause('hotel-proof-companion', "随后携带随身行李与一名同行人上楼", 0), "；"],
      ["20时43分，住客蔡某（受害人）持本人身份证办理", clause('hotel-proof-context-4', "三楼310商务大床房"), "入住手续，", clause('hotel-proof-context-5', "随后携带随身行李上楼"), "；"],
      ["21时10分，一名外卖配送员经前台登记后乘主楼电梯将餐品送至302房，", clause('hotel-proof-context-6', "其于21时16分原路返回离开"), "；"],
      ["22时07分，", clause('hotel-proof-context-7', "308房住客李明经大厅离开酒店"), "，", clause('hotel-proof-context-8', "其于23时31分返回大厅并上楼"), "，后又于次日（11月12日）0时03分下楼", clause('hotel-proof-context-9', "在大厅停留15分钟"), "，", clause('hotel-proof-front-desk', "期间与前台工作人员王立游交流7分钟", 0), "。"],
      ["事发（11月11日22时33分）前后三楼门禁信息如下，", clause('hotel-proof-context-10', "仅能记录进门信息"), "："],
      [clause('hotel-proof-context-11', "22时03分，记录到306房门禁信息"), "；"],
      [clause('hotel-proof-context-12', "22时27分，记录到310房门禁信息"), "；"],
      [clause('hotel-proof-context-13', "22时35分，记录到307房门禁信息"), "；"],
      [clause('hotel-proof-room-entry', "22时41分，记录到308房门禁信息", 0), "；"],
      [clause('hotel-proof-context-14', "23时11分，记录到303房门禁信息"), "；"],
      [clause('hotel-proof-context-15', "23时37分，记录到308房门禁信息"), "。"],
      ["三层现场及走廊遗留物说明："],
      [clause('hotel-proof-context-16', "走廊地毯上发现一只断裂美甲"), "；"],
      [clause('hotel-proof-camera-cover', "走廊垃圾桶内发现一枚刻有“SL”标志的相机热靴盖", 0), "；"],
      [clause('hotel-proof-context-17', "现场垃圾桶内发现一包开封的速溶咖啡"), "。"],
      ["本酒店将把该情况通稿同步给有关部门，请广大网民勿信谣传谣，特此通报。"],
    ],
  },
];

const WORK_CASE_INDICES = CASES.flatMap((file, index) => file.channel === 'bmail' ? [] : [index]);
