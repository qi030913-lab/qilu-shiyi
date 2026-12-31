<script setup lang="ts">
// 相关知识图谱：CSS 放射布局 + SVG 连线（PC），移动端回落横向节点链
import { computed } from 'vue'
import InkIcon from './InkIcon.vue'

export interface GraphNode {
  name: string
  kind: string
  to?: string
}

const props = defineProps<{
  center: string
  nodes: GraphNode[]
}>()

// 五个卫星位（百分比坐标），节点不足时按序取用
const slots = [
  { x: 50, y: 10 },
  { x: 88, y: 30 },
  { x: 88, y: 72 },
  { x: 50, y: 92 },
  { x: 12, y: 50 },
]

const positioned = computed(() =>
  props.nodes.slice(0, 5).map((n, i) => ({ ...n, ...slots[i] })),
)
</script>

<template>
  <div class="kgraph">
    <!-- PC 放射图 -->
    <div class="kgraph__radial">
      <svg class="kgraph__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line
          v-for="(n, i) in positioned"
          :key="i"
          x1="50"
          y1="50"
          :x2="n.x"
          :y2="n.y"
          stroke="#adcbdf"
          stroke-width="0.5"
          stroke-dasharray="2 1.6"
        />
      </svg>
      <span class="kgraph__center">{{ center }}</span>
      <component
        :is="n.to ? 'RouterLink' : 'span'"
        v-for="(n, i) in positioned"
        :key="i"
        :to="n.to"
        class="kgraph__node"
        :style="{ left: `${n.x}%`, top: `${n.y}%` }"
      >
        <span class="kgraph__node-icon"><InkIcon name="book" :size="14" /></span>
        <span class="kgraph__node-text">
          <strong>{{ n.name }}</strong>
          <em>（{{ n.kind }}）</em>
        </span>
      </component>
    </div>

    <!-- 移动端横向链 -->
    <div class="kgraph__chain">
      <span class="kgraph__center kgraph__center--chain">{{ center }}</span>
      <component
        :is="n.to ? 'RouterLink' : 'span'"
        v-for="(n, i) in positioned"
        :key="i"
        :to="n.to"
        class="kgraph__chain-node"
      >
        <strong>{{ n.name }}</strong>
        <em>（{{ n.kind }}）</em>
      </component>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.kgraph {
  &__radial {
    position: relative;
    height: 300px;
  }

  &__lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  &__center {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    padding: 8px 16px;
    border-radius: $radius-pill;
    font-size: $fs-sm;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    box-shadow: $shadow-base;
    white-space: nowrap;
    max-width: 42%;
    @include ellipsis;
  }

  &__node {
    position: absolute;
    transform: translate(-50%, -50%);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-radius: $radius-pill;
    background: $color-card;
    border: 1px solid $color-paper-300;
    box-shadow: $shadow-xs;
    transition: all $transition-base;

    &:hover {
      border-color: $color-primary-300;
      box-shadow: $shadow-sm;
    }
  }

  &__node-icon {
    flex-shrink: 0;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    @include flex-center;
    color: $color-jade-600;
    background: $color-jade-50;
  }

  &__node-text {
    strong {
      display: block;
      font-size: $fs-xs;
      color: $color-ink-800;
      font-weight: 600;
      white-space: nowrap;
    }
    em {
      font-size: 11px;
      font-style: normal;
      color: $color-ink-400;
      white-space: nowrap;
    }
  }

  &__chain {
    display: none;
  }
}

@include respond-to(md) {
  .kgraph__radial {
    display: none;
  }
  .kgraph__chain {
    display: flex;
    gap: $sp-2;
    overflow-x: auto;
    padding: $sp-2 0;
    @include slim-scroll;
  }
  .kgraph__center--chain {
    position: static;
    transform: none;
    max-width: none;
  }
  .kgraph__chain-node {
    flex-shrink: 0;
    padding: 6px 12px;
    border-radius: $radius-pill;
    background: $color-card;
    border: 1px solid $color-paper-300;

    strong {
      font-size: $fs-xs;
      color: $color-ink-800;
    }
    em {
      font-size: 11px;
      font-style: normal;
      color: $color-ink-400;
    }
  }
}
</style>
