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
  });
})();
