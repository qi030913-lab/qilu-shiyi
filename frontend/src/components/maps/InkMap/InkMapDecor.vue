<script setup lang="ts">
// 第⑤层：SVG 国风装饰——竖排题字、指北针、朱砂印章；纯展示，pointer-events 穿透
withDefaults(defineProps<{ title?: string }>(), { title: '齐鲁乡韵图' })
</script>

<template>
  <div class="ink-map-decor" aria-hidden="true">
    <!-- 竖排毛笔题字 -->
    <div class="ink-map-decor__title">
      <span v-for="ch in title" :key="ch">{{ ch }}</span>
    </div>

    <!-- 指北针 -->
    <svg class="ink-map-decor__compass" viewBox="0 0 64 64" width="52" height="52">
      <circle cx="32" cy="32" r="28" fill="rgba(253,251,245,0.75)" stroke="#1f557a" stroke-width="1.4" />
      <path d="M32 10 L38 34 L32 29 L26 34 Z" fill="#c8402f" />
      <path d="M32 54 L26 30 L32 35 L38 30 Z" fill="#1f557a" opacity="0.75" />
      <text x="32" y="9" text-anchor="middle" font-size="9" fill="#1a4563" font-family="serif">北</text>
    </svg>

    <!-- 朱砂印章 -->
    <div class="ink-map-decor__seal">
      <span v-for="ch in '齐鲁拾遗'" :key="ch">{{ ch }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-map-decor {
  position: absolute;
  inset: 0;
  z-index: $z-map-decor;
  pointer-events: none;

  &__title {
    position: absolute;
    top: 24px;
    left: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-family: $font-brush;
    font-size: 26px;
    color: rgba(26, 69, 99, 0.72);
    letter-spacing: 6px;
    text-shadow: 0 1px 2px rgba(253, 251, 245, 0.9);
  }

  &__compass {
    position: absolute;
    top: 20px;
    right: 22px;
  }

  &__seal {
    position: absolute;
    left: 22px;
    bottom: 22px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 46px;
    height: 46px;
    padding: 5px;
    border-radius: 6px;
    background: rgba(200, 64, 47, 0.92);
    font-family: $font-brush;
    font-size: 15px;
    color: #fdfbf5;
    place-items: center;
    box-shadow: 0 2px 8px rgba(140, 42, 33, 0.35);
  }
}
</style>
