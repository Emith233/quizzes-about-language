const GAME_CHAT_LOGIN = { account: 'linxiaAAA', password: 'Lx0317' };

const COMPUTER_PASSWORD = 'hyzp00mecha';

const MAIL_CONTENT = {
  profile: {
    name: '林夏',
    address: 'linxia@hongyuan.com'
  },
  computer: {
    password: COMPUTER_PASSWORD,
    noteTitle: '交接便签',
    noteLines: [
      `小林，电脑账户我更新过了，密码暂时还是老密码：${COMPUTER_PASSWORD}。`,
      '邵祺',
    ],
    error: '密码不对，再试一次。'
  },
  bmail: {
    address: 'zhouping_edit@bmail.cn',
    password: COMPUTER_PASSWORD,
    error: '邮箱账号或密码不对，再试一次。',
  },
  mailbox: {
    password: '0317',
    noteTitle: '给自己',
    noteLines: [
      '3 月 17 日接豆包回家。猫包还在玄关柜里。',
      '邮箱密码就记这天，月和日各两位。',
      '邮箱：linxia@hongyuan.com'
    ],
    error: '邮箱账号或密码不对，再试一次。'
  },
  personal: [],
  mkThreadMail: {
    id: 'mk-thread-mail', folder: 'personal',
    from: 'notice_09@relay-mail.cc', address: 'notice_09@relay-mail.cc',
    subject: '嘘。',
    preview: '我喜欢你这种悄悄探索的人。但知道太多并不是好事。',
    body: ['我喜欢你这种悄悄探索的人。但知道太多并不是好事。', '用你们旧的邮箱系统联系我。', '代号MK'],
  },
  mkIdentity: {
    challenge: {
      id: 'mk-identity-challenge',
      subject: '不要搞小动作啊 周平',
      body: '周平啊周平，你真真地以为你能查到我的身份？',
      bold: '但凡你给我发Bmail，在主题上大大地写上我的名字，我都算你厉害。',
      ending: '但是，你根本做不到的！',
    },
    reply: {
      id: 'mk-identity-reply',
      subject: 'Re: 陆明凯',
      body: [
        '你真是出乎我的意料，周平没有做到的事，你居然做到了。好吧，其实我相信你会做到这一步，只是没想好竟然如此之快。',
        '说真的，我早早就把你当朋友了。',
        '不错，我就是陆明凯。',
        '你不会告发我的对吧？',
        '毕竟我一直在帮你，我的朋友。',
      ].join('\n\n'),
    },
    requiredSubject: '陆明凯',
    signature: '代号MK',
  },
  mkJob: {
    id: 'mk-job-02',
    sender: 'notice_09@relay-mail.cc',
    subject: '我这有一笔大单子，做不做？',
    body: '居然用周平的邮箱吗？有意思。我这有些大单子交给你，做不做？\n\n如果你愿意，先把我现在发来的草稿细细校对一下吧。\n\n代号MK',
    replyBody: '草稿的问题都标出来了，校对记录见附件。',
    returnedBody: '……这么发出去老板明天就得被工商请喝茶，再仔仔细细对一遍。',
    passedBody: '够细心。那么我们就开始好好合作吧。当然，钱大大的有。',
  },
  mkMigration: {
    id: 'mk-job-03',
    sender: 'notice_09@relay-mail.cc',
    subject: '来做点你最擅长的文本校对吧',
    body: '“第二面”站点的管理员准备挂一则节点迁移公告，托我找个听话的校对。\n\n你值得我信任的，对吧？\n\n代号MK',
    replyBody: '校对记录见附件。',
    returnedBody: '……这公告完完全全没法用吧，再仔仔细细核对一遍。',
    passedBody: '很好，听话的校对。',
  },
  mkEvidence: {
    id: 'mk-evidence-mail',
    sender: 'notice_09@relay-mail.cc',
    subject: '朋友，你会喜欢我的发现的',
    body: '嘿，你在第二面查到那个台账了嘛，这可是我帮你的证明呢朋友。\n我知道你想看什么，自己下载附件看看吧，不单单只是台账哦。\n\n（哦对了，我金盆洗手了哦，以后别来找我，看在我帮你的份上，也别告发我呗）\n\n代号MK',
    images: [
      { key: 'mk-evidence-ledger', name: '台账_202212_02', file: 'mk-ledger-202212.png', alt: '2022 年 12 月货物登记台账', imageAspect: 1448 / 1086 },
      { key: 'mk-evidence-camera', name: '20221211_删除监控恢复', file: 'mk-camera-20221211.png', alt: '2022 年 12 月 11 日码头监控画面，木箱正在翻过栏杆', imageAspect: 1446 / 1087 },
    ],
  },
  mkHotel: {
    id: "mk-job-04",
    sender: "notice_09@relay-mail.cc",
    subject: "又需要你的帮助了，校对女士",
    body: "云汀酒店的事你听说了没？一位客户最近委托我盯着酒店内网，本来几周过去没啥事我就可以安安稳稳拿钱了，结果偏偏在委托期内最后一天，我发现他们要定时发布一条情况通稿，这对我的客户很不利了啊，我只能问客户要来了情况说明，趁现在通稿还没发布，给这篇通稿“润润色”吧，把不利的内容都找出来。\n\n切记，不要泄露客户的信息。\n\n代号MK",
    replyBody: "校对记录见附件。",
    returnedBody: "感觉对我的客户还是很不利啊，你再看看吧。",
    passedBody: "很好，没有泄露客户的信息吧？",
  },
  police: {
    address: 'qhga_xs@qinghe.gov.cn',
    hotel: {
      id: 'yunting-police-reply',
      subject: '云汀商业酒店线索',
      reply: '您提供的线索已收到，感谢您对警方工作的支持。',
    },
    yang: {
      id: 'yang-evidence-reply',
      subject: '抄送杨峰警官',
      attachment: 'zhou-ping-statement',
      reply: '我收到了林夏，我会行动的，后面交给我就好。',
    },
    wrongSubject: '未能按邮件主题登记线索，请核对主题后重新发送。',
  },
  tasks: [
    {
      from: '邵祺 · 综合办',
      address: 'shaoqi@hongyuan.com',
      subject: "帮我校对下这封图书馆的通告",
      preview: "小林，这封济河大学图书馆的通告就交给你校对了。按之前培训说过的，把通告不合规矩的内容找出来，然后发我一份校对记录就好。",
      body: ["小林，这封济河大学图书馆的通告就交给你校对了。按之前培训说过的，把通告不合规矩的内容找出来，然后发我一份校对记录就好。"],
      time: "09:05",
      replyBody: "邵姐，校对记录见附件。",
      returnedBody: "嗯……校对记录好像不太对啊，麻烦核对下济河大学图书馆入馆管理办法再发给我。",
      passedBody: "收到了，辛苦。另外还有个文稿需要你处理下，我另行发你。",
    },
    {
      from: '邵祺 · 综合办',
      address: 'shaoqi@hongyuan.com',
      subject: '沧澜市美术馆的临时校对',
      preview: '小林，这个也跟刚刚一样，校对下内容。',
      body: ['小林，这个也跟刚刚一样，校对下内容。'],
      time: '09:31',
      replyBody: '邵姐，校对记录见附件。',
      returnedBody: '嗯……校对记录好像不太对啊，麻烦核对下沧澜市美术馆参观须知再发给我。',
      passedBody: '收到了，辛苦。',
    },
    {
      from: '李思楠 · 综合办',
      address: 'lisinan@hongyuan.com',
      subject: '请核对下差旅费报销单',
      preview: '销售部刚交上来一份差旅费报销单，财务那边催着走流程。',
      body: [
        '小林，销售部刚交上来一份差旅费报销单，财务那边催着走流程，邵姐让我找你核对下。你对照附件里的原始凭证清单核对一下，发我一份校对记录就好。',
      ],
      time: '10:02',
      replyBody: '思楠姐，校对记录见附件。',
      returnedBody: '嗯……核对记录好像不太对啊，麻烦再对照原始凭证清单仔细算一遍发给我。',
      passedBody: '收到了，不愧是小林，跟你父亲一样出色。',
    },
    {
      from: '邵祺 · 综合办',
      address: 'shaoqi@hongyuan.com',
      subject: '现在忙不，临时要派给你一项工作。',
      preview: '小林，我刚才收拾旧文件夹才想起来，老周前段时间离职前交给我一份内部须知。',
      body: ['小林，我刚才收拾旧文件夹才想起来，老周前段时间离职前交给我一份内部须知，非要让我交给新来的员工校对。我大概扫了一眼，这个稿子有蛮多错别字，你挑出来后按老样子发我一份校对记录吧。'],
      time: '10:18',
      replyBody: '邵姐，这份稿子的校对记录见附件。',
      returnedBody: '嗯……好像还有些问题，你再逐句通读一遍，把所有错别字都找齐了发我吧。',
      passedBody: '收到了，辛苦～',
    },
    {
      from: '陈俞 · 综合办',
      address: 'chenyu@hongyuan.com',
      subject: '急急急！新招主管背调材料复核',
      preview: '夏夏，人事部小吴今天请病假了，但老板急着给新招的仓储主管发录用通知。',
      body: [
        '夏夏，人事部小吴今天请病假了，但老板急着给新招的仓储主管发录用通知，就把背调复核交给我们部门了，但是……等会我要跟邵姐跑趟银行，你帮我核一遍不🙏',
        '等会请你喝奶茶！！',
      ],
      time: '10:36',
      replyBody: '背调核验记录见附件。',
      returnedBody: '感觉好像还有哪里不太对？',
      passedBody: '好家伙，这根本就是水里面注了个简历吧！谢谢你夏夏～',
    },
    {
      from: '许宁 · 销售部',
      address: 'xuning@hongyuan.com',
      subject: '【加急】标书附件脱敏',
      preview: '综合办老师好，销售部下午投标需要附上一份供货项目验收纪要。',
      body: ['综合办老师好，销售部下午投标需要附上一份咱们去年做过的《供货项目验收纪要》当业绩证明。档案室刚把内部原件扫出来，请老师进行脱敏处理。'],
      time: '10:54',
      replyBody: '脱敏版验收纪要处理好了，请查收。',
      returnedBody: '不行，还是有点问题。麻烦老师对照脱敏规范再过一遍。',
      passedBody: '辛苦老师啦',
    },
    {
      from: '邵祺 · 综合办',
      address: 'shaoqi@hongyuan.com',
      subject: '帮大家写个跨年贺词吧',
      preview: '小林，年底的年货礼盒最近准备装车了，我想往每个盒子里塞一张小卡片。',
      body: ['小林，我刚刚回来的时候听到，年底的年货礼盒最近准备装车了，我想往每个盒子里塞一张小卡片。往年这事都是行政随便应付的，总归不太好，今年我想交给你试试。'],
      replyBody: '邵姐，新年小卡片做好了，你看看怎么样。',
      returnedBody: '还是空着的呢。',
      passedBody: [
        '写得好呀，那我就发给印刷厂打样了。',
        '今天你第一天来，就给你派了这么多活……不过你做得都很好啊！思楠跟我说过你的父亲是那位有名的记者，但是我想我没有通过他才看到你。你本人的实力光彩照人。',
        '今天没有其他工作了，好好休息。',
      ].join('\n\n'),
    }
  ]
};

// Older saves can contain addresses inside names such as “邵祺 <旧邮箱>”.
const LEGACY_COMPANY_MAILBOXES = {
  'zhouning@yubao.test': MAIL_CONTENT.profile.address,
  'shaoqi@yubao.test': MAIL_CONTENT.tasks[0].address,
  'li-editor@yubao.test': MAIL_CONTENT.tasks[2].address,
};

function updateLegacyIdentity(text) {
  if (typeof text !== 'string') return text;
  return text.replace(/周宁/g, MAIL_CONTENT.profile.name)
    .replace(/编辑部|编辑组/g, '综合办')
    .replace(/\b[\w.-]+@yubao\.test\b/gi, (address) => {
      const key = address.toLowerCase();
      return LEGACY_COMPANY_MAILBOXES[key] ?? address.replace(/@yubao\.test$/i, '@hongyuan.com');
    })
    .replace(/\bzhouning\b/gi, MAIL_CONTENT.profile.address.split('@')[0]);
}

function hasSearchedMk() {
  return typeof desk !== 'undefined' && desk.mindflowDiscoveries?.includes('mk-search') === true;
}

function displayMkClue(text) {
  return hasSearchedMk() ? text : text.replace(/代号\s*MK/gi, '代号＊＊');
}
