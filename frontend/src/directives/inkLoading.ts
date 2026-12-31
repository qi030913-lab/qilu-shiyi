// 统一加载体系：容器级骨架加载指令 v-ink-loading
// 与 InkSkeleton/LoadingBlock 同一视觉语言（纸色遮罩 + shimmer 骨架条），
// 取代 Element Plus 的 v-loading，使前后台加载动效全局一致。
//
// 用法：
//   <div v-ink-loading="loading">…</div>            // 布尔值，仅遮罩骨架
//   <el-table v-ink-loading="loading" :data="rows"> // 表格同样适用
//   <div v-ink-loading="'正在加载列表…'">…</div>     // 传字符串时附带文案
//
// 实现说明：在宿主元素内插入绝对定位遮罩层（shimmer 骨架条居中）；
// 宿主若为 static 定位则补 relative。样式为模块内一次性注入的全局 CSS。

interface InkLoadingBinding {
  value: boolean | string
}

const OVERLAY_CLASS = 'ink-loading-overlay'
const PARENT_CLASS = 'ink-loading-parent--relative'

const STYLE_ID = 'ink-loading-style'

const css = `
.ink-loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(253, 251, 245, 0.78);
  border-radius: inherit;
  transition: opacity 0.2s ease;
}
.ink-loading-overlay .ink-loading-lines {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(320px, 100%);
}
.ink-loading-overlay .ink-loading-bar {
  height: 14px;
  border-radius: 6px;
  background: linear-gradient(90deg, #e3ecf2 25%, rgba(173, 203, 223, 0.45) 37%, #e3ecf2 63%);
  background-size: 400% 100%;
  animation: ink-loading-shimmer 1.4s ease infinite;
}
.ink-loading-overlay .ink-loading-bar--title {
  height: 18px;
  width: 46%;
}
.ink-loading-overlay .ink-loading-text {
  margin: 4px 0 0;
  font-size: 13px;
  color: #788991;
  text-align: center;
}
.ink-loading-parent--relative {
  position: relative !important;
}
@keyframes ink-loading-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}
`

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = css
  document.head.appendChild(style)
}

function createOverlay(text?: string) {
  const overlay = document.createElement('div')
  overlay.className = OVERLAY_CLASS
  const lines = document.createElement('div')
  lines.className = 'ink-loading-lines'
  lines.setAttribute('aria-hidden', 'true')
  const widths = ['46%', '100%', '88%', '70%']
  widths.forEach((w, i) => {
    const bar = document.createElement('span')
    bar.className = i === 0 ? 'ink-loading-bar ink-loading-bar--title' : 'ink-loading-bar'
    bar.style.width = w
    lines.appendChild(bar)
  })
  overlay.appendChild(lines)
  if (text) {
    const p = document.createElement('p')
    p.className = 'ink-loading-text'
    p.textContent = text
    overlay.appendChild(p)
  }
  return overlay
}

function resolve(binding: InkLoadingBinding) {
  const shown = binding.value !== false && binding.value !== undefined && binding.value !== null
  const text = typeof binding.value === 'string' ? binding.value : undefined
  return { shown, text }
}

function mount(el: HTMLElement, binding: InkLoadingBinding) {
  ensureStyle()
  const { shown, text } = resolve(binding)
  if (!shown) return
  const overlay = createOverlay(text)
  overlay.dataset.inkLoading = ''
  if (getComputedStyle(el).position === 'static') {
    el.classList.add(PARENT_CLASS)
    overlay.dataset.inkLoadingRelative = ''
  }
  el.appendChild(overlay)
}

function sync(el: HTMLElement, binding: InkLoadingBinding) {
  const { shown, text } = resolve(binding)
  let overlay = el.querySelector<HTMLElement>(`:scope > .${OVERLAY_CLASS}`)
  if (shown && !overlay) {
    mount(el, binding)
    return
  }
  if (!shown && overlay) {
    overlay.remove()
    if (el.classList.contains(PARENT_CLASS)) el.classList.remove(PARENT_CLASS)
    return
  }
  // 已显示时仅同步文案（如从无文案切换到带文案）
  if (overlay) {
    const textEl = overlay.querySelector<HTMLElement>('.ink-loading-text')
    if (text && !textEl) {
      const p = document.createElement('p')
      p.className = 'ink-loading-text'
      p.textContent = text
      overlay.appendChild(p)
    } else if (!text && textEl) {
      textEl.remove()
    } else if (text && textEl && textEl.textContent !== text) {
      textEl.textContent = text
    }
  }
}

function unmount(el: HTMLElement) {
  el.querySelector(`:scope > .${OVERLAY_CLASS}`)?.remove()
  el.classList.remove(PARENT_CLASS)
}

export const inkLoading = {
  mounted(el: HTMLElement, binding: { value: InkLoadingBinding['value'] }) {
    mount(el, { value: binding.value })
  },
  updated(el: HTMLElement, binding: { value: InkLoadingBinding['value'] }) {
    sync(el, { value: binding.value })
  },
  unmounted(el: HTMLElement) {
    unmount(el)
  },
}

export default inkLoading
