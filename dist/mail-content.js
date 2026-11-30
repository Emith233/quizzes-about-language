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
    error: '邮箱密码不对，再试一次。'
  },
  personal: [
    {
      id: 'maomi',
      from: '许葵',
      address: 'kui@letters.test',
      subject: '豆包今天肯吃药了',
      preview: '我把药拌在罐头里，它没挑出来。',
      body: [
        '我把药拌在罐头里，它没挑出来。你下班路上不用再买新的了。',
        '猫碗洗好放回去了。它现在占着你那把椅子睡觉。'
      ],
      time: '08:16'
    },
    {
      id: 'book',
      from: '陈俞',
      address: 'chenyu@letters.test',
      subject: '你的书在我这儿',
      preview: '上次你把书落在我包里了。',
      body: [
        '上次你把书落在我包里了，我翻到扉页才看见你的名字。',
        '中午我会经过编辑部。你要是不在，我就放前台。'
      ],
      time: '08:42'
    }
  ],
  tasks: [
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: '帮我校一下闭馆通知',
      preview: '馆里发来了工作单，和通知草稿一起附上了。',
      body: [
        '周宁，馆里刚把工作单发来，我和通知草稿一起附上了。',
        '你对着工作单过一遍，校好的稿子回给我就行。'
      ],
      time: '09:05',
      replyBody: '邵祺，闭馆通知校好了，见附件。\n\n周宁'
    },
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: '读书会的确认邮件',
      preview: '活动组等着发给报名的人，麻烦你先看一遍。',
      body: [
        '这封确认邮件要发给报过名的人。我把活动组的工作单也附在这儿了。',
        '按工作单核对一遍，改完直接回我附件。我收到就转给活动组。'
      ],
      time: '09:31',
      replyBody: '确认邮件改好了，附件里是校过的版本。\n\n周宁'
    },
    {
      from: '邵祺 · 编辑组',
      address: 'shaoqi@yubao.test',
      subject: '还有一份交通费报销说明',
      preview: '财务那边的工作单和草稿都在附件里。',
      body: [
        '周宁，财务组要把这份说明发给参加外勤的同事。工作单和草稿都在附件里。',
        '有劳你再核一遍，改好的说明回给我。'
      ],
      time: '10:02',
      replyBody: '邵祺，附件是校过的交通费报销说明。谢谢。\n\n周宁'
    }
  ]
};
