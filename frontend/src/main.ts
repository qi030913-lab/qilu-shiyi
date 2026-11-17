import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { useSiteStore } from './stores/site'
import './styles/index.scss'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
app.mount('#app')

// C5：非阻塞首载装修公开树，失败在 store 内整体回落默认树，不挡首屏渲染
void useSiteStore().ensureLoaded({
  preview: window.location.search.includes('preview=1'),
})
