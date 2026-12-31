<script setup lang="ts">
// 水墨地图容器：六层视觉（CSS 纹理/地形贴图+泡沫+厚度/区域填充/墨晕边界/标记气泡/SVG 装饰）+ 三级下钻
import { computed, useId, watch } from 'vue'
import { VChart } from '../echarts'
import { useMapStore, type MapMode } from '@/stores/map'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkMapDecor from './InkMapDecor.vue'
import { useInkMap, type InkMapEmit } from './useInkMap'
import terrainTexture from '@/assets/images/map/terrain-texture.jpg'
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
const uid = useId()
const { chartRef, loading, currentGeo, option, terrainOutline, handleClick, resize, getInstance, refreshTerrainThrottled } = useInkMap(
  props,
  emit as InkMapEmit,
)

// 地形贴图层仅首页省域档（landmarks）启用；下钻后回到常规水墨档
const terrainOn = computed(() => props.landmarks && mapStore.level === 'province' && !!terrainOutline.value)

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
    </div>

    <div class="ink-map__stage">
      <!-- 第①层：CSS 宣纸纹理 + 水墨晕染底 -->
      <div class="ink-map__texture" />
      <!-- 第②④层：SVG 地形贴图 + 近岸泡沫 + 图块厚度（像素路径来自 ECharts 投影，仅首页省域档） -->
      <svg v-if="terrainOn" class="ink-map__terrain" aria-hidden="true">
        <defs>
          <clipPath :id="`${uid}-clip`"><path :d="terrainOutline" /></clipPath>
          <filter :id="`${uid}-soft`" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          <filter :id="`${uid}-foam-lg`" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          <filter :id="`${uid}-foam-md`" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter :id="`${uid}-foam-sm`" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
          <radialGradient :id="`${uid}-edge`" cx="48%" cy="45%" r="62%">
            <stop offset="0%" stop-color="#1d4f47" stop-opacity="0" />
            <stop offset="72%" stop-color="#1d4f47" stop-opacity="0" />
            <stop offset="100%" stop-color="#173a35" stop-opacity="0.26" />
          </radialGradient>
        </defs>
        <!-- 图块厚度：深色底垫向下偏移，陆地浮出海面 -->
        <g :filter="`url(#${uid}-soft)`" transform="translate(0 9)" opacity="0.5">
          <path :d="terrainOutline" fill="#1d4f5e" />
        </g>
        <g transform="translate(0 4)" opacity="0.35">
          <path :d="terrainOutline" fill="#173e4c" />
        </g>
        <!-- 近岸泡沫：三层白晕，内部边界随后被贴图盖住，只露海岸 -->
        <path :d="terrainOutline" fill="none" stroke="#ffffff" stroke-width="20" opacity="0.16" :filter="`url(#${uid}-foam-lg)`" stroke-linejoin="round" />
        <path :d="terrainOutline" fill="none" stroke="#ffffff" stroke-width="11" opacity="0.3" :filter="`url(#${uid}-foam-md)`" stroke-linejoin="round" />
        <path :d="terrainOutline" fill="none" stroke="#ffffff" stroke-width="5" opacity="0.55" :filter="`url(#${uid}-foam-sm)`" stroke-linejoin="round" />
        <!-- 地形贴图：clipPath 裁成省域形状 -->
        <image
          :href="terrainTexture"
          x="0"
          y="0"
          width="100%"
          height="100%"
          preserveAspectRatio="xMidYMid slice"
          :clip-path="`url(#${uid}-clip)`"
        />
        <!-- 边缘压暗：增强浮起立体感 -->
        <rect x="0" y="0" width="100%" height="100%" :fill="`url(#${uid}-edge)`" :clip-path="`url(#${uid}-clip)`" />
      </svg>
      <VChart
        v-if="currentGeo"
        :key="mapStore.currentAdcode"
        ref="chartRef"
        class="ink-map__chart"
        :option="option"
        autoresize
        @click="handleClick"
        @georoam="refreshTerrainThrottled"
        @resize="refreshTerrainThrottled"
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

  // 第②④层：地形贴图 / 泡沫 / 厚度，垫在 ECharts 画布之下
  &__terrain {
    position: absolute;
    inset: 0;
    z-index: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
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
    // 双层投影：大范围深影负责"悬空"，小范围浅影收紧底部
    .ink-map__stage {
      filter: drop-shadow(0 22px 32px rgba(23, 62, 92, 0.34))
        drop-shadow(0 4px 10px rgba(23, 62, 92, 0.16));
    }
  }

  @include respond-to(sm) {
    &__toolbar {
      padding: $sp-2 $sp-3;
    }
  }
}
</style>
