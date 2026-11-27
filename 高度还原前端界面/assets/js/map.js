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

  /* ---------- ECharts 青绿山水地图（混合方案：GeoJSON 骨架 + 国风视觉层） ---------- */
  // 点景为构建期预抠白的透明 PNG（build-cutouts.mjs），image:// 相对路径直载，file:// 直开也不回退蓝点

  // 内联 SVG 符号：白色空心圆环 / 白色水滴 pin（金边朱砂心，对照手机版2 原型）
  const svgURL = (svg) => 'image://data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const RING_SYMBOL = svgURL(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.6" fill="#ffffff" stroke="#2f6f5e" stroke-width="2.4"/></svg>');
  const PIN_SYMBOL = svgURL(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40"><path d="M16 1.5C8.5 1.5 2.5 7.5 2.5 15c0 9.5 13.5 23.5 13.5 23.5S29.5 24.5 29.5 15C29.5 7.5 23.5 1.5 16 1.5z" fill="#ffffff" stroke="#d9a441" stroke-width="1.8"/><circle cx="16" cy="15" r="5.2" fill="#c8402f"/></svg>');

  // 半透明青绿板复用 qlMapTheme.regionFill（弱化数值色差，让舞台远山云海背景透出来）
  const regionFill = (...args) => window.qlMapTheme.regionFill(...args);

  function buildMapOption() {
    const el = document.getElementById('mapChart');
    const narrow = !!el && el.clientWidth < 460;
    const counts = D.CITY_COUNTS;
    const max = Math.max(...Object.values(counts));
    const min = Math.min(...Object.values(counts));

    // 点景城市集合：图标即城市标记，geo 市名让位给图标下方标签，空心环也不再渲染
    const landmarkCities = new Set(D.MAP_LANDMARKS.map((lm) => lm.city));

    const regions = Object.keys(counts).map((name) => {
      if (name === currentCity) {
        return {
          name,
          itemStyle: {
            // 选中城市：暖金染色 + 茶金发光边界（对照手机版2 原型济南光晕）
            areaColor: 'rgba(217, 164, 65, 0.42)',
            borderColor: '#d9a441',
            borderWidth: 2.2,
            shadowColor: 'rgba(217, 164, 65, 0.85)',
            shadowBlur: 22,
          },
          // 底图标签让位于白 pin 标签，避免重叠
          label: { show: false },
          emphasis: { itemStyle: { areaColor: 'rgba(217, 164, 65, 0.6)' } },
        };
      }
      return {
        name,
        itemStyle: {
          areaColor: regionFill(counts[name], min, max),
          borderColor: 'rgba(185, 138, 72, 0.9)',
          borderWidth: 1.4,
          shadowColor: 'rgba(185, 138, 72, 0.5)',
          shadowBlur: 8,
        },
        // 点景城市的市名改由点景系列标签显示
        label: landmarkCities.has(name) ? { show: false } : undefined,
      };
    });

    // 普通城市：等大白色空心圆环（点景城市由插画标记、选中城市由 pin 标记，均不出环）
    const rings = Object.keys(counts)
      .filter((name) => name !== currentCity && !landmarkCities.has(name))
      .map((name) => ({ name: short(name), value: centroidOf[name] }));

    // 点景插画：居中于本市质心；选中城市隐藏点景，让位白 pin
    const landmarks = D.MAP_LANDMARKS
      .filter((lm) => centroidOf[lm.city] && lm.city !== currentCity)
      .map((lm) => {
        const item = {
          name: lm.name,
          city: lm.city,
          img: lm.img,
          value: centroidOf[lm.city].slice(),
          symbol: 'image://' + lm.img,
        };
        // 标签方向分档覆盖（泰安桌面 right/移动 left，避让济宁与济南；缺省回退系列 bottom）
        const labelPos = narrow ? lm.labelPos && lm.labelPos.mobile : lm.labelPos && lm.labelPos.desk;
        if (labelPos) item.label = { position: labelPos };
        return item;
      });

    return {
      animationDuration: 700,
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(253,251,245,0.96)',
        borderColor: '#e9dfc6',
        borderWidth: 1,
        textStyle: { color: '#2c3e48', fontSize: 13 },
        padding: [10, 14],
        // 三个装饰系列均 silent，tooltip 只可能来自 geo 区域（p.name 为带“市”全名）
        formatter: (p) => {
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
        layoutSize: narrow ? '104%' : '96%',
        regions,
        itemStyle: {
          borderColor: 'rgba(185,138,72,0.9)',
          borderWidth: 1.4,
          shadowColor: 'rgba(185,138,72,0.45)',
          shadowBlur: 8,
          shadowOffsetY: 3,
        },
        emphasis: {
          itemStyle: { areaColor: 'rgba(53,138,122,0.62)' },
          label: { color: '#163d36', fontWeight: 800 },
        },
        label: {
          show: true,
          color: '#234b43',
          fontSize: narrow ? 10 : 12.5,
          fontWeight: 700,
          formatter: (p) => short(p.name),
          textShadowColor: 'rgba(255,255,255,0.95)',
          textShadowBlur: 5,
        },
      },
      series: [
        {
          // 点景插画层（亭/塔/雕像/灯塔/红阁/石碑/山门，居中质心，下方挂市名）
          name: '齐鲁点景',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: landmarks,
          // 纯装饰：image 符号按含透明留白的整矩形命中，热区越界会造成“一次悬停两市高亮”
          // （实测泰安碑伸进济宁、济宁像伸进枣庄、淄博跨三市）。silent 后指针事件穿透给 geo，
          // 悬停/点击只认像素地理所属市；标签渲染不受影响
          silent: true,
          symbolSize: narrow ? 27 : 42,
          label: {
            show: true,
            position: 'bottom',
            distance: narrow ? 3 : 5,
            formatter: (p) => short(p.data.city),
            color: '#234b43',
            fontSize: narrow ? 10 : 12.5,
            fontWeight: 700,
            textShadowColor: 'rgba(255,255,255,0.95)',
            textShadowBlur: 5,
          },
          z: 4,
        },
        {
          // 城市空心圆环层（标记为装饰：矩形热区在移动端有角像素越入邻市，
          // silent 后点击穿透给下方 geo，所选即像素地理所属市，避免标记与区域高亮打架）
          name: '城市标记',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: rings,
          silent: true,
          symbol: RING_SYMBOL,
          symbolSize: narrow ? 11 : 14,
          symbolOffset: [0, narrow ? -11 : -14],
          z: 6,
        },
        {
          // 选中城市白色水滴 pin（同为装饰：矩形热区左上角曾越入德州，silent 后穿透给 geo）
          name: '选中城市',
          type: 'effectScatter',
          coordinateSystem: 'geo',
          data: [{ name: short(currentCity), value: centroidOf[currentCity] }],
          silent: true,
          symbol: PIN_SYMBOL,
          symbolSize: narrow ? 28 : 40,
          rippleEffect: { brushType: 'stroke', scale: 2.8, period: 4 },
          itemStyle: { shadowColor: 'rgba(200,64,47,0.45)', shadowBlur: 8 },
          label: {
            show: true,
            position: 'bottom',
            formatter: `{b}市`,
            color: '#8c2a21',
            fontSize: narrow ? 11 : 13,
            fontWeight: 800,
            textShadowColor: '#fff',
            textShadowBlur: 5,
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

    // 装饰系列全 silent，点击只可能来自 geo 区域，name 为带“市”全名
    chart.on('click', (p) => {
      if (p.componentType === 'geo' && profileOf[p.name]) selectCity(p.name);
    });

    // rAF 合并 + 零尺寸守卫，防 fullPage 截图瞬态 resize 触发 ECharts geo 空包围盒崩溃
    let roRaf = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(roRaf);
      roRaf = requestAnimationFrame(() => {
        if (!chart.isDisposed() && el.clientWidth > 0 && el.clientHeight > 0) chart.resize();
      });
    }).observe(el);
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
