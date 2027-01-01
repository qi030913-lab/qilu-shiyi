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

  // 短窗口内相同内容去重：http 拦截器与业务 catch 可能对同一错误各弹一次
  let lastMessage = ''
  let lastAt = 0

  function showToast(message: string, type: ToastType = 'info', duration = 2600) {
    const now = Date.now()
    if (message === lastMessage && now - lastAt < 500) return
    lastMessage = message
    lastAt = now
    const id = seq++
    toasts.value.push({ id, type, message })
    setTimeout(() => dismiss(id), duration)
  }

  return { toasts, showToast, dismiss }
})
