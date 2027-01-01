// 城市代表图标（地图点景）共享缓存：接口只拉一次，所有 InkMap 实例复用；
// 接口失败时回落 layers/landmarks 的内置默认，保证地图装饰不因网络抖动消失。
import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getMapLandmarks } from '@/api/region'
import {
  DEFAULT_MAP_LANDMARKS,
  resolveLandmarks,
  type ResolvedLandmark,
} from '@/components/maps/InkMap/layers/landmarks'
import type { MapLandmark } from '@/types'

export const useLandmarkStore = defineStore('landmark', () => {
  const items = ref<ResolvedLandmark[]>([])
  const loaded = ref(false)
  let pending: Promise<void> | null = null

  async function ensureLoaded(): Promise<void> {
    if (loaded.value) return
    if (pending) return pending
    pending = getMapLandmarks()
      .then((rows: MapLandmark[]) => {
        items.value = resolveLandmarks(rows)
      })
      .catch(() => {
        // 接口不可用（离线/后端异常）：用内置默认兜底，并视作已加载避免每次重试
        items.value = resolveLandmarks(DEFAULT_MAP_LANDMARKS)
      })
      .finally(() => {
        loaded.value = true
        pending = null
      })
    return pending
  }

  /** 控制台修改地标后调用：下次地图挂载重新拉取 */
  function invalidate(): void {
    loaded.value = false
  }

  return { items, loaded, ensureLoaded, invalidate }
})
