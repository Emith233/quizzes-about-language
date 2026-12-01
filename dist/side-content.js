// 网址、页面链接和搜索词由这一处配置。搜索词只会返回明确列出的页面。
const GAME_BROWSER_CONTENT = {
  shortcuts: ['bulletin', 'library', 'editorial'],
  pages: [
    {
      id: 'bulletin', address: 'yubao.test/', site: '屿报', title: '屿报 · 编辑部',
      description: '屿报发行及编辑部联系资料。', icon: '屿',
      body: ['《屿报》每周出刊。馆务、社区活动及校对来信，由编辑部收转。'],
      links: ['library', 'editorial'],
    },
    {
      id: 'library', address: 'library.yubao.test/', site: '图书馆', title: '图书馆 · 读者服务',
      description: '查阅馆内设施及读者服务信息。', icon: '馆',
      body: ['读者服务台在一楼大厅。初次到馆的读者，可以到服务台咨询借阅手续。', '馆内公告更新后，将同步贴在入口公告栏。'],
      links: ['bulletin'],
    },
    {
      id: 'editorial', address: 'desk.yubao.test/', site: '编辑部', title: '编辑部 · 收件登记',
      description: '稿件、勘误与读者来信的投递须知。', icon: '编',
      body: ['请在邮件主题写明稿件名称，来信中说明发现问题的位置。', '稿件的定稿、刊发及补发通知，以编辑部发送的工作邮件为准。'],
      links: ['bulletin'],
    },
  ],
  searches: [
    { keywords: ['屿报', '屿报编辑部'], results: ['bulletin', 'editorial'] },
    { keywords: ['图书馆', '读者服务'], results: ['library'] },
    { keywords: ['编辑部', '找错', '校对', '来信'], results: ['editorial', 'bulletin'] },
  ],
};

// 在会话的 replies 里添加 {when: ['完整来信', '别名'], messages: ['回信']}。
// 每条规则默认仅触发一次。需要重复回复时可加 once: false。
const GAME_CHAT_CONTENT = [
  {
    id: 'book', name: '陈俞', icon: '陈', tint: 'brown',
    messages: [
      { time: '08:42', text: '上次你把书落在我包里了，我翻到扉页才看见你的名字。' },
      { time: '08:42', text: '中午我会经过编辑部。你要是不在，我就放前台。' },
    ],
    replies: [],
  },
  {
    id: 'maomi', name: '许葵', icon: '许', tint: 'plum',
    messages: [
      { time: '08:16', text: '豆包今天肯吃药了！我把药拌在罐头里，它没挑出来。你下班路上不用再买新的了。' },
      { time: '08:16', text: '猫碗洗好放回去了。它现在占着你那把椅子睡觉。' },
    ],
    replies: [],
  },
];
