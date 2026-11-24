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

  /* ---------- 最新动态 ---------- */
  function renderNews() {
    const el = document.getElementById('newsList');
    el.innerHTML = D.NEWS.map((n) => `
      <li class="news-item" data-pending="动态详情">
        <span class="news-item__dot" data-tone="${n.tone}"></span>
        <span class="news-item__text">${n.text}</span>
        <span class="news-item__date">${n.date.slice(5)}</span>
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

  function renderEntries() {
    const el = document.getElementById('entryGrid');
    el.innerHTML = D.ENTRIES.map((item) => `
      <article class="entry-card" data-pending="${item.title}">
        <div class="entry-card__cover">
          <img src="${item.img}" alt="${item.title}" loading="lazy">
          <span class="tag tag--${item.cat}">${item.catName}</span>
        </div>
        <h3 class="entry-card__title">${item.title}</h3>
        <div class="entry-card__author">
          <span class="avatar avatar--sm" style="background:${D.avatarTone(item.author)}">${item.author.charAt(0)}</span>
          <span><b>${item.author}</b> · 《${item.course}》</span>
        </div>
        <div class="entry-card__meta">
          <span class="meta-item"><span data-icon="eye"></span>${item.views}</span>
          <span class="meta-item"><span data-icon="heart"></span>${item.likes}</span>
        </div>
      </article>`).join('');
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

  /* ---------- 搜索（mock）---------- */
  function initSearch() {
    document.querySelectorAll('form[data-search]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const kw = form.querySelector('input').value.trim();
        window.qlToast(kw ? `正在检索「${kw}」相关条目…` : '请输入感兴趣的齐鲁文化关键词');
      });
    });
    const btn = document.querySelector('[data-search-btn]');
    if (btn) btn.addEventListener('click', () => window.qlToast('条目检索将在文化条目页接入完整结果'));
  }

  /* ---------- ECharts 水墨山东地图 ---------- */
  let chart = null;
  let satellite = false;

  function cityShort(name) { return name.replace(/市$/, ''); }

  function buildMapOption() {
    const counts = D.CITY_COUNTS;
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));
    // 按条目数量插值青绿深浅（数量越多越浓）
    const mix = (v) => {
      const t = (v - min) / Math.max(1, (max - min));
      const alpha = 0.22 + t * 0.3;
      return satellite
        ? `rgba(31, 85, 122, ${0.38 + t * 0.28})`
        : `rgba(74, 166, 148, ${alpha})`;
    };
    const regions = Object.keys(counts).map((name) => ({
      name,
      itemStyle: { areaColor: mix(counts[name]) },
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
        layoutCenter: ['50%', '52%'],
        layoutSize: '96%',
        regions,
        itemStyle: {
          borderColor: satellite ? '#d6e5ef' : '#1f557a',
          borderWidth: 1.1,
          shadowColor: 'rgba(31, 85, 122, 0.28)',
          shadowBlur: 14,
          shadowOffsetY: 6,
        },
        emphasis: {
          itemStyle: { areaColor: 'rgba(47,109,150,0.5)' },
          label: { color: '#102a3d', fontWeight: 800 },
        },
        select: { disabled: true },
        label: {
          show: true,
          color: '#1c2b33',
          fontSize: 12,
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
            color: satellite ? 'rgba(125,211,252,0.6)' : 'rgba(47,109,150,0.42)',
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
          symbolSize: 11,
          rippleEffect: { brushType: 'stroke', scale: 3.2, period: 4 },
          itemStyle: { color: '#c8402f', shadowColor: 'rgba(200,64,47,0.5)', shadowBlur: 8 },
          label: {
            show: true,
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
