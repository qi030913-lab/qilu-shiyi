<script setup lang="ts">
import { chartSeries, colors, inkMapPalette } from '@/styles/tokens'
import InkButton from '@/components/ink/InkButton.vue'
import InkCard from '@/components/ink/InkCard.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import InkTag from '@/components/ink/InkTag.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import SectionTitle from '@/components/ink/SectionTitle.vue'

// 色阶分组（与 tokens.ts 同源）
const groups = [
  { name: '墨青 · 主品牌', map: colors.primary },
  { name: '青绿 · 地图生态', map: colors.jade },
  { name: '朱砂 · 印章强调', map: colors.cinnabar },
  { name: '赭石 · 暖色辅助', map: colors.ochre },
  { name: '墨色 · 文字层级', map: colors.ink },
  { name: '宣纸 · 背景层级', map: colors.paper },
] as const

const typeSamples = [
  { cls: 'brush-title', label: '毛笔标题 font-brush', text: '齐鲁拾遗 拾遗见山河' },
  { cls: 'song-text', label: '宋体长文 font-song', text: '泉涌千年，庙会人间烟火。——济南民谚' },
  { cls: '', label: '无衬线正文 font-sans', text: '一场延续数百年的泉城之约，融合信仰、商贸与民俗。' },
]
</script>

<template>
  <main class="styleguide container">
    <header class="page-head">
      <h1 class="brush-title">设计系统 StyleGuide</h1>
      <p class="text-muted">国风水墨设计 Token · 阶段 1 可视化验收（色值与 _variables.scss / tokens.ts 同源）</p>
    </header>

    <!-- 色板 -->
    <section v-for="g in groups" :key="g.name" class="block">
      <h2 class="section-title">{{ g.name }}</h2>
      <div class="swatches">
        <div v-for="(hex, scale) in g.map" :key="scale" class="swatch">
          <div class="chip" :style="{ background: hex }" />
          <span class="scale">{{ scale }}</span>
          <span class="hex">{{ hex }}</span>
        </div>
      </div>
    </section>

    <!-- 水墨地图调色板 -->
    <section class="block">
      <h2 class="section-title">水墨地图调色板 inkMapPalette</h2>
      <div class="swatches">
        <div class="swatch">
          <div class="chip" :style="{ background: inkMapPalette.regionFill }" />
          <span class="scale">区域填充</span>
        </div>
        <div class="swatch">
          <div class="chip" :style="{ background: inkMapPalette.border }" />
          <span class="scale">墨色边界</span>
        </div>
        <div class="swatch">
          <div class="chip" :style="{ background: inkMapPalette.marker }" />
          <span class="scale">标记朱砂</span>
        </div>
        <div
          v-for="(c, i) in inkMapPalette.bubble"
          :key="i"
          class="swatch"
        >
          <div class="chip" :style="{ background: c }" />
          <span class="scale">气泡 {{ i + 1 }}</span>
        </div>
      </div>
    </section>

    <!-- 图表序列色 -->
    <section class="block">
      <h2 class="section-title">图表序列色 chartSeries</h2>
      <div class="series">
        <span v-for="(c, i) in chartSeries" :key="i" class="series-chip" :style="{ background: c }">
          {{ i + 1 }}
        </span>
      </div>
    </section>

    <!-- 字体 -->
    <section class="block">
      <h2 class="section-title">字体层级</h2>
      <div class="type-list">
        <div v-for="t in typeSamples" :key="t.label" class="card type-row">
          <p :class="t.cls" class="sample">{{ t.text }}</p>
          <p class="text-muted meta">{{ t.label }}</p>
        </div>
      </div>
    </section>

    <!-- 卡片与状态 -->
    <section class="block">
      <h2 class="section-title">卡片 · 阴影 · 标签</h2>
      <div class="card-demo">
        <div class="card hover-lift demo-card">
          <h3>宣纸卡片（悬浮上浮）</h3>
          <p class="text-muted">paper-card mixin：暖白描边 + 水墨柔影</p>
        </div>
        <div class="demo-tags">
          <InkTag type="primary">岁时礼俗</InkTag>
          <InkTag type="jade">非遗传承</InkTag>
          <InkTag type="cinnabar">精选</InkTag>
          <InkTag type="ochre">老家味道</InkTag>
          <InkTag round type="neutral">街头巷尾</InkTag>
        </div>
      </div>
    </section>

    <!-- 通用组件 -->
    <section class="block">
      <SectionTitle title="通用组件 Ink 系列" more-text="查看更多" to="/styleguide" />
      <div class="component-row">
        <InkButton>主按钮</InkButton>
        <InkButton variant="jade">青绿按钮</InkButton>
        <InkButton variant="cinnabar">朱砂按钮</InkButton>
        <InkButton variant="outline">描边按钮</InkButton>
        <InkButton variant="ghost">幽灵按钮</InkButton>
        <InkButton size="sm">小按钮</InkButton>
        <InkButton disabled>禁用</InkButton>
      </div>
      <div class="component-row">
        <InkCard hover style="max-width: 240px">
          <h3>可悬浮卡片</h3>
          <p class="text-muted">鼠标移上查看上浮与水墨柔影</p>
        </InkCard>
        <InkCard style="max-width: 240px">
          <h3>静态卡片</h3>
          <div class="skeleton-list">
            <InkSkeleton height="14px" />
            <InkSkeleton height="14px" width="70%" />
            <InkSkeleton height="14px" width="40%" />
          </div>
        </InkCard>
        <InkCard style="max-width: 280px; flex: 1">
          <EmptyState text="暂无相关条目" hint="换个筛选条件试试" />
        </InkCard>
      </div>
    </section>
  </main>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.styleguide {
  padding: $sp-10 $sp-6 $sp-16;
}

