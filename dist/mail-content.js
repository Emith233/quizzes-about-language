const MAIL_CONTENT = {
  profile: {
    name: '周宁',
    address: 'zhouning@yubao.test'
  },
  computer: {
    password: '0726',
    noteTitle: '交接便签',
    noteLines: [
      '周宁，新配的钥匙拿到了吧？交接簿上记的是 7 月 26 日。',
      '开机密码还用你领钥匙那天，月和日各写两位。'
    ],
    error: '密码不对，再试一次。'
  },
  mailbox: {
    password: '0317',
    noteTitle: '给自己',
    noteLines: [
      '3 月 17 日接豆包回家。猫包还在玄关柜里。',
      '邮箱密码就记这天，月和日各两位。',
      '邮箱：zhouning@yubao.test'
    ],
    error: '邮箱账号或密码不对，再试一次。'
  },
  personal: [],
  // 自写邮件匹配 { to, subject, body, reply }；默认无剧情回信。
  // reply 使用 { from, address, subject, body: ['正文段落'], folder: 'work' 或 'personal' }。
  storyReplies: [],
  tasks: [
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: "帮我校对下这个图书馆的通告",
      preview: "小林，这封济河大学图书馆的通告就交给你校对了。按之前老样子，把通告不合规矩的内容找出来，然后发我一份校对记录就好。",
      body: ["小林，这封济河大学图书馆的通告就交给你校对了。按之前老样子，把通告不合规矩的内容找出来，然后发我一份校对记录就好。"],
      time: "09:05",
      replyBody: "邵姐，校对记录见附件。",
      returnedBody: "嗯……校对记录好像不太对啊，麻烦核对下济河大学图书馆入馆管理办法再发给我。",
      passedBody: "收到了，辛苦。另外还有个文稿需要你处理下，我另行发你。",
    },
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: '读书会的确认邮件',
      preview: '活动组等着发给报名的人，麻烦你先看一遍。',
      body: [
        '这封确认邮件要发给报过名的人。活动组的执行方案也附上了。',
        '请照方案标出不符的地方，回信附上校对记录。'
      ],
      time: '09:31',
      replyBody: '确认邮件已核对，校对记录见附件。\n\n周宁'
    },
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: '还有一份交通费报销说明',
      preview: '财务的报销办法和说明原稿都在附件里。',
      body: [
        '周宁，财务组要把这份说明发给参加外勤的同事。报销办法和说明原稿都在附件里。',
        '请照办法标出说明里不对的地方，回我校对记录。'
      ],
      time: '10:02',
      replyBody: '邵祺，附件是交通费报销说明的校对记录。\n\n周宁'
    }
  ]
};
