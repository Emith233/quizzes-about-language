// pages 中的游戏站点使用 { id, address, site, title, description, body: ['正文'], links: ['其他站点 id'] }。
// searches 使用 { keywords: ['完整搜索词'], results: ['对应站点 id'] }。
const GAME_BROWSER_CONTENT = { pages: [], searches: [] };

const GAME_CHAT_SELF = { icon: '周', tint: 'blue', avatar: './assets/editor-avatar.webp' };

// 在会话的 replies 里添加 {when: ['完整来信', '别名'], messages: ['回信']}。
// 每条规则默认仅触发一次。需要重复回复时可加 once: false。
const GAME_CHAT_CONTENT = [
  {
    id: 'book', name: '陈俞', icon: '陈', tint: 'brown', avatar: './assets/chat-chen.webp',
    messages: [
      { time: '08:42', text: '上次你把书落在我包里了，我翻到扉页才看见你的名字。' },
      { time: '08:42', text: '中午我会经过编辑部。你要是不在，我就放前台。' },
    ],
    replies: [],
  },
  {
    id: 'maomi', name: '许葵', icon: '许', tint: 'plum', avatar: './assets/chat-xu.webp',
    messages: [
      { time: '08:16', text: '豆包今天肯吃药了！我把药拌在罐头里，它没挑出来。你下班路上不用再买新的了。' },
      { time: '08:16', text: '猫碗洗好放回去了。它现在占着你那把椅子睡觉。' },
    ],
    replies: [],
  },
];