.page-head {
  margin-bottom: $sp-10;
  h1 {
    font-size: $fs-4xl;
    margin-bottom: $sp-2;
  }
}

.block {
  margin-bottom: $sp-10;
}

.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-3;
  margin-top: $sp-4;
}

.swatch {
  width: 118px;
}

.chip {
  height: 64px;
  border-radius: $radius-base;
  border: $border-light;
  box-shadow: $shadow-xs;
}

.scale {
  display: block;
  margin-top: $sp-1;
  font-size: $fs-sm;
  color: $color-ink-700;
  font-weight: 600;
}

.hex {
  font-size: $fs-xs;
  color: $color-ink-500;
  font-family: monospace;
}

.series {
  display: flex;
  gap: $sp-2;
  margin-top: $sp-4;
}

.series-chip {
  @include flex-center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: #fff;
  font-weight: 600;
}

.type-list {
  display: grid;
  gap: $sp-4;
  margin-top: $sp-4;
}

.type-row {
  .sample {
    font-size: $fs-lg;
    color: $color-ink-800;
    margin-bottom: $sp-2;
  }
  .meta {
    font-size: $fs-xs;
  }
}

.card-demo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-6;
  margin-top: $sp-4;

  @include respond-to(md) {
    grid-template-columns: 1fr;
  }
}

.demo-card {
  h3 {
    margin-bottom: $sp-2;
  }
}

.demo-tags {
  @include flex-center;
  gap: $sp-3;
  flex-wrap: wrap;
}

.component-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: $sp-4;
  margin-top: $sp-5;
}

.skeleton-list {
  display: flex;
  flex-direction: column;
  gap: $sp-3;
  margin-top: $sp-2;
}

.tag {
  padding: 4px 14px;
  border-radius: $radius-pill;
  font-size: $fs-sm;

  &-primary {
    color: $color-primary-700;
    background: $color-primary-50;
  }
  &-jade {
    color: $color-jade-700;
    background: $color-jade-50;
  }
  &-cinnabar {
    color: $color-cinnabar-700;
    background: $color-cinnabar-50;
  }
  &-ochre {
    color: $color-ochre-700;
    background: $color-ochre-50;
  }
}
</style>
