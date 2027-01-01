import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { useSiteStore } from './stores/site'
import { useHomeBackgroundStore } from './stores/homeBackground'
import { inkLoading } from './directives/inkLoading'
import './styles/index.scss'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
// 统一加载体系：容器级加载指令，前后台共用同一水墨视觉（替代 Element v-loading）
app.directive('ink-loading', inkLoading)
app.mount('#app')

// C5：非阻塞首载装修公开树，失败在 store 内整体回落默认树，不挡首屏渲染
void useSiteStore().ensureLoaded({
  preview: window.location.search.includes('preview=1'),
})
// 首页背景运营：非阻塞首载，失败回落默认「青绿山海」
void useHomeBackgroundStore().ensureLoaded()
