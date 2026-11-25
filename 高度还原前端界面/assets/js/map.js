/* ================================================================
 * map.js — 文化地图页：三级联动 / 水墨地图 / 城市名片 / 辖区与榜单
 * 依赖：echarts、SHANDONG_GEO、SHANDONG_CENTROIDS、QL_DATA、qlIcon/qlEnhanceIcons
 * ================================================================ */
(function () {
  'use strict';
  const D = window.QL_DATA;
  const short = (name) => name.replace(/市$/, '');
  const nf = (n) => n.toLocaleString('en-US');

  let currentCity = '济南市';
  let zoomLevel = 1;
  let chart = null;

  const centroidOf = {};
  window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
  const profileOf = {};
  D.CITY_PROFILES.forEach((p) => { profileOf[p.name] = p; });

  /* ---------- 下拉初始化 ---------- */
  function initSelects() {
    const citySel = document.getElementById('citySel');
    citySel.innerHTML = D.CITY_PROFILES
      .map((p) => `<option value="${p.name}"${p.name === currentCity ? ' selected' : ''}>${p.name}</option>`)
      .join('');
    citySel.addEventListener('change', () => selectCity(citySel.value));

    document.getElementById('provSel').addEventListener('change', (e) => {
      e.target.value = '山东省';
      window.qlToast('当前演示仅开放山东省数据');
    });

    const countySel = document.getElementById('countySel');
    countySel.addEventListener('change', () => {
      if (countySel.value !== '选择县区') window.qlToast(`已定位到${countySel.value}，辖区视图建设中`);
    });

    document.getElementById('switchCity').addEventListener('click', () => {
      const idx = D.CITY_PROFILES.findIndex((p) => p.name === currentCity);
      selectCity(D.CITY_PROFILES[(idx + 1) % D.CITY_PROFILES.length].name);
    });

    document.getElementById('zoomIn').addEventListener('click', () => setZoom(zoomLevel + 0.3));
    document.getElementById('zoomOut').addEventListener('click', () => setZoom(zoomLevel - 0.3));
  }

  function setZoom(v) {
    zoomLevel = Math.min(3, Math.max(0.8, Number(v.toFixed(2))));
    chart.setOption({ geo: { zoom: zoomLevel } });
  }

  /* ---------- 城市切换 ---------- */
  function selectCity(name) {
    if (!profileOf[name]) return;
    currentCity = name;
    const citySel = document.getElementById('citySel');
    if (citySel.value !== name) citySel.value = name;

    renderCityCard();
    renderDistricts();
    document.getElementById('crumbCity').textContent = name;
    chart.setOption(buildMapOption());

    if (name !== '济南市') {
      window.qlToast('演示数据：精选内容与附近条目以济南市为例');
    }
  }

  /* ---------- 城市名片 ---------- */
  function renderCityCard() {
    const p = profileOf[currentCity];
    document.getElementById('ccCover').src = p.cover;
    document.getElementById('ccName').textContent = p.name;
    document.getElementById('ccSlogan').textContent = p.slogan;
    document.getElementById('ccDesc').textContent = p.desc;

    const defs = [
      { icon: 'grid', label: '文化条目', key: 'entries' },
      { icon: 'layers', label: '非遗项目', key: 'heritage' },
      { icon: 'users', label: '传统村落', key: 'villages' },
      { icon: 'cap', label: '学生参与', key: 'students' },
    ];
    document.getElementById('cityStats').innerHTML = defs.map((d) => `
      <div class="city-stat">
        <span class="city-stat__ico" data-icon="${d.icon}"></span>
        <div class="city-stat__value">${nf(p.stats[d.key])}</div>
        <div class="city-stat__label">${d.label}</div>
      </div>`).join('');
  }

  /* ---------- 辖区 ---------- */
  function renderDistricts() {
    const strip = document.getElementById('districtStrip');
    const empty = document.getElementById('districtEmpty');
    document.getElementById('districtTitle').textContent = `${short(currentCity)}市辖区一览`;
    if (currentCity === '济南市') {
      empty.hidden = true;
      strip.hidden = false;
      strip.innerHTML = D.JINAN_DISTRICTS.map((d) => `
        <article class="district-card" data-pending="${d.name}条目">
          <img src="${d.img}" alt="${d.name}" loading="lazy">
          <div class="district-card__cap"><b>${d.name}</b><span>${d.count} 条</span></div>
        </article>`).join('');
    } else {
      strip.hidden = true;
      empty.hidden = false;
    }

    const wrap = document.getElementById('countyWrap');
    const countySel = document.getElementById('countySel');
    if (currentCity === '济南市') {
      countySel.disabled = false;
      countySel.innerHTML = '<option>选择县区</option>' +
        D.JINAN_DISTRICTS.map((d) => `<option>${d.name}</option>`).join('');
      wrap.classList.remove('is-disabled');
    } else {
      countySel.disabled = true;
      countySel.innerHTML = '<option>选择县区</option>';
    }
  }

  /* ---------- 精选 / 榜单（静态济南示例）---------- */
  function renderFeatured() {
    const f = D.MAP_FEATURED;
    document.getElementById('featImg').src = f.img;
    document.getElementById('featTitle').textContent = f.title;
    document.getElementById('featTags').innerHTML = f.tags
      .map((t, i) => `<span class="tag-chip ${i === 1 ? 'tag-chip--jade' : ''}">${t}</span>`).join('');
    document.getElementById('featDesc').textContent = f.desc;
    const av = document.getElementById('featAvatar');
    av.textContent = f.org.charAt(0);
    av.style.background = D.avatarTone(f.org);
    document.getElementById('featOrg').textContent = f.org;
    document.getElementById('featViews').textContent = f.views;
    document.getElementById('featLikes').textContent = f.likes;

    document.getElementById('nearbyList').innerHTML = D.MAP_NEARBY.map((n) => `
      <article class="nearby-item" data-pending="${n.title}">
        <span class="nearby-item__rank">${n.rank}</span>
        <img src="${n.img}" alt="${n.title}" loading="lazy">
        <div class="nearby-item__main">
          <b>${n.title}</b>
          <span class="tag-chip">${n.cat}</span>
        </div>
        <span class="nearby-item__views"><span data-icon="eye"></span>${n.views}</span>
      </article>`).join('');
  }

  /* ---------- ECharts 青绿山水地图 ---------- */
  function buildMapOption() {
    const T = window.qlMapTheme;
    const el = document.getElementById('mapChart');
    const narrow = !!el && el.clientWidth < 460;
    const counts = D.CITY_COUNTS;
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));
    const regions = Object.keys(counts).map((name) => {
      if (name === currentCity) {
        return {
          name,
          itemStyle: {
            // 选中城市保留赭金光晕（对照手机版2 原型）
            areaColor: 'rgba(185, 138, 72, 0.55)',
            borderColor: '#b98a48',
            borderWidth: 1.8,
            shadowColor: 'rgba(185, 138, 72, 0.55)',
            shadowBlur: 18,
          },
          // 底图标签让位于朱砂 pin 标签，避免重叠
          label: { show: false },
          emphasis: { itemStyle: { areaColor: 'rgba(185, 138, 72, 0.7)' } },
        };
      }
      return { name, itemStyle: { areaColor: T.regionColor(counts[name], min, max, false) } };
    });

    const bubbles = Object.entries(counts)
      .filter(([name]) => name !== currentCity)
      .map(([name, v]) => ({ name: short(name), value: [...centroidOf[name], v] }));

    return {
      animationDuration: 700,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(253,251,245,0.96)',
        borderColor: '#e9dfc6',
        borderWidth: 1,
        textStyle: { color: '#2c3e48', fontSize: 13 },
        padding: [10, 14],
        formatter: (p) => {
          if (p.seriesType === 'effectScatter') return `<b>${currentCity}</b><br/>当前选中城市`;
          if (p.seriesType === 'scatter') return `<b>${p.name}市</b><br/>文化条目：<b>${p.data.value[2]}</b> 条`;
          const v = counts[p.name];
          return v ? `<b>${p.name}</b><br/>文化条目：<b>${v}</b> 条` : p.name;
        },
      },
      geo: {
        map: 'shandong',
        roam: true,
        zoom: zoomLevel,
        scaleLimit: { min: 0.8, max: 3 },
        layoutCenter: ['50%', '52%'],
        layoutSize: narrow ? '104%' : '94%',
        regions,
        itemStyle: {
          borderColor: T.borderColor(false),
          borderWidth: 1.2,
          shadowColor: 'rgba(47,125,110,0.32)',
          shadowBlur: 14,
          shadowOffsetY: 6,
        },
        emphasis: {
          itemStyle: { areaColor: 'rgba(41,133,105,0.78)' },
          label: { color: '#163d36', fontWeight: 800 },
        },
        label: {
          show: true,
          color: T.labelColor(false),
          fontSize: narrow ? 10 : 12,
          fontWeight: 600,
          formatter: (p) => short(p.name),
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
          itemStyle: { color: T.bubbleColor(false), borderColor: 'rgba(255,255,255,0.85)', borderWidth: 1 },
          emphasis: { scale: 1.25 },
          z: 5,
        },
        {
          name: '选中城市',
          type: 'effectScatter',
          coordinateSystem: 'geo',
          data: [{ name: short(currentCity), value: centroidOf[currentCity] }],
          symbol: T.pinSymbol,
          symbolSize: narrow ? 26 : 36,
          rippleEffect: { brushType: 'stroke', scale: 3, period: 4 },
          itemStyle: { color: T.pinColor, shadowColor: 'rgba(200,64,47,0.5)', shadowBlur: 8 },
          label: {
            show: true,
            position: 'bottom',
            formatter: `{b}市`,
            color: '#8c2a21',
            fontSize: narrow ? 11 : 12.5,
            fontWeight: 800,
            textShadowColor: '#fff',
            textShadowBlur: 4,
          },
          z: 9,
        },
      ],
    };
  }

  function initMap() {
    const el = document.getElementById('mapChart');
    if (!window.echarts || !window.SHANDONG_GEO) return;
    echarts.registerMap('shandong', window.SHANDONG_GEO);
    chart = echarts.init(el, null, { renderer: 'canvas' });
    chart.setOption(buildMapOption());

    chart.on('click', (p) => {
      const name = (p.name || '').endsWith('市') ? p.name : `${p.name}市`;
      if (profileOf[name]) selectCity(name);
    });

    new ResizeObserver(() => chart.resize()).observe(el);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSelects();
    renderCityCard();
    renderDistricts();
    renderFeatured();
    window.qlEnhanceIcons();
    initMap();
  });
})();
