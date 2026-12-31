import { ref } from 'vue'
import { getRegionChildren, getRegionTowns, type RegionTown } from '@/api/region'
import type { Region } from '@/types'

// 市→区县→乡镇级联的懒加载选项与加载态（首页筛选与条目列表抽屉共用）。
// 选中值（市/区县/乡镇）由各自视图管理，这里只收口重复的下级选项拉取与文案。
export function useRegionCascade() {
  const districts = ref<Region[]>([])
  const towns = ref<RegionTown[]>([])
  const districtsLoading = ref(false)
  const townsLoading = ref(false)

  async function loadDistricts(adcode: string | number) {
    if (!adcode) {
      districts.value = []
      return
    }
    districtsLoading.value = true
    try {
      districts.value = await getRegionChildren(Number(adcode))
    } finally {
      districtsLoading.value = false
    }
  }

  async function loadTowns(adcode: string | number) {
    if (!adcode) {
      towns.value = []
      return
    }
    townsLoading.value = true
    try {
      towns.value = await getRegionTowns(Number(adcode))
    } finally {
      townsLoading.value = false
    }
  }

  function townLabel(districtAdcode: string | number): string {
    if (!districtAdcode) return '请先选区县'
    if (townsLoading.value) return '乡镇加载中…'
    return towns.value.length ? '全部乡镇/村' : '暂无乡镇/村数据'
  }

  return { districts, towns, districtsLoading, townsLoading, loadDistricts, loadTowns, townLabel }
}