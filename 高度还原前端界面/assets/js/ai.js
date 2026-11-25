/* ================================================================
 * ai.js — AI 助手页交互（纯静态 mock，无网络请求）
 * 能力卡 / 提问建议（分类 + 换一换）/ 对话流（演示问答 + 打字指示）
 * 右栏四 Tab / 相关条目 / 研学路线 / 底部三栏 / 模式开关
 * ================================================================ */
(function () {
  'use strict';

  const D = window.QL_DATA;
  const icon = (n, c) => window.qlIcon(n, c || '');
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (m) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  document.addEventListener('DOMContentLoaded', () => {
    renderCaps();
    initSuggest();
    renderThread();
    initChat();
    initSideTabs();
    renderRelated();
    renderRoute();
    renderBottom();
    initModes();
    window.qlEnhanceIcons();
  });

  /* ---------- 五大能力卡 ---------- */
  function renderCaps() {
    document.getElementById('aiCaps').innerHTML = D.AI_CAPS.map((c) => `
      <div class="ai-cap ${c.soon ? 'ai-cap--soon' : ''}" ${c.soon ? 'data-pending="跨模态以图搜图"' : 'data-focus-chat'}>
        <span class="ai-cap__icon ai-cap__icon--${c.tone}">${icon(c.icon)}</span>
        <span>
          <span class="ai-cap__name">${c.name}${c.soon ? '<em class="ai-cap__soon">敬请期待</em>' : ''}</span>
          <span class="ai-cap__desc">${c.desc}</span>
        </span>
      </div>`).join('');
    document.querySelectorAll('[data-focus-chat]').forEach((el) => {
      el.addEventListener('click', () => document.getElementById('chatText').focus());
    });
  }

  /* ---------- 提问建议 ---------- */
  const suggestState = { tab: D.AI_SUGGEST_TABS[0], pool: {} };
  D.AI_SUGGEST_TABS.forEach((t) => { suggestState.pool[t] = D.AI_SUGGESTS[t].slice(); });

  function initSuggest() {
    const tabs = document.getElementById('suggestTabs');
    tabs.innerHTML = D.AI_SUGGEST_TABS.map((t, i) =>
      `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-tab="${t}">${t}</button>`).join('');
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (!btn) return;
      suggestState.tab = btn.dataset.tab;
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderSuggest();
    });
    document.getElementById('suggestSwap').addEventListener('click', () => {
      const arr = suggestState.pool[suggestState.tab];
      arr.push(arr.shift());
      renderSuggest();
      window.qlToast('已为你换一批提问灵感');
    });
    renderSuggest();
  }

  function renderSuggest() {
    const list = document.getElementById('suggestList');
    list.innerHTML = suggestState.pool[suggestState.tab].map((q) => `
      <li>
        <button type="button" data-q="${escapeHtml(q)}">
          <span class="s-icon">${icon('chat')}</span>
          <span class="s-text">${q}</span>
          <span class="s-arrow">${icon('chevron-right')}</span>
        </button>
      </li>`).join('');
    list.querySelectorAll('button[data-q]').forEach((b) => {
      b.addEventListener('click', () => {
        const ta = document.getElementById('chatText');
        ta.value = b.dataset.q;
        ta.focus();
      });
    });
    window.qlEnhanceIcons(list);
  }

  /* ---------- 对话流 ---------- */
  function userMsgHTML(text) {
    return `
      <div class="msg msg--user">
        <span class="msg__avatar msg__avatar--user">${icon('user')}</span>
        <div class="msg__bubble"><div class="msg__text">${escapeHtml(text)}</div></div>
      </div>`;
  }

  function actionsHTML() {
    return `
      <div class="chat-actions">
        <button class="chat-act" type="button" data-act="copy" aria-label="复制回答" title="复制回答">${icon('copy')}</button>
        <button class="chat-act" type="button" data-act="like" aria-label="有用" title="有用">${icon('thumb-up')}</button>
        <button class="chat-act" type="button" data-act="dislike" aria-label="没用" title="没用">${icon('thumb-down')}</button>
      </div>`;
  }

  function refsHTML(refs) {
    return `<div class="chat-refs">
      <span class="chat-refs__label">参考来源：</span>
      ${refs.map((r) => `<a href="#" data-pending="${r}">${r}</a>`).join('')}
    </div>`;
  }

  function richAnswerHTML(t) {
    const points = t.points.map((p, i) => `
      <div class="ai-point">
        <span class="ai-point__no">${i + 1}</span>
        <p><b>${p.t}</b> <span>${p.d}</span></p>
      </div>`).join('');
    const places = t.places.map((p) => `
      <a class="chat-place" href="entry.html">
        <span class="chat-place__img"><img src="${p.img}" alt="${p.name}"></span>
        <span class="chat-place__body">
          <span class="chat-place__name">${p.name}</span>
          <span class="chat-place__sub">${p.sub}</span>
        </span>
      </a>`).join('');
    return `
      <p>${t.intro}</p>
      <div class="ai-points">${points}</div>
      <p class="ai-lead">${t.lead}</p>
      <div class="chat-places">${places}</div>
      <p class="ai-closing">${t.closing}</p>
      ${refsHTML(t.refs)}
      ${actionsHTML()}`;
  }

  function fallbackAnswerHTML(f) {
    return `<p>${f.intro}</p>${refsHTML(f.refs)}${actionsHTML()}`;
  }

  function aiMsgHTML(inner) {
    return `
      <div class="msg msg--ai">
        <span class="msg__avatar msg__avatar--ai"><img src="assets/img/extras/robot-mascot.jpeg" alt="AI 助手" loading="lazy"></span>
        <div class="msg__bubble"><div class="ai-bubble">${inner}</div></div>
      </div>`;
  }

  function typingHTML() {
    return `
      <div class="msg msg--ai msg--typing" id="chatTyping">
        <span class="msg__avatar msg__avatar--ai"><img src="assets/img/extras/robot-mascot.jpeg" alt="AI 助手"></span>
        <div class="msg__bubble">
          <div class="ai-bubble">
            <span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>
          </div>
        </div>
      </div>`;
  }

  function renderThread() {
    const thread = document.getElementById('chatThread');
    thread.innerHTML =
      userMsgHTML(D.AI_THREAD.question) +
      aiMsgHTML(richAnswerHTML(D.AI_THREAD));
  }

  function initChat() {
    const thread = document.getElementById('chatThread');
    const ta = document.getElementById('chatText');

    function scrollBottom() {
      thread.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }

    let sending = false;
    function send() {
      const text = ta.value.trim();
      if (!text) {
        window.qlToast('请先输入你想问的问题');
        return;
      }
      if (sending) return; // 打字指示未结束前防重入，避免重复消息与同 id 节点
      sending = true;
      thread.insertAdjacentHTML('beforeend', userMsgHTML(text));
      ta.value = '';
      ta.style.height = 'auto';
      thread.insertAdjacentHTML('beforeend', typingHTML());
      window.qlEnhanceIcons(thread);
      scrollBottom();

      setTimeout(() => {
        const typing = document.getElementById('chatTyping');
        if (typing) typing.remove();
        const isPreset = text === D.AI_THREAD.question;
        thread.insertAdjacentHTML('beforeend',
          aiMsgHTML(isPreset ? richAnswerHTML(D.AI_THREAD) : fallbackAnswerHTML(D.AI_FALLBACK)));
        window.qlEnhanceIcons(thread);
        sending = false;
        scrollBottom();
      }, 680);
    }

    document.getElementById('chatSend').addEventListener('click', send);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });

    /* 回答操作：复制 / 有用 / 没用（事件委托，覆盖后续新消息） */
    thread.addEventListener('click', (e) => {
      const btn = e.target.closest('.chat-act');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'copy') {
        const bubble = btn.closest('.ai-bubble');
        const text = bubble.innerText.replace(/\s+/g, ' ').trim();
        const done = () => window.qlToast('回答内容已复制到剪贴板');
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => window.qlToast('复制失败，请手动选择文本'));
        } else {
          window.qlToast('当前环境不支持自动复制');
        }
      } else if (act === 'like') {
        btn.classList.toggle('is-on');
        window.qlToast(btn.classList.contains('is-on') ? '已标记：有用' : '已取消标记');
      } else {
        btn.classList.toggle('is-on');
        window.qlToast(btn.classList.contains('is-on') ? '已反馈：没用' : '已取消反馈');
      }
    });
  }

  /* ---------- 右栏四 Tab ---------- */
  function initSideTabs() {
    const tabs = document.getElementById('sideTabs');
    tabs.innerHTML = D.AI_SIDE_TABS.map((t, i) =>
      `<button type="button" class="${i === 0 ? 'is-active' : ''}" data-side="${t}">${t}</button>`).join('');
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-side]');
      if (!btn) return;
      tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderSide(btn.dataset.side);
    });
    renderSide(D.AI_SIDE_TABS[0]);
  }

  function renderSide(key) {
    const panel = document.getElementById('sidePanel');
    if (key === '来源引用') {
      panel.innerHTML = `
        <div class="source-head">
          <span>共 ${D.AI_SOURCE_TOTAL} 条参考来源</span>
          <a href="#" data-pending="全部参考来源">查看全部 ${icon('chevron-right')}</a>
        </div>
        <div class="source-list">
          ${D.AI_SOURCES.map((s) => `
            <div class="source-item">
              <span class="source-item__no">${s.n}</span>
              <div class="source-item__main">
                <p class="source-item__title">${s.title}</p>
                <p class="source-item__meta">${s.org}　${s.date}</p>
              </div>
              <span class="source-item__tag source-item__tag--${s.tone}">${s.tag}</span>
              <a class="source-item__ext" href="#" data-pending="${s.title}" aria-label="查看原文">${icon('external')}</a>
            </div>`).join('')}
        </div>`;
    } else if (key === '相关条目') {
      panel.innerHTML = `
        <div class="side-simple-list">
          ${D.AI_RELATED.map((r) => `
            <a href="entry.html">
              ${icon('layers')}
              <span><b>${r.name}</b><span class="muted">齐鲁文化条目 · 点击查看详情</span></span>
            </a>`).join('')}
        </div>`;
    } else if (key === '推荐路线') {
      panel.innerHTML = `
        <div class="side-simple-list">
          ${D.AI_ROUTES.map((r) => `
            <a href="#" data-pending="${r.title}">
              ${icon('route')}
              <span>
                <b>${r.title}</b>
                <span class="muted">${r.days} · ${r.spots} · ${r.audience}</span>
              </span>
            </a>`).join('')}
        </div>`;
    } else {
      panel.innerHTML = `
        <div class="side-simple-list">
          ${D.AI_EXPLORE.map((x) => `
            <a href="#" data-pending="${x.q}">
              ${icon('compass')}
              <span><b>${x.q}</b><span class="muted">${x.meta}</span></span>
            </a>`).join('')}
        </div>`;
    }
    window.qlEnhanceIcons(panel);
  }

  /* ---------- 相关文化条目（固定区） ---------- */
  function renderRelated() {
    document.getElementById('relatedGrid').innerHTML = D.AI_RELATED.map((r) => `
      <a href="entry.html" title="${r.name}">
        <img src="${r.img}" alt="${r.name}" loading="lazy">
        <b>${r.name}</b>
      </a>`).join('');
  }

  /* ---------- 研学路线卡（固定区，取首条） ---------- */
  function renderRoute() {
    const r = D.AI_ROUTES[0];
    document.getElementById('routeImg').src = r.img;
    document.getElementById('routeImg').alt = r.title;
    document.getElementById('routeTitle').textContent = r.title;
    document.getElementById('routeTags').innerHTML = r.tags.map((t) => `<span>${t}</span>`).join('');
    document.getElementById('routeMeta').innerHTML = `
      <span>${icon('clock')}${r.days}</span>
      <span>${icon('map-pin')}${r.spots}</span>
      <span>${icon('users')}${r.audience}</span>`;
    window.qlEnhanceIcons(document.getElementById('routeMeta'));
  }

  /* ---------- 底部三栏 ---------- */
  function renderBottom() {
    document.getElementById('qaGrid').innerHTML = D.AI_EXAMPLES.map((x) => {
      const surname = x.author.replace(/^@/, '').split('·').pop().trim().charAt(0);
      return `
      <a class="qa-card" href="#" data-pending="学生问答示例">
        <p class="qa-card__q">${icon('search')}<span>${x.q}</span></p>
        <p class="qa-card__a">${x.a}</p>
        <p class="qa-card__author">
          <span class="avatar avatar--sm" style="background:${D.avatarTone(x.author)}">${surname}</span>
          ${x.author}
        </p>
      </a>`;
    }).join('');

    document.getElementById('knowGrid').innerHTML = D.AI_KNOWLEDGE.map((k) => `
      <a class="know-card" href="entries.html">
        <img src="${k.img}" alt="${k.title}" loading="lazy">
        <span class="know-card__body">
          <span class="know-card__title">${k.title}</span>
          <span class="know-card__count">${k.count}</span>
        </span>
      </a>`).join('');

    document.getElementById('supportGrid').innerHTML = D.AI_SUPPORT.map((s) => `
      <a class="support-tile" href="#" data-pending="${s.name}">
        <span class="support-tile__icon">${icon(s.icon)}</span>
        <b>${s.name}</b>
        <small>${s.desc}</small>
      </a>`).join('');

    window.qlEnhanceIcons(document.getElementById('qaGrid'));
    window.qlEnhanceIcons(document.getElementById('supportGrid'));
  }

  /* ---------- 模式开关 ---------- */
  function initModes() {
    document.querySelectorAll('.mode-chip[data-mode]').forEach((chip) => {
      chip.addEventListener('click', () => {
        chip.classList.toggle('is-on');
        const name = chip.textContent.trim();
        window.qlToast(chip.classList.contains('is-on') ? `已开启「${name}」` : `已关闭「${name}」`);
      });
    });
  }
})();
