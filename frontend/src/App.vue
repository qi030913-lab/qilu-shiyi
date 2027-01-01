<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import InkToast from '@/components/ink/InkToast.vue'
import { useAuthStore } from '@/stores/auth'
import { useHomeBackgroundStore } from '@/stores/homeBackground'
import { resolveHomeBackground } from '@/constants/homeBackground'

// 刷新后凭 localStorage 中的 JWT 恢复用户信息；令牌失效（401）则清空会话
const auth = useAuthStore()
onMounted(async () => {
  if (!auth.token) return
  try {
    await auth.fetchMe()
  } catch {
    auth.logout()
  }
})

// 首页背景仅作用于首页：注入 :root 变量驱动 body::before，离开首页立即清除，
// 保证其它页面与后台始终显示默认水墨长卷。
const route = useRoute()
const homeBg = useHomeBackgroundStore()

function applyHomeBackground() {
  const root = document.documentElement
  if (route.name !== 'home') {
    root.style.removeProperty('--ql-home-bg-image')
    root.style.removeProperty('--ql-home-bg-overlay')
    return
  }
  const resolved = resolveHomeBackground(homeBg.config)
  root.style.setProperty('--ql-home-bg-image', resolved.imageVar)
  root.style.setProperty('--ql-home-bg-overlay', resolved.overlayVar)
}

watch(() => route.name, applyHomeBackground, { immediate: true })
watch(() => homeBg.config, applyHomeBackground, { deep: true })
</script>

<template>
  <RouterView />
  <InkToast />
</template>
