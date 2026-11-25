/* ================================================================
 * home.js — 首页渲染：分类/数据/动态/条目流 + ECharts 水墨山东地图
 * 依赖：echarts、SHANDONG_GEO、SHANDONG_CENTROIDS、QL_DATA、qlIcon/qlEnhanceIcons
 * ================================================================ */
(function () {
  'use strict';

  const D = window.QL_DATA;

  /* ---------- 七大分类 ---------- */
  function renderCategories() {
    const el = document.getElementById('categoryStrip');
    el.innerHTML = D.CATEGORIES.map((c) => `
      <article class="cat-card" data-cat="${c.key}" data-pending="${c.name}">
        <div class="cat-card__img"><img src="${c.img}" alt="${c.name}" loading="lazy"></div>
        <div class="cat-card__body">
          <div class="cat-card__head">
            <span class="cat-card__icon" data-icon="${c.icon}"></span>
            <span class="cat-card__name">${c.name}</span>
          </div>
          <p class="cat-card__desc">${c.desc}</p>
        </div>
      </article>`).join('');
  }

  /* ---------- 平台数据 ---------- */
  function renderStats() {
    const el = document.getElementById('statGrid');
    el.innerHTML = D.PLATFORM_STATS.map((s) => `
      <div class="stat-item">
        <div class="stat-item__icon" data-icon="${s.icon}"></div>
        <div class="stat-item__value">${s.value}</div>
        <div class="stat-item__label">${s.label}</div>
      </div>`).join('');
  }

  /* ---------- 最新动态（桌面全年份 / 移动短日期，CSS 切换） ---------- */
  function renderNews() {
    const el = document.getElementById('newsList');
    el.innerHTML = D.NEWS.map((n) => `
      <li class="news-item" data-pending="动态详情">
        <span class="news-item__dot" data-tone="${n.tone}"></span>
        <span class="news-item__text">${n.text}</span>
        <span class="news-item__date news-item__date--full">${n.date}</span>
        <span class="news-item__date news-item__date--short">${n.date.slice(5)}</span>
      </li>`).join('');
  }

  /* ---------- 条目 Tab + 卡片流 ---------- */
  function renderEntryTabs() {
    const el = document.getElementById('entryTabs');
    el.innerHTML = D.ENTRY_TABS.map((t, i) =>
      `<button type="button" role="tab" class="${i === 0 ? 'is-active' : ''}">${t}</button>`).join('');
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  }

  function entryCardHTML(item, mobile) {
    const author = mobile
      ? `<span class="avatar avatar--sm" style="background:${D.avatarTone(item.author)}">${item.author.charAt(0)}</span>
         <span><b>${item.author}</b></span>`
      : `<span class="avatar avatar--sm" style="background:${D.avatarTone(item.author)}">${item.author.charAt(0)}</span>
         <span><b>${item.author}</b> · 《${item.course}》</span>`;
    return `
      <a class="entry-card" href="entry.html">
        <div class="entry-card__cover">
          <img src="${item.img}" alt="${item.title}" loading="lazy">
          <span class="tag tag--${item.cat}">${item.catName}</span>
        </div>
        <h3 class="entry-card__title">${item.title}</h3>
        <div class="entry-card__author">${author}</div>
        <div class="entry-card__meta">
          <span class="meta-item"><span data-icon="eye"></span>${item.views}</span>
          <span class="meta-item"><span data-icon="heart"></span>${item.likes}</span>
        </div>
      </a>`;
  }

  function renderEntries() {
    document.getElementById('entryGrid').innerHTML = D.ENTRIES.map((i) => entryCardHTML(i, false)).join('');
    const mTabs = document.getElementById('entryTabsMobile');
    const mGrid = document.getElementById('entryGridMobile');
    if (mTabs) {
      mTabs.innerHTML = D.MOBILE_ENTRY_TABS.map((t, i) =>
        `<button type="button" role="tab" class="${i === 0 ? 'is-active' : ''}">${t}</button>`).join('');
      mTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        mTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    }
    if (mGrid) mGrid.innerHTML = D.MOBILE_ENTRIES.map((i) => entryCardHTML(i, true)).join('');
  }

  /* ---------- 筛选 chips 单选 ---------- */
  function initChips() {
    document.querySelectorAll('[data-chip-group]').forEach((group) => {
      group.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        group.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
      });
    });
    document.querySelectorAll('.filter-tabs').forEach((tabs) => {
      tabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.dataset.pending) return;
        tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });
  }

  /* ---------- 筛选面板搜索按钮（表单提交由 common.js 统一处理）---------- */
  function initSearch() {
    const btn = document.querySelector('[data-search-btn]');
    if (btn) btn.addEventListener('click', () => window.qlToast('条目检索将在文化条目页接入完整结果'));
  }

  /* ---------- ECharts 水墨山东地图 ---------- */
  let chart = null;
  let satellite = false;

  function cityShort(name) { return name.replace(/市$/, ''); }

  function buildMapOption() {
    const T = window.qlMapTheme;
    const el = document.getElementById('mapChart');
    // 移动双列下地图卡很窄：居中布局、收紧字号、隐藏地标文字避免与 pin 重叠
    const narrow = !!el && el.clientWidth < 420;
    const counts = D.CITY_COUNTS;
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));
    // 青绿山水配色：浅苔绿 → 深青玉，数量越多越浓
    const regions = Object.keys(counts).map((name) => ({
      name,
      itemStyle: { areaColor: T.regionColor(counts[name], min, max, satellite) },
    }));

    const centroidOf = {};
    window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });

    const bubbles = Object.entries(counts).map(([name, v]) => ({
      name: cityShort(name),
      value: [...centroidOf[name], v],
    }));

    const landmarks = D.CITY_LANDMARKS
      .filter((lm) => centroidOf[lm.city])
      .map((lm) => ({
        name: lm.name,
        city: cityShort(lm.city),
        value: centroidOf[lm.city],
      }));

    return {
      animationDuration: 900,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(253,251,245,0.96)',
        borderColor: '#e9dfc6',
        borderWidth: 1,
        textStyle: { color: '#2c3e48', fontSize: 13 },
        padding: [10, 14],
        formatter: (p) => {
          if (p.seriesType === 'effectScatter') {
            return `<b>${p.data.name}</b><br/>地标城市：${p.data.city}`;
          }
          if (p.seriesType === 'scatter') {
            return `<b>${p.name}市</b><br/>文化条目：<b>${p.data.value[2]}</b> 条`;
          }
          const v = counts[p.name];
          return v ? `<b>${p.name}</b><br/>文化条目：<b>${v}</b> 条` : p.name;
        },
      },
      geo: {
        map: 'shandong',
        roam: false,
        layoutCenter: narrow ? ['50%', '50%'] : ['50%', '52%'],
        layoutSize: narrow ? '102%' : '96%',
        regions,
        itemStyle: {
          borderColor: T.borderColor(satellite),
          borderWidth: 1.2,
          shadowColor: satellite ? 'rgba(16,42,61,0.4)' : 'rgba(47,125,110,0.32)',
          shadowBlur: 14,
          shadowOffsetY: 6,
        },
        emphasis: {
          itemStyle: { areaColor: satellite ? 'rgba(47,109,150,0.55)' : 'rgba(41,133,105,0.78)' },
          label: { color: satellite ? '#102a3d' : '#163d36', fontWeight: 800 },
        },
        select: { disabled: true },
        label: {
          show: true,
          color: T.labelColor(satellite),
          fontSize: narrow ? 9.5 : 12,
          fontWeight: 600,
          formatter: (p) => cityShort(p.name),
          textShadowColor: 'rgba(255,255,255,0.85)',
          textShadowBlur: 4,
        },
      },
      series: [
        {
          name: '文化条目分布',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: bubbles,
          symbolSize: (val) => 4 + Math.sqrt(val[2]) * 0.42,
          itemStyle: {
            color: T.bubbleColor(satellite),
            borderColor: 'rgba(255,255,255,0.85)',
            borderWidth: 1,
          },
          emphasis: { scale: 1.25 },
          z: 5,
        },
        {
          name: '重点地标',
          type: 'effectScatter',
          coordinateSystem: 'geo',
          data: landmarks,
          symbol: T.pinSymbol,
          symbolSize: narrow ? 15 : 22,
          rippleEffect: { brushType: 'stroke', scale: 2.6, period: 4 },
          itemStyle: { color: T.pinColor, shadowColor: 'rgba(200,64,47,0.5)', shadowBlur: 8 },
          label: {
            show: !narrow,
            position: 'right',
            formatter: '{b}',
            color: '#8c2a21',
            fontSize: 11.5,
            fontWeight: 700,
            textShadowColor: '#fff',
            textShadowBlur: 4,
          },
          z: 8,
        },
      ],
    };
  }

  function initMap() {
    const el = document.getElementById('mapChart');
    if (!el || !window.echarts || !window.SHANDONG_GEO) return;
    echarts.registerMap('shandong', window.SHANDONG_GEO);
    chart = echarts.init(el, null, { renderer: 'canvas' });
    chart.setOption(buildMapOption());

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);

    document.querySelectorAll('.map-toggle button').forEach((btn) => {
      btn.addEventListener('click', () => {
        satellite = btn.dataset.layer === 'satellite';
        document.querySelectorAll('.map-toggle button').forEach((b) =>
          b.classList.toggle('is-active', b === btn));
        document.querySelector('.map-card').classList.toggle('is-satellite', satellite);
        chart.setOption(buildMapOption(), true);
      });
    });
  }

  /* ---------- 启动 ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    renderCategories();
    renderStats();
    renderNews();
    renderEntryTabs();
    renderEntries();
    window.qlEnhanceIcons();
    initChips();
    initSearch();
    initMap();
  });
})();
