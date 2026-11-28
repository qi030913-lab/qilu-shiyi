/* ================================================================
 * teacher.js — 教师策展工作台：侧栏 / 功能卡 / 专题 / 精选 / 审核 / 认领 / 数据看板
 * 依赖：echarts、QL_DATA、qlIcon/qlEnhanceIcons、qlToast
 * ================================================================ */
(function () {
  'use strict';
  const D = window.QL_DATA;
  const charts = [];
  const track = (c) => { if (c) charts.push(c); return c; };
  const initChart = (id) => {
    const el = document.getElementById(id);
    if (!el) return null;
    const existed = echarts.getInstanceByDom(el);
    if (existed) return existed;
    return track(echarts.init(el));
  };
  const STATUS_TEXT = { review: '待审核', published: '已发布', pick: '待精选' };

  /* ---------- 侧栏 ---------- */
  function renderMenu() {
    document.getElementById('teacherMenu').innerHTML = D.TEACHER_MENU.map((m) => `
      <a href="#" class="${m.active ? 'is-active' : ''}" ${m.active ? 'aria-current="page"' : 'data-pending'}>
        <span data-icon="${m.icon}"></span>${m.name}
        ${m.badge ? `<span class="side-badge">${m.badge}</span>` : ''}
      </a>`).join('');
  }

  /* ---------- 功能卡 ---------- */
  function renderFuncs() {
    document.getElementById('funcGrid').innerHTML = D.TEACHER_FUNCS.map((f) => `
      <article class="func-card tone-${f.tone} ${f.mobileOnly ? 'func-card--mobile' : ''}" data-pending>
        ${f.badge ? `<span class="func-card__badge">${f.badge}</span>` : ''}
        <span class="func-card__ico" data-icon="${f.icon}"></span>
        <span class="func-card__txt"><b>${f.name}</b><small>${f.desc}</small><small class="func-card__mdesc">${f.mdesc || f.desc}</small></span>
      </article>`).join('');
  }

  /* ---------- 通用 Tab ---------- */
  function bindTabs(el, onChange) {
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      onChange(btn.dataset.key, btn);
    });
  }

  /* ---------- 策展专题 ---------- */
  function renderTopics() {
    const tabs = document.getElementById('topicTabs');
    tabs.innerHTML = D.TOPIC_TABS
      .map((t, i) => `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-key="${t}">${t}</button>`).join('');
    bindTabs(tabs, (key) => {
      if (key !== '策展专题') window.qlToast(`「${key}」视图演示数据建设中`);
    });
    document.getElementById('topicGrid').innerHTML = D.TEACHER_TOPICS.map((t) => `
      <article class="topic-card" data-pending>
        <div class="topic-card__cover"><img src="${t.img}" alt="${t.title}" loading="lazy"></div>
        <div class="topic-card__body">
          <h3 class="topic-card__title">${t.title}</h3>
          <p class="topic-card__desc">${t.desc}</p>
          <div class="topic-card__foot">
            <span class="stage-chip">${t.stage}</span>
            <span class="topic-card__count">${t.count}个条目</span>
            <span class="topic-card__more">···</span>
          </div>
        </div>
      </article>`).join('');
  }

  /* ---------- 精选条目 ---------- */
  function renderPicks() {
    const tabs = document.getElementById('pickTabs');
    tabs.innerHTML = D.PICK_TABS
      .map((t, i) => `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-key="${t}">${t}</button>`).join('');
    bindTabs(tabs, (key) => { if (key !== '已精选(32)') window.qlToast(`「${key}」视图演示数据建设中`); });
    document.getElementById('pickGrid').innerHTML = D.TEACHER_PICKS.map((p) => `
      <article class="pick-card" data-pending>
        <div class="pick-card__cover"><img src="${p.img}" alt="${p.title}" loading="lazy"></div>
        <div class="pick-card__body">
          <h3 class="pick-card__title">${p.title}</h3>
          <p class="pick-card__meta">${p.meta}</p>
          <div class="pick-card__foot">
            <span class="meta-item"><span data-icon="eye"></span>${p.views}</span>
            <span class="meta-item"><span data-icon="heart"></span>${p.likes}</span>
            <span class="pick-tag">已精选</span>
          </div>
        </div>
      </article>`).join('');
  }

  /* ---------- 审核队列（桌面照原型独立列：条目信息/提交学生/提交时间/状态/操作；移动收并为窄行） ---------- */
  function reviewRowHTML(r) {
    const [date, hm] = r.time.split(' ');
    return `
      <div class="review-row" data-status="${r.status}">
        <input type="checkbox" aria-label="选择 ${r.title}">
        <img class="review-thumb" src="${r.img}" alt="" loading="lazy">
        <div class="review-entry">
          <b>${r.title}</b>
          <small class="review-entry__cat">${r.cat}</small>
          <small class="review-entry__meta"><span class="review-entry__who">${r.student} ${r.clazz}</span><span class="review-entry__when">${r.time}</span></small>
        </div>
        <span class="review-col review-col--student"><b>${r.student}</b><small>${r.clazz}</small></span>
        <span class="review-col review-col--time"><b>${date}</b><small>${hm}</small></span>
        <span class="review-row__status-cell"><span class="status-pill status-${r.status}">${STATUS_TEXT[r.status]}</span></span>
        <span class="review-actions">
          ${r.status === 'review'
            ? '<button class="btn btn--primary btn--sm" type="button" data-pending>审核</button><button class="btn btn--ghost btn--sm" type="button" data-pending>详情</button>'
            : r.status === 'published'
              ? '<button class="btn btn--ghost btn--sm" type="button" data-pending>查看</button><button class="btn btn--ghost btn--sm" type="button" data-pending>设为精选</button>'
              : '<button class="btn btn--ghost btn--sm" type="button" data-pending>查看</button><button class="btn btn--ghost btn--sm" type="button" data-pending>取消精选</button>'}
        </span>
        <span class="review-row__chevron" data-icon="chevron-right"></span>
      </div>`;
  }
  function renderReview() {
    const tabs = document.getElementById('reviewTabs');
    tabs.innerHTML = D.REVIEW_TABS.map((t, i) => `
      <button type="button" class="${i === 0 ? 'is-active' : ''}" data-key="${t.key}">
        ${t.name}${t.count ? `<span class="tab-count">${t.count}</span>` : ''}
      </button>`).join('');
    const head = `
      <div class="review-row review-row--head">
        <span></span><span></span><span>条目信息</span><span>提交学生</span><span>提交时间*</span><span>状态</span><span>操作</span>
      </div>`;
    const table = document.getElementById('reviewTable');
    const draw = (key) => {
      const list = key === 'all' ? D.REVIEW_QUEUE : D.REVIEW_QUEUE.filter((r) => r.status === key);
      table.innerHTML = head + list.map(reviewRowHTML).join('');
      window.qlEnhanceIcons();
    };
    bindTabs(tabs, draw);
    draw('review');
  }

  /* ---------- 认领任务 ---------- */
  function renderClaims() {
    const tabs = document.getElementById('claimTabs');
    tabs.innerHTML = D.CLAIM_TABS.map((t, i) => `
      <button type="button" class="${i === 0 ? 'is-active' : ''}" data-key="${t.key}">
        ${t.name} (${t.count})
      </button>`).join('');
    bindTabs(tabs, (key) => {
      if (key !== 'todo') window.qlToast('该状态页签演示数据建设中');
    });
    document.getElementById('claimList').innerHTML = D.CLAIM_TASKS.map((t) => `
      <div class="claim-row" data-pending>
        <img src="${t.img}" alt="" loading="lazy">
        <div class="claim-row__txt">
          <b>${t.title}</b>
          <small><span class="claim-row__meta-text">${t.meta}</span><span class="claim-row__limit">${t.limit}人上限</span></small>
        </div>
        <span class="claim-row__join"><b>${t.joined}</b>人认领 / ${t.limit}人上限</span>
        <button class="btn btn--ghost btn--sm" type="button">查看进度</button>
      </div>`).join('');
  }

  /* ---------- 快捷操作 ---------- */
  function renderQuick() {
    document.getElementById('quickGrid').innerHTML = D.QUICK_ACTIONS.map((q) => `
      <article class="quick-card tone-${q.tone}" data-pending>
        <span class="quick-card__ico" data-icon="${q.icon}"></span>
        <b>${q.name}</b><small>${q.desc}</small>
      </article>`).join('');
  }

  /* ---------- 看板：词云 / TOP5 / 关注名单（纯 DOM） ---------- */
  function renderWordCloud() {
    document.getElementById('wordCloud').innerHTML = D.BOARD_WORDCLOUD
      .map((x, i) => `<span style="font-size:${x.s}px;color:${x.c};transform:rotate(${i % 3 === 0 ? -2 : i % 3 === 1 ? 1.5 : 0}deg)">${x.w}</span>`)
      .join('');
  }
  function renderHard() {
    document.getElementById('hardList').innerHTML = D.BOARD_HARD
      .map((h, i) => `<li><span class="hard-rank">${i + 1}</span><span>${h.q}</span><b>${h.n}</b></li>`).join('');
  }
  function renderWatch() {
    document.getElementById('watchList').innerHTML = D.BOARD_WATCH.map((w) => `
      <li data-pending>
        <span class="avatar" style="background:${D.avatarTone(w.name)}">${w.name.charAt(0)}</span>
        <b>${w.name}</b><small>${w.reason}</small>
      </li>`).join('');
  }
  function renderProfileMeta() {
    const colors = ['#2f6d96', '#4aa694', '#b98a48', '#c8402f'];
    document.getElementById('profileMeta').innerHTML = D.BOARD_PROFILE
      .map((p, i) => `<li><i style="background:${colors[i]}"></i>${p.label}<b>${p.value}</b></li>`).join('');
  }

  /* ---------- 看板图表 ---------- */
  function initProfileChart() {
    const el = document.getElementById('profileChart');
    if (!el || getComputedStyle(el.closest('.board')).display === 'none') return;
    const chart = initChart('profileChart');
    chart.setOption({
      title: {
        text: '36人', subtext: '班级人数', left: 'center', top: 'center',
        textStyle: { fontSize: 20, fontWeight: 800, color: '#1a4563' },
        subtextStyle: { fontSize: 10.5, color: '#788991' }, itemGap: 2,
      },
      series: [{
        type: 'pie', radius: ['68%', '84%'], silent: true,
        label: { show: false }, labelLine: { show: false },
        data: [
          { value: 89, itemStyle: { color: '#2f6d96' } },
          { value: 11, itemStyle: { color: '#e3ebf1' } },
        ],
      }],
    });
  }

  function initUsageChart() {
    const el = document.getElementById('usageChart');
    if (!el || getComputedStyle(el.closest('.board')).display === 'none') return;
    const xData = ['8/1', '8/4', '8/7', '8/10', '8/14', '8/17', '8/21', '8/25', '8/28'];
    const chart = initChart('usageChart');
    chart.setOption({
      color: ['#2f6d96', '#358a7a'],
      legend: { show: false },
      grid: { left: 38, right: 12, top: 14, bottom: 26 },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category', data: xData, boundaryGap: false,
        axisTick: { show: false }, axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisLabel: { color: '#9aabb2', fontSize: 10.5, interval: 1 },
      },
      yAxis: {
        type: 'value', splitLine: { lineStyle: { type: 'dashed', color: 'rgba(28,43,51,0.1)' } },
        axisLabel: { color: '#9aabb2', fontSize: 10.5 },
      },
      series: [
        {
          name: '访问量', type: 'line', smooth: true, symbolSize: 6,
          data: D.BOARD_USAGE.visits,
          lineStyle: { width: 2.5 }, areaStyle: { color: 'rgba(47,109,150,0.12)' },
        },
        {
          name: '提交量', type: 'line', smooth: true, symbolSize: 6,
          data: D.BOARD_USAGE.submits,
          lineStyle: { width: 2.5 }, areaStyle: { color: 'rgba(53,138,122,0.12)' },
        },
      ],
    });
  }

  function initSubmitChart() {
    const el = document.getElementById('submitChart');
    if (!el || getComputedStyle(el.closest('.board')).display === 'none') return;
    const colors = ['#2f6d96', '#4d88ae', '#7daac8', '#358a7a', '#9aabb2'];
    const chart = initChart('submitChart');
    chart.setOption({
      color: colors,
      title: {
        text: '286', subtext: '总提交', left: 'center', top: '32%', textAlign: 'center',
        textStyle: { fontSize: 19, fontWeight: 800, color: '#1a4563' },
        subtextStyle: { fontSize: 10.5, color: '#788991' }, itemGap: 2,
      },
      legend: {
        bottom: 0, left: 'center', icon: 'circle',
        itemWidth: 8, itemHeight: 8, itemGap: 7,
        textStyle: { fontSize: 10.5, color: '#5a6d76' },
        formatter: (n) => {
          const item = D.BOARD_SUBMIT.find((x) => x.name === n);
          return `${n} ${item.value}%`;
        },
      },
      series: [{
        type: 'pie', radius: ['48%', '66%'], center: ['50%', '40%'],
        label: { show: false }, labelLine: { show: false },
        data: D.BOARD_SUBMIT,
      }],
    });
  }

  function initQualityChart() {
    const el = document.getElementById('qualityChart');
    if (!el || getComputedStyle(el.closest('.board')).display === 'none') return;
    const chart = initChart('qualityChart');
    chart.setOption({
      grid: { left: 8, right: 8, top: 26, bottom: 26 },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category', data: D.BOARD_QUALITY.map((x) => x.name),
        axisTick: { show: false }, axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisLabel: { color: '#5a6d76', fontSize: 10, interval: 0 },
      },
      yAxis: {
        type: 'value', max: 50, interval: 25,
        splitLine: { lineStyle: { type: 'dashed', color: 'rgba(28,43,51,0.1)' } },
        axisLabel: { color: '#9aabb2', fontSize: 10.5, formatter: '{value}%' },
      },
      series: [{
        type: 'bar', barWidth: 22,
        data: D.BOARD_QUALITY.map((x, i) => ({
          value: x.value,
          itemStyle: {
            color: ['#7daac8', '#2f6d96', '#9aabb2', '#c6d2da'][i],
            borderRadius: [4, 4, 0, 0],
          },
        })),
        label: { show: true, position: 'top', fontSize: 11, fontWeight: 800, color: '#40535d', formatter: '{c}%' },
      }],
    });
  }

  /* ---------- 移动看板 ---------- */
  function initMobileBoard() {
    // 环图配色对照手机版5 原型：蓝 / 琥珀 / 灰
    const ringColors = ['#2f6d96', '#e0a23e', '#9aabb2'];
    document.getElementById('mobileRingLegend').innerHTML = D.BOARD_MOBILE_RING
      .map((x, i) => `<li><i style="background:${ringColors[i]}"></i>${x.name}<b>${x.value}%</b></li>`)
      .join('');
    const output = D.BOARD_MOBILE_STATS.slice(0, 2);
    const interact = D.BOARD_MOBILE_STATS.slice(2);
    const statHTML = (s, tone) => `
      <li>
        <span class="m-ico" style="background:${tone}"><span data-icon="${s.icon}"></span></span>
        <span><b>${s.value}</b><small>${s.label}</small></span>
      </li>`;
    // 内容产出：蓝文档 + 橙书签；互动数据：青眼睛 + 紫点赞
    document.getElementById('mobileOutput').innerHTML = output.map((s, i) => statHTML(s, i === 0
      ? 'linear-gradient(145deg,#4d88ae,#1f557a)'
      : 'linear-gradient(145deg,#d9b177,#8f6733)')).join('');
    document.getElementById('mobileInteract').innerHTML = interact.map((s, i) => statHTML(s, i === 0
      ? 'linear-gradient(145deg,#4aa694,#255a50)'
      : 'linear-gradient(145deg,#967cc0,#5d4485)')).join('');
    document.getElementById('classTop').innerHTML = D.BOARD_CLASS_TOP
      .map((c, i) => `<li><span class="hard-rank">${i + 1}</span>${c.clazz}<b>${c.n}</b></li>`).join('');

    const el = document.getElementById('mobileRingChart');
    if (!el || getComputedStyle(el.closest('.board')).display === 'none') return;
    const chart = initChart('mobileRingChart');
    chart.setOption({
      color: ['#2f6d96', '#e0a23e', '#9aabb2'],
      title: {
        text: '128', subtext: '参与学生', left: 'center', top: 'center',
        textStyle: { fontSize: 22, fontWeight: 800, color: '#1a4563' },
        subtextStyle: { fontSize: 10.5, color: '#788991' }, itemGap: 2,
      },
      series: [{
        type: 'pie', radius: ['62%', '80%'],
        label: { show: false }, labelLine: { show: false },
        data: D.BOARD_MOBILE_RING,
      }],
    });
  }

  /* ---------- 启动 + 断点切换 ---------- */
  function initCharts() {
    initProfileChart();
    initUsageChart();
    initSubmitChart();
    initQualityChart();
    initMobileBoard();
  }
  document.addEventListener('DOMContentLoaded', () => {
    renderMenu();
    renderFuncs();
    renderTopics();
    renderPicks();
    renderReview();
    renderClaims();
    renderQuick();
    renderWordCloud();
    renderHard();
    renderWatch();
    renderProfileMeta();
    initCharts();
    window.qlEnhanceIcons();

    // 跨越 860 断点时，初始化原先隐藏的图表（实例守卫防重复）并 resize 全部
    const mq = window.matchMedia('(max-width: 860px)');
    mq.addEventListener('change', () => {
      setTimeout(() => { initCharts(); charts.forEach((c) => c.resize()); }, 120);
    });
    window.addEventListener('resize', () => charts.forEach((c) => c.resize()));
  });
})();
