<script setup lang="ts">
// 水墨地图容器：五层视觉（CSS 纹理/区域填充/墨晕边界/标记气泡/SVG 装饰）+ 三级下钻
import { watch } from 'vue'
import { VChart } from '../echarts'
import { useMapStore, type MapMode } from '@/stores/map'
import { inkMapPalette } from '@/styles/tokens'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkMapDecor from './InkMapDecor.vue'
import { useInkMap, type InkMapEmit } from './useInkMap'
import type { MapMarker } from './layers/scatter'
import type { RegionStat } from '@/api/region'
import type { GeoFeatureProps } from './geoLoader'

const props = withDefaults(
  defineProps<{
    mode?: MapMode
    markers: MapMarker[]
    regionStats: RegionStat[]
    readonly?: boolean
    showDecor?: boolean
    height?: number
    // 悬浮模式：移除纸卡白底/描边/纹理，地图直接浮在外部山水背景上（首页用）
    bare?: boolean
    // 点景插画模式：省级以抠白地标替代气泡，市名挂图标下方（首页用）
    landmarks?: boolean
    // 地图页档：暗绿市名 + 白描影 + 浅苔绿区块 + 半透气泡
    pageStyle?: boolean
  }>(),
  {
    mode: 'bubble',
    readonly: false,
    showDecor: true,
    height: 560,
    bare: false,
    landmarks: false,
    pageStyle: false,
  },
)

const emit = defineEmits<{
  'region-click': [payload: { props: GeoFeatureProps; level: string }]
  'marker-click': [payload: MapMarker]
  drill: [payload: unknown]
  ready: []
}>()

const mapStore = useMapStore()
const { chartRef, loading, currentGeo, option, handleClick, resize, getInstance } = useInkMap(
  props,
  emit as InkMapEmit,
)

watch(
  () => mapStore.breadcrumb,
  (crumb) => emit('drill', crumb),
  { deep: true },
)

defineExpose({
  chartRef,
  resize,
  getInstance,
  reset: mapStore.reset,
  drillUp: mapStore.drillUp,
})
</script>

<template>
  <section class="ink-map" :class="{ 'ink-map--bare': bare }" :style="{ height: `${height}px` }">
    <!-- 工具栏：面包屑下钻 + 密度图例 -->
    <div class="ink-map__toolbar">
      <nav class="ink-map__crumb">
        <template v-for="(crumb, i) in mapStore.breadcrumb" :key="crumb.adcode">
          <button
            class="ink-map__crumb-item"
            :class="{ 'is-current': i === mapStore.breadcrumb.length - 1 }"
            :disabled="i === mapStore.breadcrumb.length - 1"
            @click="mapStore.drillUp(crumb.level)"
          >
            {{ crumb.name }}
          </button>
          <span v-if="i < mapStore.breadcrumb.length - 1" class="ink-map__crumb-sep">/</span>
        </template>
      </nav>
      <div v-if="mode === 'bubble'" class="ink-map__legend">
        <span>少</span>
        <i v-for="(c, i) in inkMapPalette.bubble" :key="i" :style="{ background: c }" />
        <span>多</span>
      </div>
    </div>

    <div class="ink-map__stage">
      <!-- 第①层：CSS 宣纸纹理 + 水墨晕染底 -->
      <div class="ink-map__texture" />
      <VChart
        v-if="currentGeo"
        :key="mapStore.currentAdcode"
        ref="chartRef"
        class="ink-map__chart"
        :option="option"
        autoresize
        @click="handleClick"
      />
      <LoadingBlock v-if="loading" text="边界加载中…" />
      <InkMapDecor v-if="showDecor" />
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.ink-map {
  display: flex;
  flex-direction: column;
  border: 1px solid $color-paper-300;
  border-radius: $radius-lg;
  overflow: hidden;
  background: $color-paper-50;
  box-shadow: $shadow-base;

  &__toolbar {
    @include flex-between;
    gap: $sp-3;
    padding: $sp-3 $sp-5;
    border-bottom: $border-light;
    background: rgba(255, 254, 251, 0.85);
    z-index: 2;
  }

  &__crumb {
    display: flex;
    align-items: center;
    gap: $sp-2;
    flex-wrap: wrap;

    &-item {
      font-size: $fs-sm;
      color: $color-primary-600;
      &.is-current {
        color: $color-ink-900;
        font-weight: 600;
        cursor: default;
      }
      &:not(:disabled):hover {
        text-decoration: underline;
      }
    }
    &-sep {
      color: $color-ink-400;
      font-size: $fs-xs;
    }
  }

  &__legend {
    display: flex;
    align-items: center;
    gap: 3px;
    font-size: $fs-xs;
    color: $color-ink-500;

    i {
      width: 14px;
      height: 10px;
      border-radius: 2px;
    }
  }

  &__stage {
    position: relative;
    flex: 1;
    min-height: 0;
  }

  // 第①层：多层径向渐变模拟宣纸水墨晕染，SVG turbulence 补纸张颗粒
  &__texture {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(420px 260px at 18% 22%, rgba(125, 170, 200, 0.16), transparent 70%),
      radial-gradient(380px 300px at 82% 78%, rgba(74, 166, 148, 0.12), transparent 70%),
      radial-gradient(300px 220px at 60% 12%, rgba(217, 177, 119, 0.1), transparent 70%),
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E"),
      linear-gradient(180deg, #fdfbf5 0%, #f6efe0 100%);
  }

  &__chart {
    position: absolute;
    inset: 0;
    z-index: 1;
  }

  // 悬浮模式（首页）：去掉全部纸卡 chrome，透明 ECharts 画布直接落在外部山水背景上
  &--bare {
    background: transparent;
    border: none;
    box-shadow: none;
    // 让地图形状的 drop-shadow 可以探出容器边缘
    overflow: visible;
    position: relative;

    .ink-map__toolbar {
      position: absolute;
      inset: 0 0 auto 0;
      z-index: 3;
      background: transparent;
      border-bottom: none;
    }

    // 不透明宣纸纹理是「纸卡感」的主来源，悬浮模式直接关闭
    .ink-map__texture {
      display: none;
    }

    // drop-shadow 跟随 canvas alpha，只给省域形状/标记投影，而非矩形框
    .ink-map__stage {
      filter: drop-shadow(0 16px 26px rgba(31, 85, 122, 0.22));
    }
  }

  @include respond-to(sm) {
    &__toolbar {
      padding: $sp-2 $sp-3;
    }
  }
}
</style>
