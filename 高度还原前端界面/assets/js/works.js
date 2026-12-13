/* ================================================================
 * works.js — 学生成果页：六指标 / 作品展 / 覆盖地图 / 环图 / 成长曲线 / 关系网
 * 依赖：echarts、SHANDONG_GEO、SHANDONG_CENTROIDS、QL_DATA、qlEnhanceIcons
 * ================================================================ */
(function () {
  'use strict';
  const D = window.QL_DATA;
  const charts = [];
  const track = (c) => { charts.push(c); return c; };

  /* ---------- 六指标 ---------- */
  function renderStats() {
    document.getElementById('worksStats').innerHTML = D.WORKS_STATS.map((s) => `
      <article class="stat-card">
        <span class="stat-card__ico" data-icon="${s.icon}"></span>
        <div class="stat-card__txt">
          <div class="stat-card__num">${s.value}</div>
          <div class="stat-card__label">${s.label}</div>
          <div class="stat-card__sub">${s.sub}</div>
        </div>
      </article>`).join('');
  }

  /* ---------- 优秀作品展 ---------- */
  let activeTab = 'all';
  function renderTabs() {
    const el = document.getElementById('workTabs');
    el.innerHTML = D.WORKS_TABS
      .map((t) => `<button type="button" role="tab" class="${t.key === activeTab ? 'is-active' : ''}" data-key="${t.key}">${t.name}</button>`)
      .join('');
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      activeTab = btn.dataset.key;
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderWorks();
    });
  }

  /* 头像：有照片用照片，否则姓氏字牌兜底 */
  function avatarHTML(name, avatar, cls) {
    if (avatar) {
      return `<span class="avatar avatar--photo ${cls || ''}"><img src="${avatar}" alt="${name}" loading="lazy"></span>`;
    }
    return `<span class="avatar ${cls || ''}" style="background:${D.avatarTone(name)}">${name.charAt(0)}</span>`;
  }

  function renderWorks() {
    const list = activeTab === 'all' ? D.WORKS : D.WORKS.filter((w) => w.type === activeTab);
    document.getElementById('workGrid').innerHTML = list.map((w) => `
      <article class="work-card" data-pending>
        <div class="work-card__cover">
          <img src="${w.img}" alt="${w.title}" loading="lazy">
          <span class="work-badge" data-tone="${w.tone}">${w.badge}</span>
        </div>
        <div class="work-card__body">
          <h3 class="work-card__title">${w.title}</h3>
          <p class="work-card__desc">${w.desc}</p>
          <div class="work-card__author">
            ${avatarHTML(w.author, w.avatar)}
            <div class="work-card__who">
              <b>${w.author}</b>
              <small><span class="work-card__school">${w.school}</span><span class="work-card__course">《${w.course}》</span></small>
            </div>
          </div>
          <div class="work-card__stats">
            <span class="meta-item"><span data-icon="eye"></span>${w.views}</span>
            <span class="meta-item"><span data-icon="heart"></span>${w.likes}</span>
            <span class="meta-item meta-item--comment"><span data-icon="edit"></span>${w.comments}</span>
          </div>
        </div>
      </article>`).join('');
    document.getElementById('workEmpty').hidden = list.length > 0;
    window.qlEnhanceIcons();
  }

  /* ---------- 作品覆盖地市地图（青绿水墨风） ---------- */
  function initMap() {
    if (!window.echarts || !window.SHANDONG_GEO) return;
    const el = document.getElementById('worksMap');
    const chart = track(echarts.init(el));
    echarts.registerMap('sd-works', window.SHANDONG_GEO);

    const centroidOf = {};
    window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
    const points = Object.keys(D.CITY_COUNTS).map((name) => {
      const c = centroidOf[name];
      return c ? { name, value: [...c, D.CITY_COUNTS[name]] } : null;
    }).filter(Boolean);

    chart.setOption({
      tooltip: {
        trigger: 'item',
        formatter: (p) => (p.seriesType === 'scatter' ? `${p.name}<br/>作品 <b>${p.value[2]}</b> 件` : p.name),
      },
      geo: {
        map: 'sd-works',
        roam: false,
        label: { show: true, fontSize: 9, color: '#255a50' },
        itemStyle: {
          areaColor: '#79b8a4',
          borderColor: 'rgba(255,254,251,0.9)',
          borderWidth: 1.2,
          shadowColor: 'rgba(37, 90, 80, 0.18)',
          shadowBlur: 10,
        },
        emphasis: {
          label: { color: '#163850', fontWeight: 800 },
          itemStyle: { areaColor: '#4e9b85' },
        },
      },
      series: [{
        name: '作品数量',
        type: 'scatter',
        coordinateSystem: 'geo',
        data: points,
        symbolSize: (v) => Math.max(6, Math.sqrt(v[2]) * 1.55),
        itemStyle: { color: 'rgba(56, 130, 196, 0.92)', borderColor: '#fff', borderWidth: 1.2 },
        emphasis: { scale: 1.25 },
        z: 3,
      }],
    });
  }

  /* ---------- 课程来源环图 ---------- */
  function initCourse() {
    if (!window.echarts) return;
    const colors = ['#2f6d96', '#7daac8', '#358a7a', '#74c0b0', '#4d88ae', '#9aabb2'];
    const total = D.COURSE_SOURCES.reduce((a, b) => a + b.value, 0);

    document.getElementById('courseLegend').innerHTML = D.COURSE_SOURCES.map((c, i) => `
      <li>
        <i style="background:${colors[i]}"></i>${c.name}
        <b>${c.value}</b><small>${Math.round((c.value / total) * 100)}%</small>
      </li>`).join('');

    const chart = track(echarts.init(document.getElementById('courseChart')));
    chart.setOption({
      color: colors,
      title: {
        text: '1,280',
        subtext: '作品总数',
        left: 'center',
        top: 'center',
        textStyle: { fontSize: 21, fontWeight: 800, color: '#1a4563' },
        subtextStyle: { fontSize: 11.5, color: '#788991' },
        itemGap: 2,
      },
      series: [{
        type: 'pie',
        radius: ['50%', '74%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        data: D.COURSE_SOURCES,
      }],
    });
  }

  /* ---------- 学生成长曲线 ---------- */
  function initGrowth() {
    if (!window.echarts) return;
    const S = D.GROWTH_SERIES;
    const endTag = (color) => ({
      show: true,
      formatter: (p) => p.value.toLocaleString('en-US'),
      color: '#fff',
      fontSize: 11,
      fontWeight: 800,
      backgroundColor: color,
      borderRadius: 5,
      padding: [4, 7],
    });
    const line = (name, data, color) => ({
      name,
      type: 'line',
      smooth: false,
      symbol: 'circle',
      symbolSize: 7,
      data,
      lineStyle: { width: 2.5, color },
      itemStyle: { color },
      endLabel: endTag(color),
    });

    const chart = track(echarts.init(document.getElementById('growthChart')));
    chart.setOption({
      color: ['#2f6d96', '#358a7a', '#b98a48'],
      legend: {
        top: 0,
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { fontSize: 11, color: '#5a6d76' },
      },
      grid: { left: 44, right: 52, top: 42, bottom: 28 },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: D.GROWTH_MONTHS,
        axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisTick: { show: false },
        axisLabel: { color: '#788991', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 1500,
        interval: 300,
        splitLine: { lineStyle: { type: 'dashed', color: 'rgba(28,43,51,0.1)' } },
        axisLabel: { color: '#9aabb2', fontSize: 11 },
      },
      series: [
        line('参与学生数', S.students, '#2f6d96'),
        line('作品发布数', S.works, '#358a7a'),
        line('累计浏览量（×1000）', S.views, '#b98a48'),
      ],
    });
  }

  /* ---------- 续写关系网（CSS 径向布局 + SVG 连线） ---------- */
  const NODE_POS = [
    { x: 50, y: 9 },    // 济南 · 古城记忆（顶）
    { x: 79, y: 23 },   // 威海 · 海洋文化
    { x: 81, y: 53 },   // 青岛 · 城市变迁
    { x: 71, y: 88 },   // 临沂 · 红色记忆
    { x: 26, y: 88 },   // 菏泽 · 民俗艺术
    { x: 16, y: 53 },   // 泰安 · 泰山文化
  ];
  function initNetwork() {
    const box = document.getElementById('netGraph');
    const svg = box.querySelector('.net-graph__lines');
    svg.innerHTML = NODE_POS.map((p) =>
      `<line x1="50" y1="50" x2="${p.x}" y2="${p.y}" />`).join('');

    const nodes = D.NETWORK_NODES.map((n, i) => {
      const p = NODE_POS[i];
      const ch = n.name.split('·')[0].trim().charAt(0);
      const avatar = n.avatar
        ? `<span class="avatar avatar--photo"><img src="${n.avatar}" alt="${n.name}" loading="lazy"></span>`
        : `<span class="avatar" style="background:${D.avatarTone(n.name)}">${ch}</span>`;
      return `
        <div class="net-node" style="--x:${p.x}%;--y:${p.y}%" data-pending>
          ${avatar}
          <span>
            <b>${n.name}</b>
            <small>${n.times}次合作</small>
          </span>
        </div>`;
    }).join('');
    box.insertAdjacentHTML('beforeEnd', nodes);
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderStats();
    renderTabs();
    renderWorks();
    initMap();
    initCourse();
    initGrowth();
    initNetwork();
    window.qlEnhanceIcons();
    window.addEventListener('resize', () => charts.forEach((c) => c.resize()));
  });
})();
