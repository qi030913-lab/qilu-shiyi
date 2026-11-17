// 站点装修公开树 store：main.ts 非阻塞首载，前台组件只读取不修改（编辑走控制台 api/console 链路）。
// 任何加载失败都整体回落到代码默认树，保证前台永远可渲染；loaded/loadFailed 供组件与单测观测。
import { ref } from 'vue'
import { defineStore } from 'pinia'
import { getPublicLayout } from '@/api/site'
import { cloneDefaultLayout } from '@/constants/siteLayout'
import type { SiteLayoutTree } from '@/types'

export interface EnsureLayoutOptions {
  // 管理员预览：带 ?preview=1 直读 draft，匿名/学生会被后端 403 拒绝（此时回落 published 默认树）
  preview?: boolean
  // 忽略已加载/在途状态强制重拉
  force?: boolean
}

export const useSiteStore = defineStore('site', () => {
  const tree = ref<SiteLayoutTree>(cloneDefaultLayout())
  const loaded = ref(false)
  const loadFailed = ref(false)
  const preview = ref(false)
  let inFlight: Promise<void> | null = null

  async function ensureLoaded(options: EnsureLayoutOptions = {}): Promise<void> {
    const wantPreview = options.preview ?? false
    if (inFlight && !options.force) return inFlight
    if (loaded.value && !options.force) return

    const task = (async () => {
      try {
        const remote = await getPublicLayout(wantPreview)
        tree.value = remote
        preview.value = wantPreview
        loadFailed.value = false
      } catch {
        // 网络异常 / 403 预览拒绝：整树回落到与后端默认树同值的前端常量，不留半渲染状态
        tree.value = cloneDefaultLayout()
        preview.value = false
        loadFailed.value = true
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

  return { tree, loaded, loadFailed, preview, ensureLoaded }
})
