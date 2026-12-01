// pages 中的游戏站点使用 { id, address, site, title, description, body: ['正文'], links: ['其他站点 id'] }。
// searches 使用 { keywords: ['完整搜索词'], results: ['对应站点 id'] }。
const GAME_BROWSER_CONTENT = {
  pages: JIHE_UNIVERSITY_PAGES,
  searches: [
    { keywords: ['济河大学', '济河大学官网', '济河大学 官网'], results: ['jihe'] },
    { keywords: ['济河大学图书馆', '济河大学 图书馆'], results: ['jihe-library'] },
    {
      keywords: ['济河大学图书馆入馆管理办法', '济河大学图书馆 入馆管理办法', '济河大学 图书馆 入馆管理办法'],
      results: ['jihe-library-rules'],
    },
  ],
};

const GAME_CHAT_SELF = { icon: '周', tint: 'blue', avatar: './assets/editor-avatar.webp' };

// id 是存档标识，handle 是可搜索的微聊号。alias 可补充昵称或旧称。
// addedByDefault: false 将账号放进可搜索的目录，玩家添加后才会出现在通讯录。
// 在会话的 replies 里添加 {when: ['完整来信', '别名'], messages: ['回信']}。
// 每条规则默认仅触发一次。需要重复回复时可加 once: false。
const GAME_CHAT_CONTENT = [
  {
    id: 'book', handle: 'chenyu', name: '陈俞', icon: '陈', tint: 'brown', avatar: './assets/chat-chen.webp',
    messages: [
      { time: '08:42', text: '上次你把书落在我包里了，我翻到扉页才看见你的名字。' },
      { time: '08:42', text: '中午我会经过编辑部。你要是不在，我就放前台。' },
    ],
    replies: [],
  },
  {
    id: 'maomi', handle: 'xukui', name: '许葵', icon: '许', tint: 'plum', avatar: './assets/chat-xu.webp',
    messages: [
      { time: '08:16', text: '豆包今天肯吃药了！我把药拌在罐头里，它没挑出来。你下班路上不用再买新的了。' },
      { time: '08:16', text: '猫碗洗好放回去了。它现在占着你那把椅子睡觉。' },
    ],
    replies: [],
  },
  {
    id: 'shaoqi', handle: 'shaoqi', name: '邵祺', icon: '邵', tint: 'blue', avatar: './assets/chat-shao.webp',
    alias: ['编辑部'], addedByDefault: false, messages: [], replies: [],
  },
];

// 动态依次展示。author 使用微聊联系人 id，当前角色用 self。
// id 用于保存点赞，同一条动态改文案时可以保留原 id。
const GAME_CHAT_MOMENTS = [
  { id: 'maomi-chair', author: 'maomi', time: '今天 08:20', text: '猫刚听见有人开罐头，立马从椅子上跳下来了。' },
  { id: 'chen-bookmark', author: 'book', time: '昨天 21:14', text: '旧书里掉出一张车票。想了半天，没想起来那趟车是去看谁。' },
];
