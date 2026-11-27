/* ================================================================
 * common.js — 内联 SVG 图标库与全站公共交互
 * 图标统一 24×24 描边风格（stroke=currentColor），零图片依赖、离线可用
 * ================================================================ */
(function () {
  'use strict';

  const P = {
    // 基础线性图标
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
    scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M4 12h16"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    home: '<path d="m3 10.5 9-7 9 7V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
    robot: '<rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 8V4M12 4h2.5"/><circle cx="12" cy="3.6" r="1.4"/><circle cx="9.2" cy="13" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.8" cy="13" r="1.2" fill="currentColor" stroke="none"/><path d="M2 12v3.5M22 12v3.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c0-3.4 2.9-5.5 6.5-5.5s6.5 2.1 6.5 5.5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.7c2.3.7 4 2.5 4 5.3"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-9.4-9C1.3 8.2 3.4 5 6.7 5c2 0 3.4 1.1 4.3 2.4h2c.9-1.3 2.3-2.4 4.3-2.4 3.3 0 5.4 3.2 4.1 6.5-1.9 4.4-9.4 9-9.4 9Z"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/>',
    edit: '<path d="M14.5 5.5 18.5 9.5 8 20H4v-4z"/><path d="m12.5 7.5 4 4"/>',
    'chevron-right': '<path d="m9 5 7 7-7 7"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'arrow-right': '<path d="M4 12h15M13 6l6 6-6 6"/>',
    'arrow-down': '<path d="M12 4v15M6 13l6 6 6-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6h.01"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3.5 12.5 8.5 4.7 8.5-4.7M3.5 16.5l8.5 4.7 8.5-4.7"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4-2v-4L3 5Z"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    send: '<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m10 13 11-10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-5.3L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14 5.3l2-2.3"/><path d="M20 20v-4h-4"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.8 13.5-1.3 7L12 18.2l4.5 2.3-1.3-7"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.8" cy="9.5" r="1.6"/><path d="m4.5 17 4.5-4 3.5 3 2.5-2 4.5 3.5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    cap: '<path d="m2 9 10-4.5L22 9 12 13.5 2 9Z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v5"/>',
    city: '<path d="M3 21h18"/><path d="M5 21V7l6-3v17M14 21V10l5 2.5V21"/><path d="M8 9h.01M8 12.5h.01M8 16h.01M17 15h.01M17 18h.01"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 18.5z"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9.5 12h5M9.5 15.5h5"/>',
    chart: '<path d="M4 4v16h16"/><path d="m8 15 3-4 3 2.5L19 8"/>',
    // 分类专属（略带填充感的国风图标）
    lantern: '<path d="M12 3v2M10.5 5h3"/><path d="M6.5 8c0-1.7 2.5-3 5.5-3s5.5 1.3 5.5 3v6c0 3-2.5 5-5.5 5s-5.5-2-5.5-5z"/><path d="M12 19v2.5M9.5 21.5h5"/><path d="M6.5 10h11M6.5 13h11"/>',
    bowl: '<path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M2 11h20"/><path d="M12 7.5c.6-1 .6-2 0-3M8.5 7.5c.6-1 .6-2 0-3"/>',
    street: '<path d="M3 21V8l6-3.5L15 8v13M15 21V11l6 3v7"/><path d="M7 12h.01M7 16h.01M18 17h.01M18 14h.01"/><path d="M2 21h20"/>',
    dialect: '<path d="M5 4h14v12H9l-4 3.5z"/><path d="M9 9h6M9 12h3.5"/>',
    legend: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="m18.5 15.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    memory: '<path d="m4 10 8-5 8 5"/><path d="M6 9v11h12V9"/><path d="M10 20v-5h4v5"/><path d="M9 12h.01M15 12h.01"/>',
    innovation: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    course: '<path d="m2 8.5 10-4 10 4-10 4z"/><path d="M6 10.5V16c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5.5"/>',
    teacher: '<rect x="3.5" y="4.5" width="17" height="11" rx="2"/><path d="M12 15.5V19M9 20h6M8 10l4-2 4 2-4 2z"/>',
    leaf: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15-1 0-1-.3-1-1Z"/><path d="M5 19c2-4.5 5-7.5 9-9.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    // AI 助手页补充
    bulb: '<path d="M9.5 18h5M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18"/>',
    link: '<path d="M10 14a4 4 0 0 0 6 .4l2.5-2.5a4 4 0 0 0-5.7-5.7L11.5 7.5"/><path d="M14 10a4 4 0 0 0-6-.4l-2.5 2.5a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
    external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    'thumb-up': '<path d="M7 10v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3Z"/><path d="M7 10l4-7a2.2 2.2 0 0 1 2.6 1.3L14 8h5a2 2 0 0 1 2 2.4l-1.2 7A2 2 0 0 1 17.8 19H7"/>',
    'thumb-down': '<path d="M17 14V4h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-3Z"/><path d="M17 14l-4 7a2.2 2.2 0 0 1-2.6-1.3L10 16H5a2 2 0 0 1-2-2.4l1.2-7A2 2 0 0 1 6.2 5H17"/>',
    rocket: '<path d="M5 15c-1 1.5-1.5 4.5-1.5 4.5s3-.5 4.5-1.5c.8-.5.9-1.6.2-2.3-.7-.7-1.8-.6-2.3.2Z"/><path d="M9 13.5C8.5 9 11 4.5 16.5 3c1.5 5.5-2.5 8-7 7.5Z"/><circle cx="14.5" cy="9.5" r="1.6"/>',
    mindmap: '<rect x="3" y="10" width="5" height="4" rx="1"/><rect x="16" y="4" width="5" height="4" rx="1"/><rect x="16" y="16" width="5" height="4" rx="1"/><path d="M8 12h3a3 3 0 0 0 3-3V8h2M8 12h3a3 3 0 0 1 3 3v1h2"/>',
    route: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.5"/>',
    // 关于我们页补充
    mountain: '<path d="m3 19 6-10 4 6 2.5-3.5L21 19Z"/><path d="m8.5 9 1.8-3 1.7 3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    diamond: '<path d="m12 3 8 6-8 12L4 9Z"/><path d="M4 9h16M9 9l3 12M15 9l-3 12"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    handshake: '<path d="m3 12 4-4 4 2 3-2 3 3 4-1v6l-4 2-4-2-3 2-3-3-4 1Z"/><path d="M11 10l3 3M9 13l2 2"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7 9.2 3.8 3.8 0 0 0 7 18Z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6Z"/><path d="m9 12 2 2 4-4"/>',
    brain: '<path d="M10 4a2.6 2.6 0 0 0-2.6 2.6A2.8 2.8 0 0 0 6 12a2.6 2.6 0 0 0 1.4 4.4V18a2 2 0 0 0 2.6 1.9"/><path d="M14 4a2.6 2.6 0 0 1 2.6 2.6A2.8 2.8 0 0 1 18 12a2.6 2.6 0 0 1-1.4 4.4V18a2 2 0 0 1-2.6 1.9"/><path d="M12 5v14M9.5 9h2M12.5 13h2"/>',
    build: '<rect x="3" y="4" width="18" height="17" rx="1.5"/><path d="M3 9h18M8 4v5M16 4v5M7 13h.01M11 13h.01M15 13h.01M7 17h.01M11 17h.01M15 17h.01"/>',
  };

  window.QL_ICONS = P;

  window.qlIcon = function (name, cls) {
    const body = P[name] || P.info;
    return `<svg class="icon ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };

  /* 自动渲染所有 [data-icon] 节点 */
  function enhanceIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach((el) => {
      if (el.dataset.iconDone) return;
      el.innerHTML = window.qlIcon(el.dataset.icon);
      el.dataset.iconDone = '1';
    });
  }

  /* 顶栏滚动加底色 */
  function initHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* 动态渲染后可手动触发图标注入 */
  window.qlEnhanceIcons = enhanceIcons;

  /* ============ 青绿山水地图主题（首页/地图页/成果页/详情页共用） ============ */
  window.qlMapTheme = {
    /* 按数值插值：浅苔绿 → 深青玉；卫星档走墨蓝 */
    regionColor(v, min, max, satellite) {
      const t = (v - min) / Math.max(1, (max - min));
      if (satellite) return `rgba(31, 85, 122, ${0.34 + t * 0.3})`;
      const r = Math.round(201 - t * 118);
      const g = Math.round(226 - t * 72);
      const b = Math.round(201 - t * 61);
      return `rgba(${r}, ${g}, ${b}, ${0.62 + t * 0.26})`;
    },
    borderColor(satellite) { return satellite ? '#d6e5ef' : '#2f7d6e'; },
    labelColor(satellite) { return satellite ? '#eaf4fb' : '#234b43'; },
    /* 地标：朱砂水滴钉（ECharts 内置 pin 符号） */
    pinSymbol: 'pin',
    pinColor: '#c8402f',
    bubbleColor(satellite) { return satellite ? 'rgba(125,211,252,0.65)' : 'rgba(47,109,150,0.5)'; },
    /* 山水风半透明青绿板：弱化数值色差（原型各市绿色基本均匀），让舞台远山云海背景透出来 */
    regionFill(v, min, max) {
      const t = ((v - min) / Math.max(1, max - min)) * 0.5;
      const r = Math.round(176 - t * 86);
      const g = Math.round(205 - t * 62);
      const b = Math.round(182 - t * 48);
      return `rgba(${r}, ${g}, ${b}, ${0.52 + t * 0.16})`;
    },
  };

  /* ============ 纯白底点景插画 -> 透明底 dataURL（首页/地图页共用，全局缓存） ============
   * 高阈值抠白：min(r,g,b)≥245 全透、225-245 渐变保边，浅灰主体不被误伤；256px 降采样 */
  const cutoutCache = new Map();
  window.qlCutoutWhite = function cutoutWhite(src) {
    if (cutoutCache.has(src)) return Promise.resolve(cutoutCache.get(src));
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const S = 256;
        const cv = document.createElement('canvas');
        cv.width = S; cv.height = S;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, S, S);
        const imgData = ctx.getImageData(0, 0, S, S);
        const out = ctx.createImageData(S, S);
        for (let i = 0; i < imgData.data.length; i += 4) {
          const r = imgData.data[i], g = imgData.data[i + 1], b = imgData.data[i + 2];
          out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b;
          const m = Math.min(r, g, b);
          if (m >= 245) out.data[i + 3] = 0;
          else if (m >= 225) out.data[i + 3] = Math.round(((245 - m) / 20) * 255);
          else out.data[i + 3] = 255;
        }
        ctx.putImageData(out, 0, 0);
        const url = 'image://' + cv.toDataURL('image/png');
        cutoutCache.set(src, url);
        resolve(url);
      };
      img.onerror = () => { cutoutCache.set(src, ''); resolve(''); };
      img.src = src;
    });
  };

  /* ============ 站点骨架（顶栏 / TabBar / 页脚）统一注入 ============ */
  const NAV_ITEMS = [
    { key: 'home', label: '首页', href: 'index.html' },
    { key: 'map', label: '文化地图', href: 'map.html' },
    { key: 'entries', label: '文化条目', href: 'entries.html' },
    { key: 'ai', label: 'AI助手', href: 'ai.html' },
    { key: 'works', label: '学生成果', href: 'works.html' },
    { key: 'teacher', label: '教师策展', href: 'teacher.html' },
    { key: 'about', label: '关于我们', href: 'about.html' },
  ];

  function headerHTML(active, userMode) {
    const nav = NAV_ITEMS.map((n) =>
      `<a href="${n.href}" class="${n.key === active ? 'is-active' : ''}">${n.label}</a>`).join('');
    const actions = userMode
      ? `
          <button class="header-bell" type="button" aria-label="消息通知" data-pending="消息中心">
            <span data-icon="bell"></span>
            <b class="header-bell__badge">3</b>
          </button>
          <a class="header-user" href="teacher.html" data-pending="个人中心">
            <img class="header-user__avatar" src="assets/img/extras/teacher-avatar.jpeg" alt="王老师">
            <span class="header-user__text">
              <b>王老师</b>
              <small>济南市历城中学</small>
            </span>
          </a>`
      : `
          <button class="btn btn--ghost" type="button" data-pending="登录">登录</button>
          <button class="btn btn--primary" type="button" data-pending="注册">注册</button>`;
    return `
      <div class="header-inner">
        <a class="brand" href="index.html" aria-label="齐鲁拾遗首页">
          <img class="brand__emblem" src="assets/img/brand/emblem.svg" alt="">
          <span class="brand__text">
            <span class="brand__name">齐鲁拾遗</span>
            <span class="brand__sub">齐鲁乡土活态文化数字中枢</span>
          </span>
        </a>
        <nav class="main-nav" aria-label="主导航">${nav}</nav>
        <div class="header-actions">
          <form class="search-box" role="search" data-search>
            <input type="search" placeholder="搜索你感兴趣的齐鲁文化…" aria-label="搜索齐鲁文化">
            <button class="search-box__btn" type="submit" aria-label="搜索" data-icon="search"></button>
          </form>
          <button class="header-scan" type="button" aria-label="扫一扫" data-pending="扫一扫" data-icon="scan"></button>
          ${actions}
        </div>
      </div>`;
  }

  /* ============ 统一大 Hero（与首页 .hero 同规格） ============ */
  function poemHTML(line4) {
    return `
      <div class="hero__poem" aria-hidden="true">
        <p>从山到海</p>
        <p>从历史到生活</p>
        <p>这里是齐鲁</p>
        <p>${line4 || '也是我们的家乡'}</p>
      </div>`;
  }

  /* 品牌 Hero：毛笔“齐鲁拾遗”+ 全站统一标语（学生成果/教师/详情页用） */
  function brandHeroHTML(attrs) {
    const a = attrs || {};
    return `
      <section class="hero hero--brand ${a.class || ''}">
        <div class="hero__inner">
          <h1 class="hero__title">
            齐鲁拾遗
            <span class="seal seal--sm">${a.seal || '拾遗'}</span>
          </h1>
          <p class="hero__slogan">让民间的声音，被看见 <i class="dot">·</i> 让齐鲁的故事，被续写</p>
          <p class="hero__sub">—— ${a.sub || '人工智能 + 在地化 + 共建式 · 齐鲁乡土活态文化数字中枢'} ——</p>
        </div>
        ${poemHTML(a.poem4)}
      </section>`;
  }

  /* 命名 Hero：毛笔页面名（关于/AI/地图/条目页用） */
  function titledHeroHTML(attrs) {
    const a = attrs || {};
    const title = a.latin
      ? `${(a.titlePre || '').replace(/·/g, '<span class="hero-title-sep">·</span>')}<span class="hero-latin">${a.latin}</span>${a.titlePost || ''}`
      : a.title;
    return `
      <section class="hero hero--titled ${a.class || ''}">
        <div class="hero__inner">
          <h1 class="hero__title">
            ${title}
            <span class="seal seal--sm">${a.seal || '拾遗'}</span>
          </h1>
          <p class="hero__slogan">${a.slogan || ''}</p>
          ${a.sub ? `<p class="hero__sub">—— ${a.sub} ——</p>` : ''}
        </div>
        ${poemHTML(a.poem4)}
      </section>`;
  }

  function tabbarHTML(active) {
    const items = [
      { key: 'home', label: '首页', icon: 'home', href: 'index.html' },
      { key: 'map', label: '地图', icon: 'map-pin', href: 'map.html' },
      { key: 'entries', label: '条目', icon: 'list', href: 'entries.html' },
      { key: 'ai', label: 'AI助手', icon: 'robot', href: 'ai.html' },
      { key: 'me', label: '我的', icon: 'user', href: '#', pending: '个人中心' },
    ];
    // 教师工作台 TabBar（对照手机版5 原型）：首页 / 教师工作台 / 地图(罗盘) / 条目 / 我的
    if (active === 'teacher') {
      items.splice(1, 0, { key: 'teacher', label: '教师工作台', icon: 'map-pin', href: 'teacher.html' });
      const mapItem = items.find((i) => i.key === 'map');
      if (mapItem) mapItem.icon = 'compass';
      const aiIdx = items.findIndex((i) => i.key === 'ai');
      if (aiIdx > -1) items.splice(aiIdx, 1); // 移除 AI 助手，保持 5 项
    }
    return items.map((i) =>
      `<a href="${i.href}" class="${i.key === active ? 'is-active' : ''}" ${i.pending ? `data-pending="${i.pending}"` : ''}>
        <span data-icon="${i.icon}"></span>${i.label}
      </a>`).join('');
  }

  function footerHTML() {
    return `
      <div class="footer-inner">
        <div class="footer-brand">
          <a class="brand" href="index.html">
            <img class="brand__emblem" src="assets/img/brand/emblem.svg" alt="" width="44" height="44">
            <span class="brand__text">
              <span class="brand__name">齐鲁拾遗</span>
              <span class="brand__sub">齐鲁乡土活态文化数字中枢</span>
            </span>
          </a>
          <p>让民间的声音，被看见；让齐鲁的故事，被续写。<br>用数字技术守护乡土记忆，用青年力量传承文化基因。</p>
        </div>
        <div class="footer-col">
          <h4>快速导航</h4>
          <ul>
            <li><a href="index.html">平台首页</a></li>
            <li><a href="map.html">文化地图</a></li>
            <li><a href="entries.html">文化条目</a></li>
            <li><a href="ai.html">AI 助手</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>文化分类</h4>
          <ul>
            <li><a href="#" data-pending="岁时礼俗">岁时礼俗</a></li>
            <li><a href="#" data-pending="老家味道">老家味道</a></li>
            <li><a href="#" data-pending="街头巷尾">街头巷尾</a></li>
            <li><a href="#" data-pending="齐鲁乡音">齐鲁乡音</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>帮助支持</h4>
          <ul>
            <li><a href="about.html">关于我们</a></li>
            <li><a href="#" data-pending="登录">登录 / 注册</a></li>
            <li><a href="#" data-pending="投稿指南">条目投稿指南</a></li>
            <li><a href="#" data-pending="联系我们">联系我们</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        © 2026 齐鲁拾遗 <span>|</span> 人工智能 + 在地化 + 共建式 <span>|</span> 齐鲁乡土活态文化数字中枢
      </div>`;
  }

  function renderChrome() {
    const header = document.querySelector('[data-site-header]');
    if (header) {
      header.outerHTML = `<header class="site-header">${headerHTML(header.dataset.active, header.dataset.user)}</header>`;
    }
    /* 统一大 Hero：data-hero="brand" | "titled" */
    const hero = document.querySelector('[data-hero]');
    if (hero) {
      const attrs = hero.dataset;
      const html = attrs.hero === 'brand' ? brandHeroHTML(attrs) : titledHeroHTML(attrs);
      hero.outerHTML = html;
    }
    const tabbar = document.querySelector('[data-site-tabbar]');
    if (tabbar) {
      tabbar.outerHTML = `<nav class="tabbar" aria-label="移动端导航">${tabbarHTML(tabbar.dataset.active)}</nav>`;
    }
    const footer = document.querySelector('[data-site-footer]');
    if (footer) {
      footer.outerHTML = `<footer class="site-footer">${footerHTML()}</footer>`;
    }
  }

  /* 简易 toast */
  function toast(msg) {
    let el = document.querySelector('.ql-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ql-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('is-show'), 2200);
  }
  window.qlToast = toast;

  document.addEventListener('DOMContentLoaded', () => {
    renderChrome();
    enhanceIcons();
    initHeader();
    // 占位交互：未铺页面的导航入口给出提示
    document.body.addEventListener('click', (e) => {
      const pending = e.target.closest('[data-pending]');
      if (pending) {
        e.preventDefault();
        toast(`「${pending.dataset.pending}」页面将在后续批次交付`);
      }
    });
    // 全站搜索（含动态注入的顶栏表单）
    document.addEventListener('submit', (e) => {
      const form = e.target.closest('form[data-search]');
      if (!form) return;
      e.preventDefault();
      const kw = form.querySelector('input').value.trim();
      toast(kw ? `正在检索「${kw}」相关条目…` : '请输入感兴趣的齐鲁文化关键词');
    });
  });
})();
