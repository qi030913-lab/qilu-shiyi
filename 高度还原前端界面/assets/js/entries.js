/* ================================================================
 * entries.js — 文化条目列表：分类 / 搜索 / 筛选 / Tab 排序 / 加载更多
 * 依赖：QL_DATA、qlIcon/qlEnhanceIcons、qlToast
 * ================================================================ */
(function () {
  'use strict';
  const D = window.QL_DATA;
  const PAGE = 5;

  const state = { tab: '最新发布', keyword: '', cat: '', sort: 'latest', shown: PAGE };

  const parseNum = (s) => {
    if (typeof s === 'number') return s;
    const m = String(s).toLowerCase().match(/([\d.]+)\s*k?/);
    if (!m) return 0;
    const n = parseFloat(m[1]);
    return /k/.test(String(s).toLowerCase()) ? n * 1000 : n;
  };

  /* ---------- 分类条 ---------- */
  function renderCats() {
    const el = document.getElementById('catStrip');
    el.innerHTML = D.CATEGORIES.map((c) => `
      <article class="cat-pill" data-cat="${c.key}" role="button" tabindex="0">
        <img src="${c.img}" alt="${c.name}" loading="lazy">
        <b>${c.name}</b>
        <small>${c.desc.split('·')[0]}</small>
      </article>`).join('');
    el.addEventListener('click', (e) => {
      const pill = e.target.closest('.cat-pill');
      if (!pill) return;
      const key = pill.dataset.cat;
      state.cat = state.cat === key ? '' : key;
      syncCatUI();
      state.shown = PAGE;
      renderList();
    });
  }

  function syncCatUI() {
    document.querySelectorAll('.cat-pill').forEach((p) =>
      p.classList.toggle('is-active', p.dataset.cat === state.cat));
    document.querySelectorAll('#filterChips .chip').forEach((c) =>
      c.classList.toggle('is-active', c.dataset.cat === state.cat));
  }

  /* ---------- Tab ---------- */
  function renderTabs() {
    const el = document.getElementById('listTabs');
    el.innerHTML = D.ENTRY_LIST_TABS
      .map((t) => `<button type="button" role="tab" class="${t === state.tab ? 'is-active' : ''}">${t}</button>`)
      .join('');
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      state.tab = btn.textContent.trim();
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      state.shown = PAGE;
      renderList();
    });
  }

  /* ---------- 过滤 + 排序 ---------- */
  function getFiltered() {
    let list = D.ENTRY_LIST.slice();
    if (state.cat) list = list.filter((x) => x.cat === state.cat);
    if (state.keyword) {
      const kw = state.keyword.trim().toLowerCase();
      list = list.filter((x) =>
        x.title.toLowerCase().includes(kw) ||
        x.desc.toLowerCase().includes(kw) ||
        x.city.toLowerCase().includes(kw) ||
        x.catName.toLowerCase().includes(kw));
    }
    switch (state.tab) {
      case '热门推荐':
        list.sort((a, b) => parseNum(b.views) - parseNum(a.views));
        break;
      case '可续写':
        list.sort((a, b) => b.continuations - a.continuations);
        break;
      case '精选策展':
        list = list.filter((_, i) => i < 4);
        break;
      default:
        if (state.sort === 'hot') list.sort((a, b) => parseNum(b.views) - parseNum(a.views));
        else if (state.sort === 'like') list.sort((a, b) => b.likes - a.likes);
    }
    return list;
  }

  /* ---------- 卡片流 ---------- */
  function cardHTML(x) {
    return `
      <a class="list-card" href="entry.html">
        <div class="list-card__cover">
          <img src="${x.img}" alt="${x.title}" loading="lazy">
          <span class="list-card__tag" data-cat="${x.cat}">${x.catName}</span>
        </div>
        <div class="list-card__body">
          <div class="list-card__title-row">
            <h3 class="list-card__title">${x.title}</h3>
            <span class="list-card__loc"><span data-icon="map-pin"></span>${x.province} ${x.city}</span>
          </div>
          <p class="list-card__desc">${x.desc}</p>
          <div class="list-card__meta">
            <span class="list-card__author">
              <span class="avatar" style="background:${D.avatarTone(x.author)}">${x.author.charAt(0)}</span>
              <b>${x.author}</b><span>· ${x.org}</span>
            </span>
            <span class="list-card__stats">
              <span class="meta-item"><span data-icon="eye"></span>${x.views}</span>
              <span class="meta-item"><span data-icon="heart"></span>${x.likes}</span>
              <span class="meta-item"><span data-icon="edit"></span>${x.continuations}</span>
            </span>
          </div>
        </div>
      </a>`;
  }

  function renderList() {
    const list = getFiltered();
    const feed = document.getElementById('entryList');
    const empty = document.getElementById('listEmpty');
    const visible = list.slice(0, state.shown);
    feed.innerHTML = visible.map(cardHTML).join('');
    empty.hidden = list.length > 0;

    const btn = document.getElementById('loadMore');
    const hasMore = state.shown < list.length;
    btn.disabled = !hasMore;
    btn.innerHTML = hasMore
      ? '<span class="load-more__spinner" aria-hidden="true"></span>加载更多'
      : '已经到底啦，共 ' + list.length + ' 条';

    const totalEl = document.getElementById('listTotal');
    const filtering = state.keyword || state.cat;
    totalEl.textContent = filtering ? String(list.length) : D.ENTRY_LIST_TOTAL;
    window.qlEnhanceIcons();
  }

  /* ---------- 搜索 / 筛选面板 ---------- */
  function initToolbar() {
    const kw = document.getElementById('kwInput');
    let timer = null;
    kw.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.keyword = kw.value; state.shown = PAGE; renderList(); }, 220);
    });

    const btn = document.getElementById('filterBtn');
    const panel = document.getElementById('filterPanel');
    btn.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open;
      btn.classList.toggle('is-on', open);
      btn.setAttribute('aria-expanded', String(open));
    });

    // 分类筛选 chips（先补全部分类）
    const chipBox = document.getElementById('filterChips');
    chipBox.innerHTML += D.CATEGORIES
      .map((c) => `<button type="button" class="chip" data-cat="${c.key}">${c.name}</button>`).join('');
    chipBox.addEventListener('click', (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      state.cat = c.dataset.cat || '';
      state.shown = PAGE;
      syncCatUI();
      renderList();
    });

    document.getElementById('sortChips').addEventListener('click', (e) => {
      const c = e.target.closest('.chip');
      if (!c) return;
      state.sort = c.dataset.sort;
      document.querySelectorAll('#sortChips .chip').forEach((x) => x.classList.toggle('is-active', x === c));
      // 排序仅在“最新发布”Tab 下生效
      if (state.tab !== '最新发布') {
        document.querySelector('#listTabs button').click();
      } else {
        state.shown = PAGE;
        renderList();
      }
    });

    document.getElementById('loadMore').addEventListener('click', function () {
      if (this.disabled) return;
      this.classList.add('is-loading');
      setTimeout(() => {
        state.shown += PAGE;
        this.classList.remove('is-loading');
        renderList();
      }, 480);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderCats();
    renderTabs();
    initToolbar();
    renderList();
    window.qlEnhanceIcons();
  });
})();
