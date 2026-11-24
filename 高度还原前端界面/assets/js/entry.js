/* ================================================================
 * entry.js — 条目详情页渲染（济南趵突泉庙会）
 * ================================================================ */
(function () {
  'use strict';
  const D = window.QL_DATA;
  const E = D.ENTRY_DETAIL;

  /* ---------- 详情 Hero ---------- */
  function renderHero() {
    document.getElementById('entryHero').innerHTML = `
      <div class="entry-hero__img"><img src="${E.cover}" alt="${E.title}"></div>
      <div class="entry-hero__body">
        <div class="entry-hero__title-row">
          <h1 class="entry-hero__title">${E.title}</h1>
          <span class="seal entry-hero__seal">${E.seal}</span>
        </div>
        <p class="entry-hero__subtitle">${E.subtitle}</p>
        <p class="entry-hero__intro">${E.intro}</p>
        <div class="entry-hero__tags">
          ${E.tags.map((t) => `<span class="tag-chip ${t.tone ? 'tag-chip--' + t.tone : ''}">${t.text}</span>`).join('')}
        </div>
        <div class="entry-hero__actions">
          <button class="btn btn--fav" type="button" id="favBtn">
            <span data-icon="heart"></span>收藏 <b id="favCount">${E.favCount}</b>
          </button>
          <button class="btn btn--share" type="button" data-pending="分享">
            <span data-icon="share"></span>分享
          </button>
          <button class="btn btn--primary" type="button" data-pending="续写认领">
            <span data-icon="edit"></span>续写认领
          </button>
        </div>
        <div class="entry-hero__meta">
          <span class="meta-group">
            <span class="avatar" style="background:${D.avatarTone(E.author.name)}">${E.author.name.charAt(0)}</span>
            <span><b>贡献者</b> ${E.author.name} · ${E.author.org}</span>
          </span>
          <span class="meta-group">
            <span class="meta-ico" data-icon="book"></span>
            <span><b>来源课程</b> ${E.course}</span>
          </span>
          <span class="meta-group">
            <span class="meta-ico" data-icon="check"></span>
            <span><b>发布状态</b> <span class="status-dot">已发布</span> ${E.publishDate}</span>
          </span>
        </div>
      </div>`;
  }

  /* ---------- 媒体 ---------- */
  function renderMedia() {
    const cards = E.media.map((m) => `
      <figure class="media-card" data-pending="${m.title}">
        <div class="media-card__cover">
          <img src="${m.img}" alt="${m.title}" loading="lazy" ${m.vintage ? 'class="vintage"' : ''}>
          ${m.type === 'video' ? `
            <span class="media-card__play"><i data-icon="play"></i><em>${m.duration}</em></span>` : ''}
        </div>
        <figcaption class="media-card__caption">
          <b>${m.title}</b>
          <span>${m.author}${m.date ? ' · ' + m.date : ''}</span>
        </figcaption>
      </figure>`).join('');
    document.getElementById('mediaGrid').innerHTML = cards + `
      <div class="media-upload" data-pending="上传资料">
        <span data-icon="image"></span>
        <b>上传更多资料</b>
        <span>支持图片 / 视频 / 音频</span>
      </div>`;
  }

  /* ---------- 评论 ---------- */
  function renderComments() {
    document.getElementById('commentTotal').textContent = E.commentTotal;
    document.getElementById('commentList').innerHTML = E.comments.map((c) => `
      <div class="comment-item">
        <span class="avatar" style="background:${D.avatarTone(c.name)}">${c.name.charAt(0)}</span>
        <div class="comment-item__body">
          <div class="comment-item__head"><b>${c.name}</b><time>${c.date}</time></div>
          <p class="comment-item__text">${c.text}</p>
          <div class="comment-item__foot">
            <button type="button" data-pending="点赞"><span data-icon="heart"></span>${c.likes}</button>
            <button type="button" data-pending="回复"><span data-icon="chat"></span>回复</button>
          </div>
        </div>
      </div>`).join('');
  }

  /* ---------- 引用 / 评语 ---------- */
  function renderSideInfo() {
    document.getElementById('entrySummary').textContent = E.summary;
    document.getElementById('entryQuote').textContent = `“${E.quote}”`;
    document.getElementById('entryQuoteFrom').textContent = E.quoteFrom;
    document.getElementById('fieldNote').textContent = E.fieldNote;
    document.getElementById('fieldNoteImg').src = E.media[2].img;
    document.getElementById('aiSummary').textContent = E.aiSummary;
    document.getElementById('locName').textContent = E.location.name;
    document.getElementById('locAddr').textContent = E.location.address;

    document.getElementById('citeTitle').textContent = E.citations.title;
    document.getElementById('citeStd').textContent = E.citations.standard;
    document.getElementById('citeApa').textContent = E.citations.apa;

    const r = E.teacherReview;
    const av = document.getElementById('reviewAvatar');
    av.textContent = r.name.charAt(0);
    av.style.background = D.avatarTone(r.name);
    document.getElementById('reviewName').textContent = r.name;
    document.getElementById('reviewOrg').textContent = r.org;
    document.getElementById('reviewText').textContent = r.text;
    document.getElementById('reviewDate').textContent = r.date;
  }

  /* ---------- 知识图谱（CSS 节点 + SVG 连线）---------- */
  function renderGraph() {
    const box = document.getElementById('graphBox');
    const W = 50, H = 50;
    const nodes = E.graph.map((n, i) => {
      const angle = (-90 + i * (360 / E.graph.length)) * Math.PI / 180;
      return { ...n, x: W + 37 * Math.cos(angle), y: H + 37 * Math.sin(angle) };
    });
    const lines = nodes.map((n) =>
      `<line x1="${W}" y1="${H}" x2="${n.x}" y2="${n.y}" stroke="rgba(47,109,150,0.35)" stroke-width="0.5" vector-effect="non-scaling-stroke"/>`).join('');
    box.innerHTML = `
      <svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>
      <div class="graph-node graph-node--center" style="left:50%;top:50%" data-pending="${E.title}">
        <span class="graph-node__circle" data-icon="share"></span>
        <b>${E.title}</b>
      </div>
      ${nodes.map((n) => `
        <div class="graph-node" style="left:${n.x}%;top:${n.y}%" data-pending="${n.name}">
          <span class="graph-node__circle" data-icon="${n.icon}"></span>
          <b>${n.name}</b>
          <small>${n.sub}</small>
        </div>`).join('')}`;
  }

  /* ---------- 相关推荐（可换一换）---------- */
  let relOffset = 0;
  function renderRelated() {
    const list = [...E.related, ...E.related].slice(relOffset, relOffset + 4);
    document.getElementById('relList').innerHTML = list.map((r) => `
      <div class="rel-item" data-pending="${r.title}">
        <img src="${r.img}" alt="${r.title}" loading="lazy">
        <div><b>${r.title}</b><span>${r.loc}</span></div>
      </div>`).join('');
  }

  /* ---------- 迷你地图 ---------- */
  function initMiniMap() {
    const el = document.getElementById('miniMap');
    if (!el || !window.echarts) return;
    echarts.registerMap('shandong', window.SHANDONG_GEO);
    const chart = echarts.init(el);
    const jinan = window.SHANDONG_CENTROIDS.find((c) => c.name === '济南市');
    chart.setOption({
      geo: {
        map: 'shandong',
        layoutCenter: ['50%', '50%'],
        layoutSize: '92%',
        silent: true,
        itemStyle: { areaColor: 'rgba(74,166,148,0.28)', borderColor: '#2a6f62', borderWidth: 0.8 },
        label: { show: false },
      },
      series: [{
        type: 'effectScatter',
        coordinateSystem: 'geo',
        data: [{ name: '济南', value: jinan.centroid }],
        symbolSize: 9,
        rippleEffect: { scale: 2.6, period: 4 },
        itemStyle: { color: '#c8402f' },
      }],
    });
    new ResizeObserver(() => chart.resize()).observe(el);
  }

  /* ---------- 交互 ---------- */
  function initActions() {
    // 收藏切换
    const fav = document.getElementById('favBtn');
    let on = false;
    fav.addEventListener('click', () => {
      on = !on;
      fav.style.color = on ? '#fff' : '';
      fav.style.background = on ? 'linear-gradient(140deg,var(--cinnabar-400),var(--cinnabar-600))' : '';
      fav.style.borderColor = on ? 'transparent' : '';
      window.qlToast(on ? '已加入收藏' : '已取消收藏');
    });

    // Tab 切换（静态高亮）
    document.querySelectorAll('.seg-tabs').forEach((tabs) => {
      tabs.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn || btn.dataset.pending) return;
        tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      });
    });

    // 复制引用（含 file:// 兜底）
    document.getElementById('copyCite').addEventListener('click', async () => {
      const text = `${E.citations.standard}\n${E.citations.apa}`;
      try {
        await navigator.clipboard.writeText(text);
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      window.qlToast('引用格式已复制');
    });

    // 换一换
    document.getElementById('shuffleRel').addEventListener('click', () => {
      relOffset = (relOffset + 1) % E.related.length;
      renderRelated();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHero();
    renderMedia();
    renderComments();
    renderSideInfo();
    renderGraph();
    renderRelated();
    window.qlEnhanceIcons();
    initMiniMap();
    initActions();
  });
})();
