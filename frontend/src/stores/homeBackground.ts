// 首页背景运营 store：公开配置全局共享，main.ts 非阻塞首载；
// 管理员保存后调用 apply() 即刻更新前台，无需刷新；失败整体回落默认「青绿山海」。
import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getPublicHomeBackground } from '@/api/siteops'
import { DEFAULT_HOME_BACKGROUND } from '@/constants/homeBackground'
import type { PublicHomeBackground } from '@/types'

export const useHomeBackgroundStore = defineStore('homeBackground', () => {
  const config = ref<PublicHomeBackground>({ ...DEFAULT_HOME_BACKGROUND })
  const loaded = ref(false)
  let inFlight: Promise<void> | null = null

  async function ensureLoaded(force = false): Promise<void> {
    if (inFlight && !force) return inFlight
    if (loaded.value && !force) return
    const task = (async () => {
      try {
        config.value = await getPublicHomeBackground()
      } catch {
        config.value = { ...DEFAULT_HOME_BACKGROUND }
      } finally {
        loaded.value = true
      }
    })()
    inFlight = task
    try {
      await task
    } finally {
      if (inFlight === task) inFlight = null
    }
  }

  function apply(next: PublicHomeBackground): void {
    config.value = { ...next }
    loaded.value = true
  }

  return { config, loaded, ensureLoaded, apply }
})
