<script setup lang="ts">
// 阶段 1 占位页：让导航骨架全链路可点，阶段 3 逐屏替换为高保真视图
import PageHero from '@/components/ink/PageHero.vue'
import EmptyState from '@/components/ink/EmptyState.vue'

defineProps<{
  title: string
  hint?: string
}>()
</script>

<template>
  <PageHero :title="title" compact>
    <template #default>
      <p class="placeholder__tag">阶段 1 骨架 · 阶段 3 高保真交付</p>
    </template>
  </PageHero>
  <section class="container placeholder__body">
    <EmptyState :text="`「${title}」正在精心营建中`" :hint="hint ?? '设计系统与数据通道已就绪，页面内容将在 M1 里程碑完成。'" />
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.placeholder {
  &__tag {
    display: inline-block;
    margin-top: $sp-4;
    font-size: $fs-sm;
    color: $color-ink-500;
    letter-spacing: 0.1em;
  }
  &__body {
    padding: $sp-12 0;
  }
}
</style>
