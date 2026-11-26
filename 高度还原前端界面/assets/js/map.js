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

  // 纯白底点景插画 -> 透明底 dataURL：高阈值抠白，225-245 渐变保边，浅灰主体不被误伤
  const cutoutCache = new Map();
  function cutoutWhite(src) {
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
  }

  // 内联 SVG 符号：白色空心圆环 / 白色水滴 pin（金边朱砂心，对照手机版2 原型）
  const svgURL = (svg) => 'image://data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const RING_SYMBOL = svgURL(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.6" fill="#ffffff" stroke="#2f6f5e" stroke-width="2.4"/></svg>');
  const PIN_SYMBOL = svgURL(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 40"><path d="M16 1.5C8.5 1.5 2.5 7.5 2.5 15c0 9.5 13.5 23.5 13.5 23.5S29.5 24.5 29.5 15C29.5 7.5 23.5 1.5 16 1.5z" fill="#ffffff" stroke="#d9a441" stroke-width="1.8"/><circle cx="16" cy="15" r="5.2" fill="#c8402f"/></svg>');

  // 半透明青绿板：弱化数值色差（原型各市绿色基本均匀），让舞台远山云海背景透出来
  function regionFill(v, min, max) {
    const t = ((v - min) / Math.max(1, max - min)) * 0.5;
    const r = Math.round(176 - t * 86);
    const g = Math.round(205 - t * 62);
    const b = Math.round(182 - t * 48);
    return `rgba(${r}, ${g}, ${b}, ${0.52 + t * 0.16})`;
  }

  let landmarkSymbols = []; // 抠白完成后的点景符号表 [{ img, symbol }]

  function buildMapOption() {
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
      };
    });

    // 普通城市：等大白色空心圆环（不再按条目数编码大小），上移让出质心市名
    const rings = Object.keys(counts)
      .filter((name) => name !== currentCity)
      .map((name) => ({ name: short(name), value: centroidOf[name] }));

    // 点景插画：质心 + 经纬度偏移，符号待抠白完成后注入
    const symbolOf = (img) => {
      const hit = landmarkSymbols.find((x) => x.img === img);
      return hit ? hit.symbol : 'circle';
    };
    const landmarks = D.MAP_LANDMARKS
      .filter((lm) => centroidOf[lm.city])
      .map((lm) => {
        const c = centroidOf[lm.city];
        return {
          name: lm.name,
          city: lm.city,
          img: lm.img,
          value: [c[0] + lm.dx, c[1] + lm.dy],
          symbol: symbolOf(lm.img),
        };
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
        formatter: (p) => {
          if (p.seriesType === 'effectScatter') return `<b>${currentCity}</b><br/>当前选中城市`;
          if (p.seriesType === 'scatter' && p.data && p.data.city) return `<b>${p.data.city}</b><br/>文化地标点景`;
          if (p.seriesType === 'scatter') return `<b>${p.name}市</b><br/>文化条目：<b>${counts[p.name + '市']}</b> 条`;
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
          // 点景插画层（亭/塔/雕像/灯塔/红阁/石碑/山门）
          name: '齐鲁点景',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: landmarks,
          symbolSize: narrow ? 27 : 42,
          z: 4,
        },
        {
          // 城市空心圆环层
          name: '城市标记',
          type: 'scatter',
          coordinateSystem: 'geo',
          data: rings,
          symbol: RING_SYMBOL,
          symbolSize: narrow ? 11 : 14,
          symbolOffset: [0, narrow ? -11 : -14],
          z: 6,
        },
        {
          // 选中城市白色水滴 pin
          name: '选中城市',
          type: 'effectScatter',
          coordinateSystem: 'geo',
          data: [{ name: short(currentCity), value: centroidOf[currentCity] }],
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

  async function initMap() {
    const el = document.getElementById('mapChart');
    if (!window.echarts || !window.SHANDONG_GEO) return;
    echarts.registerMap('shandong', window.SHANDONG_GEO);
    chart = echarts.init(el, null, { renderer: 'canvas' });
    // 先出骨架，点景抠白是异步图片处理，完成后二次 setOption 注入
    chart.setOption(buildMapOption());

    const loaded = await Promise.all(D.MAP_LANDMARKS.map((lm) =>
      cutoutWhite(lm.img).then((symbol) => ({ img: lm.img, symbol }))));
    landmarkSymbols = loaded.filter((x) => x.symbol);
    if (!chart.isDisposed()) chart.setOption(buildMapOption());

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
