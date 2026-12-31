<script setup lang="ts">
// 学生成果页专用线性图标：路径取自静态高保真版 common.js QL_ICONS（24×24 描边，currentColor 继承）
// 仅纯展示用，补齐 InkIcon 未收录的 gate/award/city/course/chart/cap/copy/chevronRight 等原型图标
withDefaults(
  defineProps<{
    name: string
    size?: number | string
    strokeWidth?: number
  }>(),
  { size: 20, strokeWidth: 1.8 },
)

const icons: Record<string, string> = {
  // 书院门楼（页头大图标）
  gate: '<path d="M3 9.5 12 4.5l9 5"/><path d="M5 9.5V21M19 9.5V21"/><path d="M2.8 21h18.4"/><path d="M5 12h14"/><circle cx="12" cy="14.4" r="1.6"/><path d="M9.4 20c.4-2.3 1.4-3.5 2.6-3.5s2.2 1.2 2.6 3.5"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.8 13.5-1.3 7L12 18.2l4.5 2.3-1.3-7"/>',
  city: '<path d="M3 21h18"/><path d="M5 21V7l6-3v17M14 21V10l5 2.5V21"/><path d="M8 9h.01M8 12.5h.01M8 16h.01M17 15h.01M17 18h.01"/>',
  course: '<path d="m2 8.5 10-4 10 4-10 4z"/><path d="M6 10.5V16c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-5.5"/>',
  chart: '<path d="M4 4v16h16"/><path d="m8 15 3-4 3 2.5L19 8"/>',
  cap: '<path d="m2 9 10-4.5L22 9 12 13.5 2 9Z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  send: '<path d="M21 3 3 10.5l7 2.5 2.5 7z"/><path d="m10 13 11-10"/>',
  chevronRight: '<path d="m9 5 7 7-7 7"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c0-3.4 2.9-5.5 6.5-5.5s6.5 2.1 6.5 5.5"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M17.5 14.7c2.3.7 4 2.5 4 5.3"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9.5 12h5M9.5 15.5h5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.3 10.7 7.4-4.3M8.3 13.3l7.4 4.3"/>',
}
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    :stroke-width="strokeWidth"
    stroke="currentColor"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    v-html="icons[name] ?? ''"
  />
</template>