/* ================================================================
 * data.js — 首页 mock 数据（文案与数字对照原型图 齐鲁拾遗3.jpg / 手机版1.jpg）
 * ================================================================ */
(function () {
  'use strict';

  /* 七大分类（顺序即展示顺序） */
  const CATEGORIES = [
    { key: 'festival', name: '岁时礼俗', desc: '庙会·年俗·人生礼仪', icon: 'lantern', img: 'assets/img/categories/cat-festival.jpeg' },
    { key: 'food', name: '老家味道', desc: '小吃·食俗·老字号', icon: 'bowl', img: 'assets/img/categories/cat-food.jpeg' },
    { key: 'street', name: '街头巷尾', desc: '老街·古村·地名溯源', icon: 'street', img: 'assets/img/categories/cat-street.jpeg' },
    { key: 'dialect', name: '齐鲁乡音', desc: '方言·童谣·号子', icon: 'dialect', img: 'assets/img/categories/cat-dialect.jpeg' },
    { key: 'legend', name: '信仰传说', desc: '民间信仰·神话·传说', icon: 'legend', img: 'assets/img/categories/cat-legend.jpeg' },
    { key: 'memory', name: '故园记忆', desc: '红色印记·村落变迁·老墙故事', icon: 'memory', img: 'assets/img/categories/cat-memory.jpeg' },
    { key: 'innovation', name: '文化两创', desc: 'AI影像·故事新编·创意策划', icon: 'innovation', img: 'assets/img/categories/cat-innovation.jpeg' },
  ];

  /* 平台数据（右栏 3×2） */
  const PLATFORM_STATS = [
    { icon: 'book', value: '1,280', label: '文化条目' },
    { icon: 'city', value: '16', label: '已点亮地市' },
    { icon: 'users', value: '3,568', label: '学生参与' },
    { icon: 'layers', value: '42', label: '共建课程' },
    { icon: 'teacher', value: '136', label: '教师策展' },
    { icon: 'eye', value: '8,920', label: '累计浏览' },
  ];

  /* 最新动态 */
  const NEWS = [
    { text: '“齐鲁拾遗”平台正式上线', date: '2026-09-01', tone: 'primary' },
    { text: '泰山民间传说专题征集活动开始', date: '2026-08-28', tone: 'cinnabar' },
    { text: 'AI方言助手内测版发布', date: '2026-08-20', tone: 'jade' },
    { text: '2026年优秀学生作品展', date: '2026-08-15', tone: 'primary' },
    { text: '与山东省博物馆达成合作意向', date: '2026-08-10', tone: 'ochre' },
  ];

  /* 精选条目（底部卡片流） */
  const ENTRIES = [
    {
      title: '济南的趵突泉庙会', cat: 'festival', catName: '岁时礼俗',
      img: 'assets/img/entries/entry-jinan-fair.jpeg',
      author: '王同学', course: '齐鲁历史与文化', views: '1.2k', likes: 86,
      avatar: 'assets/img/extras/student-avatar-1.jpeg',
      loc: '山东 · 济南',
    },
    {
      title: '临沂糁汤的家乡味', cat: 'food', catName: '老家味道',
      img: 'assets/img/entries/entry-linyi-satang.jpeg',
      author: '李同学', course: '人工智能与未来', views: '856', likes: 42,
      avatar: 'assets/img/extras/student-avatar-2.jpeg',
      loc: '山东 · 临沂',
    },
    {
      title: '青岛老街的百年记忆', cat: 'street', catName: '街头巷尾',
      img: 'assets/img/entries/entry-qingdao-street.jpeg',
      author: '张同学', course: '齐鲁历史与文化', views: '2.1k', likes: 128,
      avatar: 'assets/img/extras/student-avatar-3.jpeg',
      loc: '山东 · 青岛',
    },
    {
      title: '渔民号子：黄海的回声', cat: 'dialect', catName: '齐鲁乡音',
      img: 'assets/img/entries/entry-fishermen.jpeg',
      author: '陈同学', course: '通识课程', views: '632', likes: 39,
      avatar: 'assets/img/extras/student-avatar-4.jpeg',
      loc: '山东 · 日照',
    },
    {
      title: '泰山奶奶的传说', cat: 'legend', catName: '信仰传说',
      img: 'assets/img/entries/entry-taishan-goddess.jpeg',
      author: '刘同学', course: '齐鲁历史与文化', views: '1.6k', likes: 97,
      avatar: 'assets/img/extras/student-avatar-5.jpeg',
      loc: '山东 · 泰安',
    },
    {
      title: '我的故乡：沂蒙山村', cat: 'memory', catName: '故园记忆',
      img: 'assets/img/entries/entry-yimeng-village.jpeg',
      author: '赵同学', course: '社会实践', views: '924', likes: 61,
      avatar: 'assets/img/extras/student-avatar-6.jpeg',
      loc: '山东 · 临沂',
    },
  ];

  /* 底部分区 Tab（桌面） */
  const ENTRY_TABS = ['精选条目', '最新发布', '学生佳作', '教师策展', '热门推荐'];

  /* 底部分区 Tab（移动原型 手机版1.jpg，标签序列不同） */
  const MOBILE_ENTRY_TABS = ['精选条目', '最新发布', '最受欢迎', '学生佳作', '教师策展'];

  /* 移动端首页条目卡（对照手机版1.jpg，作者为机构/自媒体名） */
  const MOBILE_ENTRIES = [
    {
      title: '济南的花灯与庙会', cat: 'festival', catName: '岁时礼俗',
      img: 'assets/img/extras/lantern-lion.jpeg',
      author: '齐鲁民俗研究社', views: '1.2k', likes: 86,
      avatar: 'assets/img/extras/student-avatar-1.jpeg',
    },
    {
      title: '临沂煎饼的家乡味', cat: 'food', catName: '老家味道',
      img: 'assets/img/entries/entry-linyi-satang.jpeg',
      author: '山村味道', views: '856', likes: 42,
      avatar: 'assets/img/extras/student-avatar-2.jpeg',
    },
    {
      title: '青岛老街的百年记忆', cat: 'street', catName: '街头巷尾',
      img: 'assets/img/entries/entry-qingdao-street.jpeg',
      author: '海风与城', views: '2.1k', likes: 128,
      avatar: 'assets/img/extras/student-avatar-3.jpeg',
    },
  ];

  /* 头像字牌配色（按姓名稳定取色） */
  const AVATAR_TONES = ['#2f6d96', '#358a7a', '#b98a48', '#c8402f', '#7a5ca8', '#4d88ae', '#a93226', '#2a6f62'];
  function avatarTone(name) {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return AVATAR_TONES[h % AVATAR_TONES.length];
  }

  /* 地图各地市条目数量（驱动气泡大小，总量约 1280） */
  const CITY_COUNTS = {
    济南市: 186, 青岛市: 152, 淄博市: 88, 枣庄市: 54, 东营市: 47,
    烟台市: 118, 潍坊市: 96, 济宁市: 92, 泰安市: 84, 威海市: 63,
    日照市: 58, 临沂市: 97, 德州市: 61, 聊城市: 59, 滨州市: 52, 菏泽市: 73,
  };

  /* 地图重点标注（朱砂星标，对应原型中的地标插图位） */
  const CITY_LANDMARKS = [
    { city: '济南市', name: '趵突泉庙会' },
    { city: '泰安市', name: '泰山石敢当' },
    { city: '青岛市', name: '老城老街' },
    { city: '济宁市', name: '孔庙礼乐' },
    { city: '临沂市', name: '沂蒙山村' },
  ];

  /* 文化地图点景插画（对照手机版2 原型：透明 PNG 由 build-cutouts.mjs 预抠白，file:// 直开也不回退蓝点；
   * 无 dx/dy —— 点景一律对准本市质心正中央，市名由 scatter 标签显示；jpeg 母版留在 extras/。
   * labelPos 分档覆盖标签方向（缺省 bottom）：泰安南邻济宁、北接济南，bottom/top 文字都会压邻市图标，
   * 桌面右移、移动左移是四方向碰撞求解的唯一零碰撞解，见 _tools/probe-label-solver 模型） */
  const MAP_LANDMARKS = [
    { city: '济南市', img: 'assets/img/extras/cutouts/landmark-pavilion.png' },
    { city: '淄博市', img: 'assets/img/extras/cutouts/landmark-pagoda.png' },
    { city: '潍坊市', img: 'assets/img/extras/cutouts/landmark-statue.png' },
    { city: '烟台市', img: 'assets/img/extras/cutouts/landmark-lighthouse.png' },
    { city: '青岛市', img: 'assets/img/extras/cutouts/landmark-red-pavilion.png' },
    { city: '泰安市', img: 'assets/img/extras/cutouts/landmark-monument.png', labelPos: { desk: 'right', mobile: 'left' } },
    { city: '济宁市', img: 'assets/img/extras/cutouts/landmark-temple.png' },
  ];

  /* 首页地图点景（对照 齐鲁拾遗3.jpg / 手机版1.jpg：更大更密的内嵌插画，一律居中于本市质心）
   * desk=true 仅桌面渲染（天际线/山门），desk=false 仅移动渲染（亭/陶罐/灯塔/石碑/牡丹），缺省两级都渲染；
   * size/sizeMobile 为个别点景的分档尺寸覆盖，无则回退系列值；
   * labelPos 分档覆盖市名标签方向（缺省 bottom），由四方向碰撞求解给出零碰撞分配：
   * 桌面济南 top、泰安 right；移动滨州/烟台 top、泰安 left（移动 10 点景密度极限，济南 bottom 压泰安图标的
   * 1 处残余无零碰撞解，属固有极限） */
  const HOME_LANDMARKS = [
    { city: '济南市', name: '泉城大殿', img: 'assets/img/extras/cutouts/landmark-hall.png', labelPos: { desk: 'top', mobile: 'bottom' } },
    { city: '烟台市', name: '滨海天际线', img: 'assets/img/extras/cutouts/landmark-skyline.png', desk: true },
    { city: '青岛市', name: '海上红阁', img: 'assets/img/extras/cutouts/landmark-red-pavilion.png' },
    { city: '泰安市', name: '泰山古寺', img: 'assets/img/extras/cutouts/landmark-temple.png', desk: true, labelPos: { desk: 'right' } },
    { city: '济宁市', name: '先贤石像', img: 'assets/img/extras/cutouts/landmark-statue.png' },
    { city: '临沂市', name: '沂蒙院落', img: 'assets/img/extras/cutouts/landmark-courtyard.png', size: 50, sizeMobile: 19 },
    { city: '日照市', name: '胶东石屋', img: 'assets/img/extras/cutouts/landmark-village.png', size: 50, sizeMobile: 19 },
    { city: '滨州市', name: '河畔小亭', img: 'assets/img/extras/cutouts/landmark-pavilion.png', desk: false, labelPos: { mobile: 'top' } },
    { city: '淄博市', name: '龙山黑陶', img: 'assets/img/extras/cutouts/landmark-pottery.png', desk: false },
    { city: '烟台市', name: '烟台灯塔', img: 'assets/img/extras/cutouts/landmark-lighthouse.png', desk: false, labelPos: { mobile: 'top' } },
    { city: '泰安市', name: '五岳独尊', img: 'assets/img/extras/cutouts/landmark-monument.png', desk: false, labelPos: { mobile: 'left' } },
    { city: '菏泽市', name: '曹州牡丹', img: 'assets/img/extras/cutouts/landmark-peony.png', desk: false },
  ];

  /* ================ 条目详情（济南趵突泉庙会，对照原型 齐鲁拾遗4.jpg） ================ */
  const ENTRY_DETAIL = {
    title: '济南趵突泉庙会',
    seal: '民俗',
    subtitle: '泉水映古城 · 烟火聚人间',
    cover: 'assets/img/extras/entry-hero-fair-wide.jpeg',
    intro: '一场延续数百年的泉城之约，融合信仰、商贸与民俗，是济南人记忆中最热闹的年味。',
    tags: [
      { text: '民俗文化', tone: '' },
      { text: '节庆习俗', tone: '' },
      { text: '济南', tone: 'jade' },
      { text: '国家级非物质文化遗产', tone: 'ochre' },
    ],
    favCount: '1.2k',
    author: { name: '王同学', org: '山东大学 历史文化学院', avatar: 'assets/img/extras/student-avatar-1.jpeg' },
    course: '《齐鲁历史与文化》',
    publishDate: '2024-02-10',
    quote: '泉涌千年，庙会人间烟火。',
    quoteFrom: '济南民谚',
    quoteImg: 'assets/img/extras/ink-pavilion-quote.jpeg',
    streetMap: 'assets/img/extras/street-map-baotu.jpeg',
    summary: '济南趵突泉庙会是流传于山东济南地区的重要传统民俗活动，通常在农历正月期间举行，依托趵突泉景区及周边区域，融合了祈福纳祥、商贸集市、民间艺术、地方美食等多种元素，是泉城人民辞旧迎新、祈求安康的重要节庆活动。庙会历史悠久，可追溯至明清时期，现已成为济南城市文化名片和国家级非物质文化遗产代表性项目。',
    fieldNote: '2024年2月，正值农历正月十六，我们小组前往趵突泉景区进行田野调查。当天人流如织，泉边搭起传统戏台，有吕剧、杂技、舞狮等表演；泉畔的非遗市集上，糖画、面塑、剪纸、鲁绣等传统手工艺摊位吸引了众多游客。我们采访了多位济南市民和摊主，记录了他们关于庙会的记忆与期待。',
    media: [
      { type: 'video', duration: '03:24', title: '2024年趵突泉庙会现场视频', author: '王同学', date: '2024-02-10', img: 'assets/img/entries/entry-jinan-fair.jpeg' },
      { type: 'image', title: '庙会舞狮表演', author: '王同学', date: '2024-02-10', img: 'assets/img/categories/cat-festival.jpeg' },
      { type: 'image', title: '非遗手工艺集市', author: '李同学', date: '2024-02-10', img: 'assets/img/categories/cat-street.jpeg' },
      { type: 'image', title: '20世纪80年代的趵突泉庙会', author: '济南市档案馆 · 1986', date: '', img: 'assets/img/categories/cat-memory.jpeg', vintage: true },
    ],
    aiSummary: '济南趵突泉庙会是以趵突泉为核心的传统民俗节庆，形成于明清，融合了祭祀祈福、民间艺术、商贸集市与地方饮食等多元文化内容，体现了济南“泉城”特色与市民生活智慧，是研究山东地区民俗、商业文化与信仰习俗的重要窗口。',
    location: { name: '趵突泉景区', address: '山东省济南市历下区趵突泉南路1号', img: 'assets/img/extras/spring-baotu.jpeg' },
    comments: [
      { name: '山海行者', date: '2024-02-16', text: '小时候跟着爷爷去逛庙会的记忆又回来了！泉水、糖葫芦、戏台子，都是满满的年味。', likes: 56, avatar: 'assets/img/extras/student-avatar-2.jpeg' },
      { name: '泉城小记', date: '2024-02-17', text: '补充一点：庙会期间还有放河灯的习俗，傍晚飘在泉水上特别好看。', likes: 32, avatar: 'assets/img/extras/student-avatar-3.jpeg' },
      { name: '非遗研究者', date: '2024-02-20', text: '田野记录很扎实，建议后续补充摊主访谈的口述史原文，资料价值会更高。', likes: 18, avatar: 'assets/img/extras/dialect-elder.jpeg' },
    ],
    commentTotal: 12,
    citations: {
      title: '济南趵突泉庙会',
      standard: '王同学. 济南趵突泉庙会 [EB/OL]. 齐鲁拾遗, 2024-02-10. https://www.qilusy.cn/item/1087',
      apa: 'Wang, T. (2024). 济南趵突泉庙会 [Online]. 齐鲁拾遗. Retrieved from https://www.qilusy.cn/item/1087',
    },
    teacherReview: {
      name: '李教授', org: '山东大学 历史文化学院', date: '2024-02-15',
      avatar: 'assets/img/extras/teacher-avatar.jpeg',
      text: '该条目资料翔实、图文并茂，既有实地调研的第一手记录，又能结合历史文献进行梳理，较好地展现了趵突泉庙会的文化内涵与当代价值。建议在后续研究中，进一步关注庙会的当代传承与文旅融合发展。',
    },
    graph: [
      { name: '泉城文化', sub: '地域文化', icon: 'leaf', img: 'assets/img/extras/spring-daming.jpeg' },
      { name: '趵突泉', sub: '地理景观', icon: 'map-pin', img: 'assets/img/extras/spring-baotu.jpeg' },
      { name: '民间信仰', sub: '文化主题', icon: 'legend', img: 'assets/img/extras/taishan-stone.jpeg' },
      { name: '吕剧', sub: '相关艺术', icon: 'book', img: 'assets/img/extras/lantern-lion.jpeg' },
      { name: '济南传统美食', sub: '相关条目', icon: 'bowl', img: 'assets/img/extras/pancake.jpeg' },
    ],
    related: [
      { title: '大明湖庙会', loc: '济南 · 民俗', img: 'assets/img/categories/cat-festival.jpeg' },
      { title: '济宁运河文化', loc: '济宁 · 文化遗产', img: 'assets/img/entries/entry-fishermen.jpeg' },
      { title: '泰山奶奶的传说', loc: '泰安 · 民间信仰', img: 'assets/img/entries/entry-taishan-goddess.jpeg' },
      { title: '鲁菜饮食文化', loc: '山东 · 生活文化', img: 'assets/img/entries/entry-linyi-satang.jpeg' },
    ],
  };

  /* ================ 文化地图页（对照原型 手机版2.jpg） ================ */
  const IMG = {
    fair: 'assets/img/entries/entry-jinan-fair.jpeg',
    qingdao: 'assets/img/entries/entry-qingdao-street.jpeg',
    fishermen: 'assets/img/entries/entry-fishermen.jpeg',
    taishan: 'assets/img/entries/entry-taishan-goddess.jpeg',
    yimeng: 'assets/img/entries/entry-yimeng-village.jpeg',
    festival: 'assets/img/categories/cat-festival.jpeg',
    food: 'assets/img/categories/cat-food.jpeg',
    street: 'assets/img/categories/cat-street.jpeg',
    dialect: 'assets/img/categories/cat-dialect.jpeg',
    legend: 'assets/img/categories/cat-legend.jpeg',
    memory: 'assets/img/categories/cat-memory.jpeg',
    innovation: 'assets/img/categories/cat-innovation.jpeg',
    // 地图页实景素材（extras 泉水四景 + 济南地标批次，对照手机版2 原型）
    baotu: 'assets/img/extras/spring-baotu.jpeg',
    daming: 'assets/img/extras/spring-daming.jpeg',
    heihu: 'assets/img/extras/spring-heihu.jpeg',
    wulong: 'assets/img/extras/spring-wulong.jpeg',
    jiefangge: 'assets/img/extras/jinan-jiefangge.jpeg',
    qianfoshan: 'assets/img/extras/jinan-qianfoshan.jpeg',
    lingyansi: 'assets/img/extras/jinan-lingyansi.jpeg',
  };

  /* 16 地市档案：标语 / 简介 / 四项指标（济南数字对照原型 2,348 / 168 / 326 / 892） */
  const CITY_PROFILES = [
    { name: '济南市', slogan: '泉城济南 · 泉涌千年', cover: IMG.baotu,
      desc: '济南，因泉而名，素有“泉城”之称。这里山泉相济，人文荟萃，既有趵突泉、千佛山、大明湖等自然人文胜景，也孕育了丰富的非物质文化遗产和深厚的齐鲁文化底蕴。',
      stats: { entries: 2348, heritage: 168, villages: 326, students: 892 } },
    { name: '青岛市', slogan: '红瓦绿树 · 碧海蓝天', cover: IMG.qingdao,
      desc: '青岛依山傍海、中西合璧，栈桥回澜阁与八大关洋楼相映，啤酒文化、海洋民俗与老街巷弄共同构成鲜活的城市记忆。',
      stats: { entries: 1876, heritage: 142, villages: 268, students: 754 } },
    { name: '烟台市', slogan: '仙境海岸 · 鲜美烟台', cover: IMG.fishermen,
      desc: '烟台山海相拥、岛湾相映，蓬莱仙话、海防古堡与渔家饮食文化绵延千年，是北方海洋民俗的重要承载地。',
      stats: { entries: 1420, heritage: 96, villages: 214, students: 610 } },
    { name: '潍坊市', slogan: '风筝故里 · 金石潍坊', cover: IMG.legend,
      desc: '潍坊是世界风筝都与中国画都，杨家埠木版年画、高密扑灰年画与风筝扎制技艺共同托起民俗艺术的重镇。',
      stats: { entries: 1186, heritage: 108, villages: 196, students: 548 } },
    { name: '临沂市', slogan: '沂蒙老区 · 山水临沂', cover: IMG.yimeng,
      desc: '临沂是沂蒙精神发源地，崮地貌奇观、红色村落与柳琴戏、木旋玩具等非遗共同绘出山乡文化图景。',
      stats: { entries: 1142, heritage: 88, villages: 242, students: 526 } },
    { name: '济宁市', slogan: '孔孟之乡 · 运河之都', cover: IMG.street,
      desc: '济宁是孔子、孟子故里，京杭运河穿城而过，儒家礼乐、运河码头与水浒文化在此交相辉映。',
      stats: { entries: 1084, heritage: 112, villages: 178, students: 498 } },
    { name: '淄博市', slogan: '齐风陶韵 · 琉璃之乡', cover: IMG.innovation,
      desc: '淄博是齐文化发祥地与古代足球起源地，陶瓷琉璃烧制技艺薪火相传，周村商埠、聊斋故里诉说着千年工商文脉。',
      stats: { entries: 968, heritage: 74, villages: 152, students: 432 } },
    { name: '泰安市', slogan: '五岳独尊 · 国泰民安', cover: IMG.taishan,
      desc: '泰安因泰山而兴，历代封禅祭祀留下厚重遗产，泰山石敢当信仰与东岳庙会民俗至今深入民间。',
      stats: { entries: 906, heritage: 82, villages: 136, students: 418 } },
    { name: '菏泽市', slogan: '牡丹之都 · 好汉之乡', cover: IMG.festival,
      desc: '菏泽牡丹甲天下，水浒好汉城、堌堆遗址与山东梆子、面塑非遗，共同绽放鲁西南的豪迈与芬芳。',
      stats: { entries: 824, heritage: 66, villages: 148, students: 372 } },
    { name: '威海市', slogan: '千里山海 · 精致威海', cover: IMG.qingdao,
      desc: '威海三面环海，刘公岛见证近代海防历史，海草房、渔灯节与胶东花饽饽承载着浓郁的渔家风情。',
      stats: { entries: 742, heritage: 58, villages: 96, students: 356 } },
    { name: '德州市', slogan: '九达天衢 · 神京门户', cover: IMG.dialect,
      desc: '德州因运河而兴，苏禄王墓、董子读书台与黑陶、扒鸡制作技艺，彰显交通要冲的多元文化积淀。',
      stats: { entries: 688, heritage: 52, villages: 118, students: 302 } },
    { name: '聊城市', slogan: '江北水城 · 运河聊城', cover: IMG.festival,
      desc: '聊城东昌湖环抱古城，光岳楼、山陕会馆伫立运河两岸，葫芦雕刻、东昌木版年画延续着水城匠心。',
      stats: { entries: 664, heritage: 54, villages: 106, students: 296 } },
    { name: '日照市', slogan: '日出初光 · 滨海日照', cover: IMG.food,
      desc: '日照之名取自“日出初光先照”，两城河口、东夷小镇与绿茶非遗勾勒出滨海先民的生活长卷。',
      stats: { entries: 612, heritage: 44, villages: 86, students: 268 } },
    { name: '枣庄市', slogan: '运河古城 · 英雄故里', cover: IMG.memory,
      desc: '枣庄坐拥台儿庄古城与京杭运河遗产，铁道游击队的红色记忆与鲁南民俗在这里交织传承。',
      stats: { entries: 566, heritage: 42, villages: 88, students: 238 } },
    { name: '滨州市', slogan: '渤海之滨 · 黄河之洲', cover: IMG.memory,
      desc: '滨州地处黄河三角洲腹地，孙子兵法城、魏氏庄园与吕剧、剪纸艺术展现了兵学文化与乡土智慧。',
      stats: { entries: 548, heritage: 38, villages: 92, students: 244 } },
    { name: '东营市', slogan: '黄河入海 · 湿地之城', cover: IMG.innovation,
      desc: '东营是黄河入海的地方，河海交汇孕育了共和国最年轻的湿地生态系统，也沉淀了独特的黄河口移民与油田文化。',
      stats: { entries: 486, heritage: 32, villages: 74, students: 216 } },
  ];

  /* 济南辖区（原型 6 区横滑卡） */
  const JINAN_DISTRICTS = [
    { name: '历下区', count: 482, img: IMG.baotu },
    { name: '市中区', count: 320, img: IMG.jiefangge },
    { name: '槐荫区', count: 226, img: IMG.wulong },
    { name: '天桥区', count: 198, img: IMG.daming },
    { name: '历城区', count: 412, img: IMG.qianfoshan },
    { name: '长清区', count: 176, img: IMG.lingyansi },
  ];

  /* 精选内容大卡 */
  const MAP_FEATURED = {
    title: '趵突泉的传说',
    tags: ['民间传说', '口述史'],
    desc: '泉涌千年，讲述着济南人与泉水的不解之缘。',
    org: '泉城文化研究社',
    views: '12.8k',
    likes: 286,
    img: IMG.baotu,
  };

  /* 附近的文化条目榜 */
  const MAP_NEARBY = [
    { rank: 1, title: '黑虎泉打水习俗', cat: '民俗文化', views: '9.6k', img: IMG.heihu },
    { rank: 2, title: '大明湖的历史记忆', cat: '历史建筑', views: '8.2k', img: IMG.daming },
    { rank: 3, title: '千佛山文化景观', cat: '自然景观', views: '6.8k', img: IMG.qianfoshan },
  ];

  /* ================ 文化条目列表（对照原型 手机版3.jpg，共 10 条） ================ */
  const ENTRY_LIST = [
    {
      title: '济南的趵突泉庙会', cat: 'festival', catName: '岁时礼俗',
      province: '山东省', city: '济南市', img: IMG.fair,
      desc: '趵突泉庙会是济南历史最悠久的民俗活动之一，集游赏、贸易、民俗表演于一体，承载着老济南人的集体记忆……',
      author: '王同学', org: '山东大学历史文化系', views: '1.2k', likes: 286, continuations: 112,
    },
    {
      title: '临沂糁汤：一碗暖了千年的滋味', cat: 'food', catName: '老家味道',
      province: '山东省', city: '临沂市', img: IMG.food,
      desc: '临沂糁汤以牛羊肉为主料，配以多种香料，清晨一碗热糁汤，是临沂人最地道的生活味道……',
      author: '李同学', org: '临沂大学旅游学院', views: '856', likes: 320, continuations: 98,
    },
    {
      title: '青岛八大关：万国建筑的百年回响', cat: 'street', catName: '街头巷尾',
      province: '山东省', city: '青岛市', img: IMG.qingdao,
      desc: '八大关汇聚多国建筑风格，见证了青岛的百年历史变迁……漫步其间，仿佛走在一部流动的近代史里……',
      author: '张同学', org: '中国海洋大学', views: '2.1k', likes: 412, continuations: 156,
    },
    {
      title: '济宁方言：一声“俺”里的齐鲁情', cat: 'dialect', catName: '齐鲁乡音',
      province: '山东省', city: '济宁市', img: 'assets/img/extras/dialect-elder.jpeg',
      desc: '济宁方言质朴豪爽，充满生活气息。“俺”“您”等独特的表达方式，承载着鲁南人的性格与情感……',
      author: '刘老师', org: '济宁学院', views: '638', likes: 195, continuations: 74,
    },
    {
      title: '我的故乡：沂蒙山村', cat: 'memory', catName: '故园记忆',
      province: '山东省', city: '临沂市', img: IMG.yimeng,
      desc: '这里青山环抱，石屋古朴，记录着几代人的生活记忆。村里的老槐树、石碾、土屋，是我心中永远的故乡……',
      author: '赵同学', org: '社会投稿', views: '924', likes: 278, continuations: 91,
    },
    {
      title: '泰山奶奶的传说', cat: 'legend', catName: '信仰传说',
      province: '山东省', city: '泰安市', img: IMG.taishan,
      desc: '碧霞元君（泰山奶奶）信仰绵延千年，登山祈福的香客与山间庙宇，共同织就泰山民间信仰的长卷……',
      author: '孙同学', org: '山东农业大学', views: '1.6k', likes: 356, continuations: 128,
    },
    {
      title: '渔民号子：黄海的回声', cat: 'dialect', catName: '齐鲁乡音',
      province: '山东省', city: '日照市', img: IMG.fishermen,
      desc: '起帆、收网、闯海，一代代渔民在风浪里喊出的号子，是黄海渔民与大海搏击的生命之歌……',
      author: '陈同学', org: '曲阜师范大学', views: '632', likes: 188, continuations: 67,
    },
    {
      title: '周村烧饼：老字号的炉火新传', cat: 'food', catName: '老家味道',
      province: '山东省', city: '淄博市', img: IMG.street,
      desc: '薄、香、酥、脆的周村烧饼源于汉代，如今老字号建起非遗工坊，让千年炉火在青年手中延续……',
      author: '周同学', org: '山东理工大学', views: '742', likes: 264, continuations: 83,
    },
    {
      title: 'AI 复原：老济南火车站的重生', cat: 'innovation', catName: '文化两创',
      province: '山东省', city: '济南市', img: IMG.innovation,
      desc: '团队用 AI 影像技术复原已拆除的老济南火车站，让经典哥特式建筑在数字世界里重新亮起灯火……',
      author: '吴同学', org: '山东大学软件学院', views: '3.4k', likes: 521, continuations: 203,
    },
    {
      title: '台儿庄古城的运河记忆', cat: 'street', catName: '街头巷尾',
      province: '山东省', city: '枣庄市', img: IMG.memory,
      desc: '京杭运河穿城而过，码头、会馆与水巷重现“活着的古运河”，也留住了抗战名城的乡愁……',
      author: '郑同学', org: '枣庄学院', views: '1.05k', likes: 243, continuations: 88,
    },
  ];

  const ENTRY_LIST_TABS = ['最新发布', '热门推荐', '精选策展', '可续写'];
  const ENTRY_LIST_TOTAL = '3,568';

  /* ============ 学生成果页（对照原型 齐鲁拾遗1.jpg / 手机版6.jpg） ============ */

  /* 顶部六指标 */
  const WORKS_STATS = [
    { icon: 'cap', value: '3,568', label: '学生参与', sub: '来自128所高校与中学' },
    { icon: 'doc', value: '1,280', label: '优秀作品', sub: '图文 · 视频 · 音频 · 交互' },
    { icon: 'eye', value: '286.5万', label: '作品总浏览', sub: '被更多人看见' },
    { icon: 'star', value: '12.6万', label: '总收藏', sub: '家乡的故事被珍藏' },
    { icon: 'copy', value: '8,920', label: '引用使用', sub: '被课程、展览与研究引用' },
    { icon: 'users', value: '1,062', label: '续写合作', sub: '跨学校 · 跨地域 · 共创' },
  ];

  /* 优秀作品展（六件；前三卡文案/徽章/封面严格对照手机版6 原型） */
  const WORKS = [
    {
      title: '济南的花灯与庙会', type: 'image',
      badge: '图文作品', tone: 'cinnabar', img: 'assets/img/entries/entry-jinan-fair.jpeg',
      desc: '走进上元灯会与老城庙会，记录泉城岁时里的烟火与团圆。',
      author: '李雨桐', school: '山东大学', course: '齐鲁历史与文化',
      avatar: 'assets/img/extras/student-avatar-1.jpeg',
      views: '12.3万', likes: '5,612', comments: 328,
    },
    {
      title: '海的传承：长岛渔民的一天', type: 'video',
      badge: '视频作品', tone: 'primary', img: 'assets/img/entries/entry-fishermen.jpeg',
      desc: '跟随渔民出海，记录海洋文化的生活智慧。',
      author: '陈佳宁', school: '中国海洋大学', course: '海洋与渔业文化',
      avatar: 'assets/img/extras/student-avatar-2.jpeg',
      views: '15.2万', likes: '6,891', comments: 502,
    },
    {
      title: '云端上的石窟 —— 青州龙兴寺', type: 'interactive',
      badge: 'AI创作', tone: 'ochre', img: 'assets/img/extras/work-grotto.jpeg',
      desc: '用3D建模与AI修复，还原千年石窟的细节之美。',
      author: '王思远', school: '山东建筑大学', course: '数字工坊：文化遗产创新',
      avatar: 'assets/img/extras/student-avatar-3.jpeg',
      views: '8.6万', likes: '3,840', comments: 276,
    },
    {
      title: '鲁绣新生：一针一线的当代表达', type: 'image',
      badge: '图文作品', tone: 'ochre', img: 'assets/img/categories/cat-festival.jpeg',
      desc: '传统技艺如何走进年轻人的生活？',
      author: '张晓雯', school: '鲁东大学', course: '非遗传承与创新',
      avatar: 'assets/img/extras/student-avatar-4.jpeg',
      views: '6.8万', likes: '2,914', comments: 186,
    },
    {
      title: '消失的村落？金岭古村保护调查', type: 'image',
      badge: '调研报告', tone: 'jade', img: 'assets/img/entries/entry-yimeng-village.jpeg',
      desc: '一次田野调查，记录正在消逝的乡村记忆。',
      author: '赵子轩', school: '山东师范大学', course: '乡村社会与文化调研',
      avatar: 'assets/img/extras/student-avatar-5.jpeg',
      views: '4.3万', likes: '1,953', comments: 121,
    },
    {
      title: 'VR漫游：孔府的礼乐世界', type: 'interactive',
      badge: '交互作品', tone: 'purple', img: 'assets/img/categories/cat-innovation.jpeg',
      desc: '用VR技术，让传统文化“活”起来。',
      author: '刘若熙', school: '济南大学', course: '文化科技与数字创意',
      avatar: 'assets/img/extras/student-avatar-6.jpeg',
      views: '9.7万', likes: '4,128', comments: 314,
    },
  ];
  const WORKS_TABS = [
    { key: 'all', name: '全部' },
    { key: 'image', name: '图文' },
    { key: 'video', name: '视频' },
    { key: 'audio', name: '音频' },
    { key: 'interactive', name: '交互作品' },
  ];

  /* 学生成长曲线（累计浏览量单位 ×1000，末端值对照原型 892 / 426 / 1280） */
  const GROWTH_MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月'];
  const GROWTH_SERIES = {
    students: [220, 310, 430, 560, 710, 892],
    works: [90, 130, 180, 240, 320, 426],
    views: [320, 470, 610, 770, 980, 1280],
  };

  /* 课程来源分布（环图，数字对照原型） */
  const COURSE_SOURCES = [
    { name: '历史文化类', value: 328 },
    { name: '非遗传承类', value: 281 },
    { name: '乡村调研类', value: 215 },
    { name: '数字创意类', value: 184 },
    { name: '社会实践类', value: 153 },
    { name: '其他', value: 128 },
  ];

  /* 续写关系网（中心 + 六节点，合作次数对照手机版6 原型，头像复用学生真人照） */
  const NETWORK_NODES = [
    { name: '济南 · 古城记忆', times: 12, avatar: 'assets/img/extras/student-avatar-1.jpeg' },
    { name: '威海 · 海洋文化', times: 8, avatar: 'assets/img/extras/student-avatar-2.jpeg' },
    { name: '青岛 · 城市变迁', times: 10, avatar: 'assets/img/extras/student-avatar-3.jpeg' },
    { name: '临沂 · 红色记忆', times: 7, avatar: 'assets/img/extras/student-avatar-6.jpeg' },
    { name: '菏泽 · 民俗艺术', times: 9, avatar: 'assets/img/extras/student-avatar-4.jpeg' },
    { name: '泰安 · 泰山文化', times: 15, avatar: 'assets/img/extras/student-avatar-5.jpeg' },
  ];

  /* ============ 教师策展工作台（对照原型 齐鲁拾遗2.jpg / 手机版5.jpg） ============ */

  /* 侧边菜单 */
  const TEACHER_MENU = [
    { icon: 'home', name: '工作总览' },
    { icon: 'doc', name: '教师策展', active: true },
    { icon: 'chart', name: '教学数据' },
    { icon: 'users', name: '班级管理' },
    { icon: 'award', name: '学生成果' },
    { icon: 'layers', name: '条目管理' },
    { icon: 'book', name: '教案资源' },
    { icon: 'bell', name: '消息中心', badge: 3 },
  ];

  /* 功能卡（第六项仅移动端展示；mdesc 为手机版5 原型短文案） */
  const TEACHER_FUNCS = [
    { icon: 'book', name: '创建策展专题', desc: '围绕教学主题，整合优质条目', mdesc: '围绕教学主题', tone: 'primary' },
    { icon: 'star', name: '管理精选条目', desc: '从海量内容中甄选优质条目', mdesc: '从海量内容筛选', tone: 'ochre' },
    { icon: 'check', name: '审核学生贡献', desc: '把关内容质量，助力作品成长', mdesc: '把关内容质量', tone: 'jade', badge: 24 },
    { icon: 'edit', name: '条目认领与续写', desc: '引导学生深度探究与创作', mdesc: '引导学生深度探究', tone: 'sand' },
    { icon: 'chart', name: '查看教学数据', desc: '用数据看见学习的发生', mdesc: '用数据看见成长', tone: 'blue' },
    { icon: 'users', name: '班级管理', desc: '管理学生与任务', mdesc: '管理学生与任务', tone: 'purple', mobileOnly: true },
  ];

  /* 策展专题 */
  const TEACHER_TOPICS = [
    { title: '济南泉城文脉探寻', desc: '从泉水出发，理解济南的城市文化与人文精神', stage: '初中', count: 8, img: 'assets/img/entries/entry-jinan-fair.jpeg' },
    { title: '沿着黄河看齐鲁', desc: '黄河流域的自然地理、历史变迁与人文故事', stage: '高中', count: 12, img: 'assets/img/categories/cat-memory.jpeg' },
    { title: '齐鲁老街巷的百年记忆', desc: '走进街巷，记录城市的生活史与人情味', stage: '初中', count: 10, img: 'assets/img/entries/entry-qingdao-street.jpeg' },
    { title: '齐鲁非遗 · 匠心传承', desc: '聚焦非遗技艺，探寻传承人的匠心与坚守', stage: '高中', count: 10, img: 'assets/img/categories/cat-legend.jpeg' },
  ];
  const TOPIC_TABS = ['策展专题', '我创建的', '参与的', '校级专题', '历史专题'];

  /* 精选条目管理 */
  const TEACHER_PICKS = [
    { title: '大明湖的四季之美', meta: '济南 · 自然景观', views: '2.3k', likes: 128, img: 'assets/img/categories/cat-street.jpeg' },
    { title: '泰山石刻的千年回响', meta: '泰安 · 历史遗迹', views: '1.8k', likes: 96, img: 'assets/img/entries/entry-taishan-goddess.jpeg' },
    { title: '鲁绣：针尖上的山河', meta: '非遗 · 手工技艺', views: '1.5k', likes: 73, img: 'assets/img/categories/cat-festival.jpeg' },
    { title: '潍坊风筝：飞向世界的乡愁', meta: '潍坊 · 民俗文化', views: '2.1k', likes: 105, img: 'assets/img/categories/cat-innovation.jpeg' },
  ];
  const PICK_TABS = ['已精选(32)', '待筛选(18)', '推荐条目'];

  /* 审核队列（状态：review 待审核 / published 已发布 / pick 待精选） */
  const REVIEW_QUEUE = [
    { title: '泰山日出：不只是风景', cat: '自然景观 · 泰山', student: '李子涵', clazz: '高一(3)班', time: '2024-08-28 14:30', status: 'review', img: 'assets/img/entries/entry-taishan-goddess.jpeg' },
    { title: '周村烧饼的百年味道', cat: '美食文化 · 淄博', student: '王思雨', clazz: '高二(1)班', time: '2024-08-28 11:20', status: 'review', img: 'assets/img/entries/entry-linyi-satang.jpeg' },
    { title: '济南老商埠的记忆', cat: '历史建筑 · 济南', student: '张明宇', clazz: '高一(5)班', time: '2024-08-27 20:12', status: 'published', img: 'assets/img/entries/entry-qingdao-street.jpeg' },
    { title: '胶东渔家的海洋智慧', cat: '民俗文化 · 烟台', student: '刘一诺', clazz: '高二(2)班', time: '2024-08-27 16:45', status: 'review', img: 'assets/img/entries/entry-fishermen.jpeg' },
    { title: '曲阜孔庙的礼乐文化', cat: '传统文化 · 曲阜', student: '陈思琪', clazz: '高一(1)班', time: '2024-08-26 19:03', status: 'pick', img: 'assets/img/categories/cat-legend.jpeg' },
  ];
  const REVIEW_TABS = [
    { key: 'review', name: '待审核', count: 24 },
    { key: 'published', name: '已发布', count: 18 },
    { key: 'pick', name: '已精选', count: 6 },
    { key: 'all', name: '全部' },
  ];

  /* 认领任务 */
  const CLAIM_TASKS = [
    { title: '寻找家乡的老手艺', meta: '自由主题 · 图文/视频', joined: 12, limit: 30, img: 'assets/img/categories/cat-festival.jpeg' },
    { title: '我眼中的乡土节日', meta: '节日民俗 · 田野调查', joined: 8, limit: 25, img: 'assets/img/categories/cat-memory.jpeg' },
    { title: '为家乡写一条新条目', meta: '自由创作 · AI辅助', joined: 20, limit: 40, img: 'assets/img/categories/cat-innovation.jpeg' },
  ];
  const CLAIM_TABS = [
    { key: 'todo', name: '待认领', count: 15 },
    { key: 'doing', name: '进行中', count: 8 },
    { key: 'done', name: '已完成', count: 42 },
  ];

  /* 快捷操作 */
  const QUICK_ACTIONS = [
    { icon: 'doc', name: '发布作业', desc: '布置条目创作任务', tone: 'ochre' },
    { icon: 'chat', name: '组织讨论', desc: '引导课堂研讨', tone: 'purple' },
    { icon: 'chart', name: '导出数据', desc: '教学数据报告', tone: 'primary' },
    { icon: 'layers', name: '资源库', desc: '教案与素材', tone: 'jade' },
  ];

  /* 教学数据看板 */
  const BOARD_PROFILE = [
    { value: '89%', label: '有过贡献' },
    { value: '72%', label: '深度阅读' },
    { value: '58%', label: '参与讨论' },
    { value: '42%', label: '完成续写' },
  ];
  const BOARD_WORDCLOUD = [
    { w: '泰山', s: 34, c: '#1f557a' }, { w: '黄河', s: 32, c: '#358a7a' },
    { w: '历史', s: 22, c: '#1a4563' }, { w: '文化', s: 21, c: '#2a6f62' },
    { w: '生活', s: 18, c: '#8f6733' }, { w: '济水', s: 17, c: '#2f6d96' },
    { w: '宗族', s: 15, c: '#a93226' }, { w: '为什么', s: 16, c: '#40535d' },
    { w: '筑堤', s: 14, c: '#8f6733' }, { w: '抗洪', s: 15, c: '#a93226' },
    { w: '民俗', s: 16, c: '#2a6f62' }, { w: '传承', s: 17, c: '#1f557a' },
    { w: '礼仪', s: 14, c: '#7a5ca8' }, { w: '儒家', s: 18, c: '#1a4563' },
    { w: '方言', s: 13, c: '#5a6d76' }, { w: '手工艺', s: 13, c: '#b98a48' },
  ];
  const BOARD_HARD = [
    { q: '齐鲁文化的核心内涵是什么？', n: 48 },
    { q: '泰山文化的形成过程', n: 36 },
    { q: '黄河对山东的影响', n: 28 },
    { q: '儒家思想与现代社会的关系', n: 25 },
    { q: '非遗如何在当代传承', n: 22 },
  ];
  const BOARD_DATES = ['8/1', '8/7', '8/14', '8/21', '8/28'];
  const BOARD_USAGE = {
    visits: [42, 68, 55, 96, 128, 110, 152, 142, 176],
    submits: [12, 24, 18, 36, 48, 40, 62, 55, 78],
  };
  const BOARD_SUBMIT = [
    { name: '图文', value: 45 }, { name: '视频', value: 20 }, { name: '音频', value: 12 },
    { name: '图片', value: 18 }, { name: '其他', value: 5 },
  ];
  const BOARD_QUALITY = [
    { name: '优秀', value: 28 }, { name: '良好', value: 42 },
    { name: '合格', value: 22 }, { name: '待改进', value: 8 },
  ];
  const BOARD_WATCH = [
    { name: '张子轩', reason: '近7天未活跃' },
    { name: '李雨桐', reason: '提交质量较低' },
    { name: '王浩然', reason: '参与度下降' },
    { name: '刘思语', reason: '未完成认领任务' },
    { name: '陈俊杰', reason: '提问积极但未提交' },
  ];
  /* 移动端看板 */
  const BOARD_MOBILE_RING = [
    { name: '积极参与', value: 72 }, { name: '一般参与', value: 18 }, { name: '待提升', value: 10 },
  ];
  const BOARD_MOBILE_STATS = [
    { icon: 'doc', value: '356', label: '学生条目' },
    { icon: 'star', value: '42', label: '被精选条目' },
    { icon: 'eye', value: '8,920', label: '累计浏览' },
    { icon: 'heart', value: '1.2k', label: '点赞收藏' },
  ];
  const BOARD_CLASS_TOP = [
    { clazz: '高一(3)班', n: 56 }, { clazz: '高二(1)班', n: 48 }, { clazz: '高一(5)班', n: 42 },
    { clazz: '初三(2)班', n: 37 }, { clazz: '高二(6)班', n: 28 },
  ];

  /* ================ AI 助手页（对照原型 齐鲁拾遗6.jpg，无移动原型，移动按体系自适应） ================ */
  const AI_CAPS = [
    { icon: 'search', name: '智能语义搜索', desc: '用自然语言，找到想要的文化内容', tone: 'primary' },
    { icon: 'chat', name: 'AI问答', desc: '随时提问，深入了解齐鲁文化', tone: 'primary' },
    { icon: 'compass', name: '对话式田野向导', desc: '规划行程，实地探访的智能伙伴', tone: 'jade' },
    { icon: 'bell', name: '智能推送与互动激励', desc: '个性推荐，激发学习与参与', tone: 'primary' },
    { icon: 'image', name: '跨模态以图搜图', desc: '上传图片，发现相似的文化遗产', tone: 'muted', soon: true },
  ];

  const AI_SUGGEST_TABS = ['推荐提问', '田野探访', '文化知识', '学习创作'];
  const AI_SUGGESTS = {
    推荐提问: [
      '泰山为什么被称为“五岳独尊”？',
      '济南的泉水文化有哪些特点？',
      '鲁菜的起源和代表菜有哪些？',
      '曲阜三孔的历史意义是什么？',
      '推荐一条适合学生的齐鲁文化研学路线',
      '山东有哪些非物质文化遗产？',
      '帮我找找关于山东剪纸的图片',
      '分析一下《论语》对齐鲁文化的影响',
    ],
    田野探访: [
      '济南老城区有哪些值得走访的泉水院落？',
      '帮我规划一条淄博陶瓷文化探访路线',
      '曲阜三孔实地游览需要多长时间？',
      '青岛八大关的建筑分别是什么风格？',
      '潍坊风筝节有哪些民俗活动值得记录？',
      '黄河入海口周边有哪些生态文化景观？',
    ],
    文化知识: [
      '什么是非物质文化遗产？',
      '鲁国和齐国的文化气质有什么不同？',
      '山东梆子和吕剧的区别是什么？',
      '《论语》中有哪些关于教育的名句？',
      '黄河文化对齐鲁民风有哪些塑造？',
      '山东的海洋信仰主要有哪些？',
    ],
    学习创作: [
      '帮我列一份齐鲁文化研学报告提纲',
      '如何用短视频讲好一项非遗手艺？',
      '为我的家乡写一段 200 字的文化导览词',
      '推荐适合中学生阅读的齐鲁文化书单',
      '怎么设计一份民俗田野调查问卷？',
    ],
  };

  /* 默认对话：济南泉水文化（文案逐字照原型） */
  const AI_THREAD = {
    question: '济南的泉水文化有哪些特点？可以推荐几个值得去的地方吗？',
    intro: '好的！济南素有“泉城”之称，是中国独特的城市泉水文化代表。济南泉水文化具有以下几个主要特点：',
    points: [
      { t: '数量众多，分布密集', d: '现存大小泉池上百处，城区内“家家泉水，户户垂杨”。' },
      { t: '历史悠久，文人荟萃', d: '自古以来吸引众多文人墨客，留下了丰富的诗词歌赋与文化记忆。' },
      { t: '人泉共生，城市特色', d: '泉水不仅是自然景观，更融入了济南人的日常生活、城市风貌与精神气质。' },
      { t: '保护传承，历久弥新', d: '近年来通过泉水保护、文化景观提升等措施，泉水文化焕发新活力。' },
    ],
    lead: '如果你想实地感受济南泉水文化，我推荐以下几个值得一去的地方：',
    places: [
      { name: '趵突泉', sub: '天下第一泉', img: 'assets/img/extras/spring-baotu.jpeg' },
      { name: '大明湖', sub: '泉城明珠', img: 'assets/img/extras/spring-daming.jpeg' },
      { name: '黑虎泉', sub: '泉水映石，声如虎啸', img: 'assets/img/extras/spring-heihu.jpeg' },
      { name: '五龙潭', sub: '潭深泉涌，古韵悠长', img: 'assets/img/extras/spring-wulong.jpeg' },
    ],
    closing: '这些地方不仅风景优美，还承载着深厚的历史文化底蕴。需要我为你规划一条济南泉水文化一日游路线吗？',
    refs: ['《济南泉水文化》', '《山东省非物质文化遗产名录》', '《齐鲁文化大典·济南卷》'],
  };

  /* 自由提问的演示兜底回复 */
  const AI_FALLBACK = {
    intro: '收到你的问题！演示环境已收录该问题的回答框架，正式版将联动知识库生成带引用的完整解答。你可以先点击左侧「推荐提问」，体验完整的图文问答示例。',
    refs: ['演示知识库 · 齐鲁文化词条库'],
  };

  const AI_SIDE_TABS = ['来源引用', '相关条目', '推荐路线', '延伸探索'];
  const AI_SOURCE_TOTAL = 6;
  const AI_SOURCES = [
    { n: 1, title: '《济南泉水文化》', org: '济南市文化和旅游局', date: '2022-06', tag: '官方资料', tone: 'primary' },
    { n: 2, title: '《齐鲁文化大典·济南卷》', org: '山东人民出版社', date: '2021-09', tag: '图书文献', tone: 'ochre' },
    { n: 3, title: '《济南历史文化名城保护规划》', org: '济南市人民政府', date: '2023-03', tag: '政府文件', tone: 'jade' },
  ];
  const AI_RELATED = [
    { name: '趵突泉', img: 'assets/img/extras/spring-baotu.jpeg' },
    { name: '大明湖', img: 'assets/img/extras/spring-daming.jpeg' },
    { name: '泉水文化', img: 'assets/img/extras/spring-heihu.jpeg' },
    { name: '济南老城', img: 'assets/img/categories/cat-street.jpeg' },
    { name: '泉城诗词', img: 'assets/img/extras/taishan-sunrise.jpeg' },
  ];
  const AI_ROUTES = [
    {
      title: '泉涌济南 · 城市文化研学之旅', img: 'assets/img/extras/spring-baotu.jpeg',
      tags: ['历史文化', '自然景观', '非遗体验'], days: '1天', spots: '5个打卡点', audience: '适合中小学',
    },
    {
      title: '泰山问道 · 封禅文化研学之旅', img: 'assets/img/entries/entry-taishan-goddess.jpeg',
      tags: ['信仰传说', '山岳文化', '诗词研学'], days: '2天', spots: '8个打卡点', audience: '适合高中',
    },
    {
      title: '胶东听海 · 海洋非遗研学之旅', img: 'assets/img/entries/entry-fishermen.jpeg',
      tags: ['海洋文化', '非遗体验', '渔村调研'], days: '3天', spots: '10个打卡点', audience: '适合中学',
    },
  ];
  const AI_EXPLORE = [
    { q: '泉水人家的日常生活是什么样的？', meta: '延伸阅读 · 泉城民俗' },
    { q: '历代文人留下了哪些咏泉名篇？', meta: '诗词合集 · 42 篇' },
    { q: '济南泉水保护有哪些法规与规划？', meta: '政策解读 · 3 份文件' },
    { q: '泉水研学可以设计哪些田野任务？', meta: '研学方案 · 6 个任务包' },
  ];

  const AI_EXAMPLES = [
    {
      q: '泰山的封禅文化说明了什么？',
      a: '封禅是古代帝王祭祀天地的礼仪，体现了“君权天授”的政治理念与古人对天地自然的敬畏……',
      author: '@山东大学 · 李同学',
    },
    {
      q: '山东的海洋文化有哪些特色？',
      a: '山东依海而生，形成了独特的海洋文化，涵盖渔港民俗、海神信仰、渔家技艺与海上丝路记忆……',
      author: '@青岛二中 · 王同学',
    },
    {
      q: '如何用短视频介绍家乡的非遗？',
      a: '可以从技艺展示、传承人访谈、生活场景三个角度切入，用一条主线串联起手艺的过去与现在……',
      author: '@临沂四中 · 张同学',
    },
  ];
  const AI_KNOWLEDGE = [
    { title: '山东非物质文化遗产', count: '132个条目', img: 'assets/img/extras/work-grotto.jpeg' },
    { title: '齐鲁建筑文化', count: '89个条目', img: 'assets/img/entries/entry-qingdao-street.jpeg' },
    { title: '山东民间艺术', count: '76个条目', img: 'assets/img/extras/entry-hero-fair-wide.jpeg' },
  ];
  const AI_SUPPORT = [
    { icon: 'doc', name: '资料整理', desc: '自动生成学习笔记' },
    { icon: 'edit', name: '论文辅助', desc: '提供资料与引用建议' },
    { icon: 'mindmap', name: '思维导图', desc: '梳理知识结构' },
    { icon: 'globe', name: '多语言解读', desc: '让齐鲁文化走向世界' },
  ];

  /* ================ 关于我们页（对照原型 齐鲁拾遗5.jpg / 手机版7.jpg） ================ */
  const ABOUT_INTRO = {
    tags: ['收集', '整理', '连接', '传承', '创造'],
    para: '齐鲁拾遗是面向齐鲁大地的乡土活态文化数字中枢，通过人工智能、在地化采集与共建式协作，收集、整理、展示和传播山东各地的历史文化、民俗风情、非遗技艺、乡土记忆与当代生活，让民间的声音被看见，让齐鲁的故事被续写。',
    brush: '拾遗见山河 · 数字续文脉',
  };
  const ABOUT_POSITIONS = [
    { icon: 'book', name: '文化资源库', lines: ['汇聚齐鲁文化', '构建数字档案'], tone: 'primary' },
    { icon: 'share', name: '文化连接器', lines: ['连接人与土地', '连接传统与当下'], tone: 'primary' },
    { icon: 'users', name: '青年实践平台', lines: ['让大学生参与', '让社区和村落共建'], tone: 'jade' },
    { icon: 'bulb', name: '文化创新引擎', lines: ['用科技激活传统', '释放文化新价值'], tone: 'ochre' },
  ];
  const ABOUT_MODES = [
    {
      icon: 'brain', name: '人工智能', tone: 'primary',
      groups: [['智能采集', '智能整理'], ['智能生成', '智能传播']],
    },
    {
      icon: 'map-pin', name: '在地化', tone: 'jade',
      groups: [['扎根齐鲁大地'], ['关注真实的村落与生活', '促进在地表达']],
    },
    {
      icon: 'users', name: '共建式', tone: 'ochre',
      groups: [['政府 · 高校 · 社区'], ['村民 · 学生 · 社会公众', '共同参与 · 共建共享']],
    },
  ];
  const ABOUT_VALUES = [
    { img: 'assets/img/extras/landmark-red-pavilion.jpeg', name: '文化价值', lines: ['系统性保存', '齐鲁乡土文化资源'] },
    { img: 'assets/img/extras/value-graduation.jpeg', name: '教育价值', lines: ['赋能高校育人', '提供实践与研究平台'] },
    { img: 'assets/img/entries/entry-yimeng-village.jpeg', name: '社会价值', lines: ['助力乡村文化振兴', '增强文化自信'] },
    { img: 'assets/img/extras/value-pottery.jpeg', name: '经济价值', lines: ['激发文旅文化融合', '培育新型文化产业'] },
  ];
  const ABOUT_TECH = [
    {
      layer: '应用层', sub: '文化服务与产品',
      cells: [
        { icon: 'map-pin', name: '文化地图' }, { icon: 'robot', name: 'AI助手' },
        { icon: 'city', name: '数字展馆' }, { icon: 'cap', name: '教育课堂' },
        { icon: 'lantern', name: '文旅文创' },
      ],
    },
    {
      layer: 'AI能力层', sub: '智能处理与生成',
      cells: [
        { icon: 'image', name: '多模态内容识别', sub: '图像/语音/文本' },
        { icon: 'mindmap', name: '知识图谱', sub: '齐鲁文化图谱' },
        { icon: 'spark', name: '大模型应用', sub: '问答/生成/推荐' },
      ],
    },
    {
      layer: '数据层', sub: '多源数据整合',
      cells: [
        { icon: 'book', name: '文献资料' }, { icon: 'map-pin', name: '实地采集' },
        { icon: 'users', name: '用户共建' }, { icon: 'doc', name: '政府公开数据' },
      ],
    },
    {
      layer: '基础设施层', sub: '安全稳定支撑',
      cells: [
        { icon: 'cloud', name: '云计算与存储' }, { icon: 'shield', name: '数据安全' },
        { icon: 'gear', name: '系统运维' }, { icon: 'globe', name: '开放API' },
      ],
    },
  ];
  const ABOUT_PARTNERS = [
    {
      emblem: '通', name: '通识教育学院', sub: '（文化与素养育人）',
      points: ['文化课程与通识教育', '组织学生社会实践', '学术研究与内容指导', '文化传播与品牌建设'],
    },
    {
      emblem: '双', name: '双体软件精英产业学院', sub: '（技术与产业落地）',
      points: ['技术研发与平台建设', 'AI算法与数据处理', '产品开发与运营维护', '产业对接与成果转化'],
    },
  ];
  const ABOUT_ROADMAP = [
    {
      no: '第1年', glyph: '库', tone: 'primary', title: '夯实基础 · 建成文化资源库',
      mtitle: '第1年 · 夯实基础',
      date: '2024.09 – 2025.08',
      checks: [
        '完成核心区域文化数据采集与整理',
        '建设齐鲁文化地图与基础数据库',
        '上线平台1.0版本，形成示范内容',
        '合作村落/社区不少于50个',
      ],
      /* 手机版7 原型：短标题 + 仅 3 条 check */
      mchecks: [
        '完成核心区域文化数据采集与整理',
        '建设齐鲁文化地图与基础数据库',
        '上线平台1.0版本',
      ],
      stats: [['50+', '合作村落'], ['5,000+', '文化条目'], ['10万+', '访问量']],
    },
    {
      no: '第2年', glyph: '链', tone: 'jade', title: '拓展连接 · 构建共建生态链',
      mtitle: '第2年 · 拓展连接',
      date: '2025.09 – 2026.08',
      checks: [
        '推广至全省16地市，完善内容体系',
        '打造AI助手与特色数字展馆',
        '建立高校、地方、社会共建机制',
        '开展文旅合作与社会服务项目',
      ],
      mchecks: [
        '推广至全省16地市，完善内容体系',
        '打造AI助手与特色数字展馆',
        '建立高校、地方、社会共建机制',
      ],
      stats: [['16', '地市覆盖'], ['200+', '共建单位'], ['50万+', '用户访问']],
    },
    {
      no: '第3年', glyph: '产出', tone: 'ochre', title: '深化建设 · 形成品牌与社会产出',
      mtitle: '第3年 · 深化建设',
      date: '2026.09 – 2027.08',
      checks: [
        '产出系列数字文化产品与课程',
        '打造可持续的商业与公益模式',
        '形成可复制的“齐鲁经验”',
        '成为全国有影响力的乡土文化平台',
      ],
      mchecks: [
        '产出系列数字文化产品与课程',
        '打造可持续的商业与公益模式',
        '成为全国有影响力的乡土文化平台',
      ],
      stats: [['500+', '优质内容'], ['100万+', '用户访问'], ['10+', '标杆案例']],
    },
  ];

  window.QL_DATA = {
    CATEGORIES, PLATFORM_STATS, NEWS, ENTRIES, ENTRY_TABS, MOBILE_ENTRY_TABS, MOBILE_ENTRIES,
    CITY_COUNTS, CITY_LANDMARKS, MAP_LANDMARKS, HOME_LANDMARKS, avatarTone, ENTRY_DETAIL,
    CITY_PROFILES, JINAN_DISTRICTS, MAP_FEATURED, MAP_NEARBY,
    ENTRY_LIST, ENTRY_LIST_TABS, ENTRY_LIST_TOTAL,
    WORKS_STATS, WORKS, WORKS_TABS, GROWTH_MONTHS, GROWTH_SERIES,
    COURSE_SOURCES, NETWORK_NODES,
    TEACHER_MENU, TEACHER_FUNCS, TEACHER_TOPICS, TOPIC_TABS, TEACHER_PICKS, PICK_TABS,
    REVIEW_QUEUE, REVIEW_TABS, CLAIM_TASKS, CLAIM_TABS, QUICK_ACTIONS,
    BOARD_PROFILE, BOARD_WORDCLOUD, BOARD_HARD, BOARD_DATES, BOARD_USAGE,
    BOARD_SUBMIT, BOARD_QUALITY, BOARD_WATCH, BOARD_MOBILE_RING,
    BOARD_MOBILE_STATS, BOARD_CLASS_TOP,
    AI_CAPS, AI_SUGGEST_TABS, AI_SUGGESTS, AI_THREAD, AI_FALLBACK,
    AI_SIDE_TABS, AI_SOURCE_TOTAL, AI_SOURCES, AI_RELATED, AI_ROUTES, AI_EXPLORE,
    AI_EXAMPLES, AI_KNOWLEDGE, AI_SUPPORT,
    ABOUT_INTRO, ABOUT_POSITIONS, ABOUT_MODES, ABOUT_VALUES, ABOUT_TECH,
    ABOUT_PARTNERS, ABOUT_ROADMAP,
  };
})();
