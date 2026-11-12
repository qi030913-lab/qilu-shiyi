import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { EntrySummary } from '@/types'

export type MapLevel = 'province' | 'city' | 'district'
export type MapMode = 'region' | 'bubble' | 'scatter'

interface Crumb {
  level: MapLevel
  adcode: number
  name: string
}

const PROVINCE_CRUMB: Crumb = { level: 'province', adcode: 370000, name: '山东省' }

// 水墨地图下钻状态机：阶段 2 InkMap 组件订阅本 store 驱动 registerMap 切换
export const useMapStore = defineStore('map', () => {
  const level = ref<MapLevel>('province')
  const currentAdcode = ref(370000)
  const breadcrumb = ref<Crumb[]>([PROVINCE_CRUMB])
  const mode = ref<MapMode>('bubble')
  const selectedEntry = ref<EntrySummary | null>(null)

  const currentName = computed(() => breadcrumb.value[breadcrumb.value.length - 1]?.name ?? '山东省')

  function drillTo(adcode: number, name: string) {
    const nextLevel: MapLevel = level.value === 'province' ? 'city' : 'district'
    level.value = nextLevel
    currentAdcode.value = adcode
    breadcrumb.value = [...breadcrumb.value, { level: nextLevel, adcode, name }]
  }

  function drillUp(targetLevel?: MapLevel) {
    if (breadcrumb.value.length <= 1) return
    if (!targetLevel) {
      breadcrumb.value = breadcrumb.value.slice(0, -1)
    } else {
      const index = breadcrumb.value.findIndex((c) => c.level === targetLevel)
      breadcrumb.value = index >= 0 ? breadcrumb.value.slice(0, index + 1) : [PROVINCE_CRUMB]
    }
    const current = breadcrumb.value[breadcrumb.value.length - 1]
    level.value = current.level
    currentAdcode.value = current.adcode
  }

  function reset() {
    level.value = 'province'
    currentAdcode.value = 370000
    breadcrumb.value = [PROVINCE_CRUMB]
    selectedEntry.value = null
  }

  function selectEntry(entry: EntrySummary | null) {
    selectedEntry.value = entry
  }

  return {
    level,
    currentAdcode,
    currentName,
    breadcrumb,
    mode,
    selectedEntry,
    drillTo,
    drillUp,
    reset,
    selectEntry,
  }
})
