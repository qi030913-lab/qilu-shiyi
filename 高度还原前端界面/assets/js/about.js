/* ================================================================
 * about.js — 关于我们页渲染（数据全部来自 data.js ABOUT_* 块）
 * ================================================================ */
(function () {
  'use strict';

  const D = window.QL_DATA;
  const icon = (n, c) => window.qlIcon(n, c || '');

  document.addEventListener('DOMContentLoaded', () => {
    renderIntro();
    renderPositions();
    renderModes();
    renderValues();
    renderTech();
    renderPartners();
    renderRoadmap();
    window.qlEnhanceIcons();
  });

  /* 平台介绍（笔触文案已在 about.html 静态输出，这里只填数据驱动的标签与正文） */
  function renderIntro() {
    document.getElementById('introTags').textContent = D.ABOUT_INTRO.tags.join(' · ');
    document.getElementById('introText').textContent = D.ABOUT_INTRO.para;
  }

  /* 平台定位四圆 */
  function renderPositions() {
    document.getElementById('positionGrid').innerHTML = D.ABOUT_POSITIONS.map((p) => `
      <div class="position-item">
        <span class="position-item__icon position-item__icon--${p.tone}">${icon(p.icon)}</span>
        <b>${p.name}</b>
        ${p.lines.map((l) => `<small>${l}</small>`).join('')}
      </div>`).join('');
  }

  /* 人工智能 + 在地化 + 共建式 水彩圆 */
  function renderModes() {
    document.getElementById('modeCircles').innerHTML = D.ABOUT_MODES.map((m) => `
      <div class="mode-circle mode-circle--${m.tone}">
        <span class="mode-circle__icon">${icon(m.icon)}</span>
        <b>${m.name}</b>
        ${m.groups.map((g) => `<small>${g.join('　')}</small>`).join('')}
      </div>`).join('');
  }

  /* 平台价值四宫格 */
  function renderValues() {
    document.getElementById('valueGrid').innerHTML = D.ABOUT_VALUES.map((v) => `
      <div class="value-item">
        <img src="${v.img}" alt="${v.name}" loading="lazy">
        <div>
          <b>${v.name}</b>
          ${v.lines.map((l) => `<small>${l}</small>`).join('')}
        </div>
      </div>`).join('');
  }

  /* 技术方案四层（js-tech-keep：手机版7 原型保留的 6 格，移动段仅展示这些） */
  const TECH_MOBILE_KEEP = ['云计算与存储', '多模态内容识别', '知识图谱', '用户共建', '数据安全', '开放API'];
  function renderTech() {
    document.getElementById('techLayers').innerHTML = D.ABOUT_TECH.map((layer) => `
      <div class="tech-layer">
        <div class="tech-layer__label">
          <b>${layer.layer}</b>
          <small>${layer.sub}</small>
        </div>
        <div class="tech-layer__cells" style="grid-template-columns:repeat(${layer.cells.length},1fr)">
          ${layer.cells.map((c) => {
            const keepIdx = TECH_MOBILE_KEEP.indexOf(c.name);
            return `
            <div class="tech-cell${keepIdx > -1 ? ` js-tech-keep js-tech-keep--${keepIdx + 1}` : ''}">
              ${icon(c.icon)}
              <b>${c.name}</b>
              ${c.sub ? `<small>${c.sub}</small>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>`).join('');
  }

  /* 共建模式：双学院 × 联动 */
  function renderPartners() {
    document.getElementById('partnerBox').innerHTML = D.ABOUT_PARTNERS.map((p, i) => `
      ${i === 1 ? '<span class="partner-cross" aria-hidden="true">✕</span>' : ''}
      <div class="partner-card partner-card--${p.emblem === '通' ? 'a' : 'b'}">
        <div class="partner-card__head">
          <span class="partner-emblem">${p.emblem}</span>
          <div class="partner-card__name">
            <b>${p.name}</b>
            <small>${p.sub}</small>
          </div>
        </div>
        <ul>${p.points.map((t) => `<li>${t}</li>`).join('')}</ul>
      </div>`).join('');
  }

  /* 三年发展规划（data-num 供手机版7 原型的纯数字圆点；mtitle/mchecks 为移动版短文案） */
  function renderRoadmap() {
    const arrow = `<div class="road-arrow" aria-hidden="true">${icon('arrow-right')}</div>`;
    document.getElementById('roadmapFlow').innerHTML = D.ABOUT_ROADMAP.map((y, i) => `
      ${i > 0 ? arrow : ''}
      <div class="road-year">
        <div class="road-year__head">
          <span class="road-glyph road-glyph--${y.tone}${y.glyph.length > 1 ? ' road-glyph--wide' : ''}" data-num="${i + 1}">
            <small>${y.no}</small><b>${y.glyph}</b>
          </span>
          <div>
            <p class="road-year__title road-year__title--d">${y.title}</p>
            <p class="road-year__title road-year__title--m">${y.mtitle}</p>
            <p class="road-year__date">${y.date}</p>
          </div>
        </div>
        <ul class="road-year__checks road-year__checks--d">
          ${y.checks.map((c) => `<li>${c}</li>`).join('')}
        </ul>
        <ul class="road-year__checks road-year__checks--m">
          ${y.mchecks.map((c) => `<li>${c}</li>`).join('')}
        </ul>
        <div class="road-year__stats">
          ${y.stats.map(([n, label]) => `
            <div class="road-stat"><b>${n}</b><small>${label}</small></div>`).join('')}
        </div>
      </div>`).join('');
  }
})();
