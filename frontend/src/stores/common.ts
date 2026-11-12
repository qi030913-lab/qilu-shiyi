import { ref } from 'vue'
import { defineStore } from 'pinia'

export type ToastType = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  type: ToastType
  message: string
}

let seq = 1

// 全局轻提示：组件层由 InkToast 统一渲染
export const useCommonStore = defineStore('common', () => {
  const toasts = ref<Toast[]>([])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  function showToast(message: string, type: ToastType = 'info', duration = 2600) {
    const id = seq++
    toasts.value.push({ id, type, message })
    setTimeout(() => dismiss(id), duration)
  }

  return { toasts, showToast, dismiss }
})
