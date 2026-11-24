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
      loc: '山东 · 济南',
    },
    {
      title: '临沂糁汤的家乡味', cat: 'food', catName: '老家味道',
      img: 'assets/img/entries/entry-linyi-satang.jpeg',
      author: '李同学', course: '人工智能与未来', views: '856', likes: 42,
      loc: '山东 · 临沂',
    },
    {
      title: '青岛老街的百年记忆', cat: 'street', catName: '街头巷尾',
      img: 'assets/img/entries/entry-qingdao-street.jpeg',
      author: '张同学', course: '齐鲁历史与文化', views: '2.1k', likes: 128,
      loc: '山东 · 青岛',
    },
    {
      title: '渔民号子：黄海的回声', cat: 'dialect', catName: '齐鲁乡音',
      img: 'assets/img/entries/entry-fishermen.jpeg',
      author: '陈同学', course: '通识课程', views: '632', likes: 39,
      loc: '山东 · 日照',
    },
    {
      title: '泰山奶奶的传说', cat: 'legend', catName: '信仰传说',
      img: 'assets/img/entries/entry-taishan-goddess.jpeg',
      author: '刘同学', course: '齐鲁历史与文化', views: '1.6k', likes: 97,
      loc: '山东 · 泰安',
    },
    {
      title: '我的故乡：沂蒙山村', cat: 'memory', catName: '故园记忆',
      img: 'assets/img/entries/entry-yimeng-village.jpeg',
      author: '赵同学', course: '社会实践', views: '924', likes: 61,
      loc: '山东 · 临沂',
    },
  ];

  /* 底部分区 Tab */
  const ENTRY_TABS = ['精选条目', '最新发布', '学生佳作', '教师策展', '热门推荐'];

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

  window.QL_DATA = {
    CATEGORIES, PLATFORM_STATS, NEWS, ENTRIES, ENTRY_TABS,
    CITY_COUNTS, CITY_LANDMARKS, avatarTone,
  };
})();
