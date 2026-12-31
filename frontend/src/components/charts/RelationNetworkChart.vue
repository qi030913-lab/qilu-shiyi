<script setup lang="ts">
// 续写关系网：中心社区 hub + 六地市节点，CSS 径向布局 + SVG 连线（对齐静态高保真版 works.css net-graph）
import { computed } from 'vue'
import type { RelationNetwork } from '@/types'

const props = defineProps<{ data: RelationNetwork }>()

// 原型六节点方位（顶/右上/右/右下/左下/左），保证渲染确定
const NODE_POS = [
  { x: 50, y: 9 },
  { x: 79, y: 23 },
  { x: 81, y: 53 },
  { x: 71, y: 88 },
  { x: 26, y: 88 },
  { x: 16, y: 53 },
]

const positions = computed(() => props.data.nodes.map((_, i) => NODE_POS[i % NODE_POS.length]))
const hubLines = computed(() => props.data.center.name.split('\n'))

// 头像字牌兜底色：与 WorkCard 同源的姓氏哈希色板
const AVATAR_TONES = ['#2f6d96', '#358a7a', '#b98a48', '#c8402f', '#7a5ca8', '#4d88ae', '#a93226', '#2a6f62']
function toneOf(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}
</script>

<template>
  <div class="net-graph">
    <svg class="net-graph__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <line v-for="(p, i) in positions" :key="`l${i}`" x1="50" y1="50" :x2="p.x" :y2="p.y" />
    </svg>
    <div class="net-hub">
      <template v-for="(line, i) in hubLines" :key="i">
        {{ line }}<br v-if="i < hubLines.length - 1" />
      </template>
    </div>
    <div
      v-for="(n, i) in data.nodes"
      :key="n.name"
      class="net-node"
      :style="{ '--x': `${positions[i].x}%`, '--y': `${positions[i].y}%` }"
    >
      <span class="net-node__avatar" :style="{ background: toneOf(n.name) }">{{ n.name.charAt(0) }}</span>
      <span class="net-node__txt">
        <b>{{ n.name }}</b>
        <small>{{ n.value }}</small>
      </span>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.net-graph {
  position: relative;
  height: 282px;

  &__lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;

    line {
      stroke: rgba(125, 170, 200, 0.55);
      stroke-width: 0.4;
    }
  }
}
.net-hub {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  text-align: center;
  font-size: 13.5px;
  font-weight: 800;
  line-height: 1.5;
  color: $color-primary-700;
  background: radial-gradient(circle at 32% 28%, #f5fafd, $color-primary-100 78%);
  border: 1.5px solid rgba(47, 109, 150, 0.22);
  box-shadow: 0 8px 22px rgba(31, 85, 122, 0.14);
}
.net-node {
  position: absolute;
  left: var(--x);
  top: var(--y);
  transform: translate(-50%, -50%);
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;

  &__avatar {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 13px;
    font-weight: 700;
    color: #fff;
    flex: none;
    border: 2px solid #fff;
    box-shadow: $shadow-sm;
  }
  b {
    display: block;
    font-size: 12.5px;
    color: $color-ink-800;
    line-height: 1.35;
  }
  small {
    display: block;
    font-size: 10.5px;
    color: $color-ink-500;
    font-weight: 600;
  }
}

/* 手机：hub 胶囊置顶，节点纵向小卡（对照手机版6） */
@media (max-width: 860px) {
  .net-graph {
    height: auto;
    display: flex;
    flex-direction: column;
    gap: 7px;

    &__lines { display: none; }
  }
  .net-hub {
    position: static;
    transform: none;
    width: 100%;
    height: auto;
    border-radius: $radius-pill;
    padding: 9px 0;
    font-size: 12.5px;
    color: #fff;
    background: radial-gradient(circle at 32% 28%, $color-primary-400, $color-primary-700);
    border: none;
    box-shadow: 0 8px 22px rgba(31, 85, 122, 0.35);
  }
  .net-node {
    position: static;
    transform: none;
    white-space: normal;
    padding: 4px 9px 4px 5px;
    gap: 6px;
    background: $color-paper-50;
    border: $border-light;
    border-radius: $radius-pill;
    box-shadow: $shadow-xs;

    &__avatar {
      width: 26px;
      height: 26px;
      font-size: 10px;
      border-width: 1.5px;
    }
    b { font-size: 11px; }
    small {
      font-size: 9.5px;
      color: $color-primary-600;
      font-weight: 700;
    }
  }
}
</style>