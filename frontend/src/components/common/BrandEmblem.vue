<script setup lang="ts">
// 品牌徽章：金色八瓣如意纹外环 + 白玉圆盘 + 墨青毛笔“齐”字 + 金色托底
// 对照原型左上 Logo 以纯 SVG 重绘（源稿徽章仅约 40px，位图放大发虚），任意倍率清晰。
withDefaults(defineProps<{ size?: number | string }>(), { size: 40 })
</script>

<template>
  <svg
    class="brand-emblem"
    :width="size"
    :height="size"
    viewBox="0 0 48 48"
    fill="none"
    role="img"
    aria-label="齐鲁拾遗徽章"
  >
    <defs>
      <linearGradient id="be-gold" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
        <stop offset="0" stop-color="#f0d79e" />
        <stop offset="0.45" stop-color="#d3ac5f" />
        <stop offset="1" stop-color="#a87b2e" />
      </linearGradient>
      <radialGradient id="be-disc" cx="0.42" cy="0.36" r="0.75">
        <stop offset="0" stop-color="#fffdf6" />
        <stop offset="1" stop-color="#f3ead6" />
      </radialGradient>
    </defs>

    <!-- 八瓣如意外环：单瓣定位 12 点方向，绕中心旋转 8 次 -->
    <g stroke="#9a6f28" stroke-width="0.7" stroke-linejoin="round">
      <path
        v-for="n in 8"
        :key="n"
        d="M21 16.2 C19.4 11.4 19.2 6.6 24 2.8 C28.8 6.6 28.6 11.4 27 16.2 C26 14.6 22 14.6 21 16.2 Z"
        fill="url(#be-gold)"
        :transform="`rotate(${(n - 1) * 45} 24 24)`"
      />
    </g>

    <!-- 白玉圆盘 + 金环 -->
    <circle cx="24" cy="24" r="12.6" fill="url(#be-disc)" stroke="url(#be-gold)" stroke-width="1.6" />
    <circle cx="24" cy="24" r="10.8" fill="none" stroke="rgba(168,123,46,0.35)" stroke-width="0.6" />

    <!-- 墨青毛笔“齐” -->
    <text
      x="24"
      y="25.4"
      text-anchor="middle"
      dominant-baseline="central"
      font-family="'Ma Shan Zheng','LiSu','STKaiti','KaiTi',serif"
      font-size="15"
      fill="#1a4563"
    >齐</text>

    <!-- 底部托子 -->
    <path
      d="M18.5 39.6 Q24 43.4 29.5 39.6 Q28 42.4 24 42.8 Q20 42.4 18.5 39.6 Z"
      fill="url(#be-gold)"
      stroke="#9a6f28"
      stroke-width="0.6"
      stroke-linejoin="round"
    />
  </svg>
</template>
