<script setup lang="ts">
// 前台公告条：消费公开 /announcements（后端已按置顶/时间排序并过滤生效窗口），
// 并承载 C5 装修树的 globalAnnouncement 单条文案。
// 两个来源都为空时整个组件不渲染任何 DOM，保证零行播种+默认树下首页视觉零变化；请求失败同样静默不渲染。
import { computed, onMounted, ref } from 'vue'
import { getPublicAnnouncements } from '@/api/siteops'
import InkIcon from '@/components/common/InkIcon.vue'
import { useSiteStore } from '@/stores/site'
import type { PublicAnnouncement } from '@/types'

const items = ref<PublicAnnouncement[]>([])
const site = useSiteStore()
// 空串即不渲染（后端校验文案明示该口径）
const globalText = computed(() => site.tree.branding.globalAnnouncement)

onMounted(async () => {
  try {
    items.value = await getPublicAnnouncements()
  } catch {
    // 公告通道故障不阻断首页，公告条保持缺席
    items.value = []
  }
})
</script>

<template>
  <!-- C5 装修全局公告：与内容型公告各自独立成条，二者可同时存在 -->
  <div v-if="globalText" class="ann-bar">
    <div class="container ann-bar__inner">
      <span class="ann-bar__bell">
        <InkIcon name="bell" :size="14" :stroke-width="2" />
      </span>
      <p class="ann-bar__text">
        <span class="ann-bar__title">{{ globalText }}</span>
      </p>
    </div>
  </div>
  <!-- v-if 守根：无内容型公告时零 DOM，匿名 e2e 与既有布局完全不受影响 -->
  <div v-if="items.length" class="ann-bar">
    <div class="container ann-bar__inner">
      <span class="ann-bar__bell">
        <InkIcon name="bell" :size="14" :stroke-width="2" />
      </span>
      <p class="ann-bar__text">
        <span v-if="items[0].isPinned" class="ann-bar__pin">置顶</span>
        <span class="ann-bar__title">{{ items[0].title }}</span>
        <span v-if="items.length > 1" class="ann-bar__more">等 {{ items.length }} 条公告</span>
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ann-bar {
  position: relative;
  z-index: $z-header;
  background: $color-ochre-50;
  border-bottom: 1px solid $color-ochre-100;

  &__inner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: $sp-2;
    min-height: 36px;
    padding-top: 6px;
    padding-bottom: 6px;
  }

  &__bell {
    display: inline-flex;
    color: $color-cinnabar-600;
    flex-shrink: 0;
  }

  &__text {
    display: inline-flex;
    align-items: center;
    gap: $sp-2;
    margin: 0;
    font-size: $fs-sm;
    color: $color-ochre-700;
    min-width: 0;
  }

  &__pin {
    flex-shrink: 0;
    padding: 1px 6px;
    font-size: $fs-xs;
    color: #fff;
    background: $color-cinnabar-500;
    border-radius: $radius-base;
  }

  &__title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__more {
    flex-shrink: 0;
    color: $color-ink-500;
    font-size: $fs-xs;
  }
}
</style>
