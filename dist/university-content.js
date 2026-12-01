const JIHE_UNIVERSITY_PAGES = [
  {
    id: 'jihe', address: 'https://www.jihe.example', site: '济河大学',
    title: '济河大学官网', universityNav: '首页',
    description: '济河大学官方网站。查阅学校概况、校园新闻、通知公告与图书馆服务信息。',
    groups: [
      { title: '校园新闻', links: ['jihe-exhibit', 'jihe-anniversary'] },
      { title: '通知公告', links: ['jihe-visit', 'jihe-library-rules'] },
    ],
  },
  {
    id: 'jihe-about', address: 'https://www.jihe.example/about', site: '济河大学',
    title: '学校概况', universityNav: '学校概况',
    description: '济河大学校情介绍。',
    body: [
      '济河大学坐落于济河北岸。沿河而建的老校区保留着早期教学楼、礼堂和图书馆旧馆，现仍有教学、展览和校史研究在这里开展。',
      '学校设有人文学院、社会科学学院、理学院和工程学院。校史馆位于图书馆旧馆二层，馆藏包括历年毕业纪念册、校园地图和师生捐赠的手稿。',
    ],
  },
  {
    id: 'jihe-exhibit', address: 'https://www.jihe.example/news/library-exhibit', site: '济河大学',
    title: '校史馆推出馆藏特展「从旧书目到借阅卡」', category: '校园新闻',
    date: '2024-10-25', source: '校史馆',
    body: [
      '校史馆在图书馆旧馆二层推出馆藏特展「从旧书目到借阅卡」。展出的手编书目、借阅卡和馆员工作笔记，来自图书馆历年移交的档案。',
      '展览期间，校史馆在开放时段提供纸质导览。团体参观请提前向校史馆登记。',
    ],
  },
  {
    id: 'jihe-anniversary', address: 'https://www.jihe.example/news/anniversary', site: '济河大学',
    title: '校庆周将举办校园开放活动', category: '校园新闻',
    date: '2024-10-23', source: '校庆工作办公室',
    body: [
      '校庆周期间，学校将组织老校区导览、校友座谈及校史展览。返校校友可到校园服务台领取当日活动安排。',
      '校史馆设在图书馆旧馆。拟使用图书馆阅览服务的校友，请事先查阅现行入馆管理办法。',
    ],
    links: ['jihe-library-rules'],
  },
  {
    id: 'jihe-visit', address: 'https://www.jihe.example/notices/anniversary-visit', site: '济河大学',
    title: '关于校庆周校园参观与服务点安排的通知', category: '通知公告',
    date: '2024-10-24', source: '校庆工作办公室',
    body: [
      '校庆周期间，校园服务点设在北门内侧。返校校友及访客可在服务点领取导览地图，咨询活动场次及场地安排。',
      '教学楼在正常授课时段照常使用。参观人员请按照导览路线通行，并留意各场馆的开放和入场要求。',
    ],
  },
  {
    id: 'jihe-library', address: 'https://www.jihe.example/library', site: '济河大学图书馆',
    title: '图书馆', searchTitle: '济河大学图书馆', universityNav: '图书馆',
    description: '济河大学图书馆服务与规章制度。',
    body: [
      '图书馆为读者提供文献借阅、自习和馆藏咨询服务。借阅、归还及读者咨询请到一楼总服务台办理。',
      '师生、校友和校外读者入馆前，请查阅本馆规章制度。',
    ],
    links: ['jihe-library-rules'],
  },
  {
    id: 'jihe-library-rules', address: 'https://www.jihe.example/library/entry-policy', site: '济河大学图书馆',
    title: '济河大学图书馆入馆管理办法', category: '图书馆 · 规章制度',
    description: '济河大学图书馆现行入馆管理办法，2024 年 10 月 21 日修订。',
    date: '2024-10-21', dateLabel: '修订', source: '济河大学图书馆',
    body: [
      "第一条 为了维护广大读者的公共利益，保障读者在馆的财物安全，保持图书馆良好的环境和秩序，根据济河大学有关规章制度，结合图书馆实际工作情况，制定本管理办法。",
      "第二条 校内读者凭本人有效图书证入馆；校外读者按规定办理手续后入馆。",
      "第三条 济河大学校友凭校友总会发放的“校友卡”或毕业证（或复印件），并附上本人有效身份证件，可进入学校图书馆，在馆内阅览图书馆资源。",
      "第四条 注意防火安全，严禁在馆内任何地方吸烟。",
      "第五条 读者可携带非酒精类饮料（置于防溢出容器内）入馆，不可携带有气味食物、外卖盒餐等入馆。按照相关要求，在规定区域内食用或饮用，保持馆内整洁卫生，遵守垃圾分类要求。",
      "第六条 保持馆内安静，入馆将手持电话置于静音状态。",
      "第七条 举止文明礼貌，衣着整齐。",
      "第八条 读者应在图书馆每日闭馆前带走个人物品，严禁违规滞留在图书馆内。",
      "第九条 爱护书刊资料及一切公共财物，请勿涂抹、撕毁、私藏书刊。",
      "第十条 不得在馆内随意从事影响读者学习的活动，如采访、拍摄、发放问卷等。如有相关需求，请提前联系图书馆综合办公室。",
      "第十一条 自觉遵守图书馆各项规定，服从工作人员管理。",
      "第十二条 对违反上述规定者，将予以批评教育；情节严重者，图书馆有权视情况采取限制入馆等措施，报学校有关部门进行处理。",
      "第十三条 本办法由济河大学图书馆负责解释。",
    ],
  },
];
