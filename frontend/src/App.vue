<script setup lang="ts">
import { onMounted } from 'vue'
import InkToast from '@/components/ink/InkToast.vue'
import { useAuthStore } from '@/stores/auth'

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
</script>

<template>
  <RouterView />
  <InkToast />
</template>
