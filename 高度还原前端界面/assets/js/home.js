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
    // 对照 齐鲁拾遗3.jpg / 手机版1.jpg：真人照片头像 + 白底彩描边分类标签
    const avatar = `<span class="avatar avatar--sm avatar--photo"><img src="${item.avatar}" alt="" loading="lazy"></span>`;
    const tag = `<span class="tag tag--outline tag--${item.cat}">${item.catName}</span>`;
    const meta = `
        <div class="entry-card__meta">
          <span class="meta-item"><span data-icon="eye"></span>${item.views}</span>
          <span class="meta-item"><span data-icon="heart"></span>${item.likes}</span>
        </div>`;
    if (mobile) {
      // 移动原型：标签压封面右下角，作者与浏览/点赞并入同一行
      return `
      <a class="entry-card" href="entry.html">
        <div class="entry-card__cover">
          <img src="${item.img}" alt="${item.title}" loading="lazy">
          ${tag}
        </div>
        <h3 class="entry-card__title">${item.title}</h3>
        <div class="entry-card__foot">
          <div class="entry-card__author">
            ${avatar}
            <span><b>${item.author}</b></span>
          </div>
          ${meta}
        </div>
      </a>`;
    }
    // 桌面原型：扁横幅封面无角标，标题行右侧挂描边标签，数据行右对齐
    return `
      <a class="entry-card" href="entry.html">
        <div class="entry-card__cover">
          <img src="${item.img}" alt="${item.title}" loading="lazy">
        </div>
        <div class="entry-card__head">
          <h3 class="entry-card__title">${item.title}</h3>
          ${tag}
        </div>
        <div class="entry-card__author">
          ${avatar}
          <span><b>${item.author}</b> · 《${item.course}》</span>
        </div>
        ${meta}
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

  /* ---------- ECharts 青绿山水地图（对照首页原型：茶金边界 + 白色市名 + 点景插画，无 bubble/pin） ---------- */
  let chart = null;
  let satellite = false;

  function cityShort(name) { return name.replace(/市$/, ''); }

  function buildMapOption() {
    const T = window.qlMapTheme;
    const el = document.getElementById('mapChart');
    // 移动双列下地图卡很窄：居中布局、收紧字号，点景改走移动专属的高密度一套
    const narrow = !!el && el.clientWidth < 420;
    const counts = D.CITY_COUNTS;
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));

    const centroidOf = {};
    window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });

    // 点景插画：desk=true 仅桌面（天际线/山门），desk=false 仅移动（亭/陶罐/灯塔/石碑/牡丹），缺省两级
    // 透明 PNG 为构建期预抠白（build-cutouts.mjs），image:// 相对路径直载，file:// 直开也不回退蓝点
    const landmarks = D.HOME_LANDMARKS
      .filter((lm) => centroidOf[lm.city] && (narrow ? lm.desk !== true : lm.desk !== false))
      .map((lm) => {
        // 一律对准本市质心正中央，市名改由系列标签在图标下方显示
        const item = {
          name: lm.name,
          city: lm.city,
          img: lm.img,
          value: centroidOf[lm.city].slice(),
          symbol: 'image://' + lm.img,
        };
        // 个别点景按档位收尺寸（无尺寸则不挂键，回退系列值）
        const pointSize = narrow ? lm.sizeMobile : lm.size;
        if (pointSize) item.symbolSize = pointSize;
        // 标签方向分档覆盖（邻市过近时错位避让，如泰安桌面 right/移动 left；缺省回退系列 bottom）
        const labelPos = narrow ? lm.labelPos && lm.labelPos.mobile : lm.labelPos && lm.labelPos.desk;
        if (labelPos) item.label = { position: labelPos };
        return item;
      });
    const landmarkCities = new Set(landmarks.map((lm) => lm.city));

    // 区块：地图档半透明青绿（弱化数值色差，让舞台山水背景透出）；卫星档墨蓝
    // 点景城市的 geo 市名让位给图标下方标签，避免文字压在插画上
    const regions = Object.keys(counts).map((name) => ({
      name,
      itemStyle: {
        areaColor: satellite
          ? T.regionColor(counts[name], min, max, true)
          : T.regionFill(counts[name], min, max),
      },
      label: landmarkCities.has(name) ? { show: false } : undefined,
    }));

    return {
      animationDuration: 700,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(253,251,245,0.96)',
        borderColor: '#e9dfc6',
        borderWidth: 1,
        textStyle: { color: '#2c3e48', fontSize: 13 },
        padding: [10, 14],
        // 点景系列 silent 不触发事件，tooltip 只可能来自 geo 区域
        formatter: (p) => {
          const v = counts[p.name];
          return v ? `<b>${p.name}</b><br/>文化条目：<b>${v}</b> 条` : p.name;
        },
      },
      geo: {
        map: 'shandong',
        roam: false,
        // 移动卡为窄高型：放大并略下沉，顶部留白承载左上诗句（手机版1 原型）；
        // 点景居中后 120% 会把菏泽质心推到画布外，收到 108% 并回中保证边缘城市不被裁切
        layoutCenter: narrow ? ['50%', '52%'] : ['50%', '50%'],
        layoutSize: narrow ? '108%' : '102%',
        regions,
        itemStyle: satellite ? {
          borderColor: '#d6e5ef',
          borderWidth: 1.2,
          shadowColor: 'rgba(16,42,61,0.4)',
          shadowBlur: 14,
          shadowOffsetY: 6,
        } : {
          // 茶金发光行政边界（对照原型金边省界）
          borderColor: 'rgba(185,138,72,0.9)',
          borderWidth: 1.4,
          shadowColor: 'rgba(185,138,72,0.45)',
          shadowBlur: 8,
          shadowOffsetY: 3,
        },
        emphasis: {
          itemStyle: { areaColor: satellite ? 'rgba(47,109,150,0.55)' : 'rgba(38,105,92,0.82)' },
          label: { color: satellite ? '#102a3d' : '#163d36', fontWeight: 800 },
        },
        select: { disabled: true },
        label: {
          show: true,
          // 原型市名为白色字，深绿描影保证在绿区块上可读
          color: '#ffffff',
          fontSize: narrow ? 9.5 : 12.5,
          fontWeight: 700,
          formatter: (p) => cityShort(p.name),
          textShadowColor: 'rgba(21,58,52,0.65)',
          textShadowBlur: 4,
        },
      },
      series: [
        {
          // 点景插画层（殿宇/红阁/石像/院落/石屋/天际线等，构建期预抠白透明 PNG，居中于质心）
          name: '齐鲁点景',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: landmarks,
          // 纯装饰：image 符号按含透明留白的整矩形命中，热区会越入市界造成“一次悬停两市高亮”
          // （实测泰安碑热区伸进济宁、淄博热区跨滨州/济南/潍坊）。silent 后事件穿透给 geo 区域，
          // 地图上每个像素只归属其地理所在市；标签仍正常渲染，不受 silent 影响
          silent: true,
          symbolSize: narrow ? 22 : 60,
          // 市名挂在图标正下方，接替让位的 geo 标签
          label: {
            show: true,
            position: 'bottom',
            distance: narrow ? 3 : 5,
            formatter: (p) => cityShort(p.data.city),
            color: '#ffffff',
            fontSize: narrow ? 9.5 : 12.5,
            fontWeight: 700,
            textShadowColor: 'rgba(21,58,52,0.65)',
            textShadowBlur: 4,
          },
          z: 4,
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

    // rAF 合并 + 零尺寸守卫：fullPage 截图等场景会以瞬态尺寸连发 resize，
    // 直传 chart.resize() 会在 geo 布局中读到空包围盒（ECharts null[0] 崩溃）
    let roRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(roRaf);
      roRaf = requestAnimationFrame(() => {
        if (!chart.isDisposed() && el.clientWidth > 0 && el.clientHeight > 0) chart.resize();
      });
    });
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
