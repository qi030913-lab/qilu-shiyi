<script setup lang="ts">
import { ref } from 'vue'
import { chartSeries, colors, inkMapPalette } from '@/styles/tokens'
import InkButton from '@/components/ink/InkButton.vue'
import InkCard from '@/components/ink/InkCard.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import InkTag from '@/components/ink/InkTag.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import SectionTitle from '@/components/ink/SectionTitle.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkModal from '@/components/ink/InkModal.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkLoadMore from '@/components/ink/InkLoadMore.vue'
import InkPagination from '@/components/ink/InkPagination.vue'
import FilterDrawer from '@/components/layout/FilterDrawer.vue'
import { useCommonStore } from '@/stores/common'
import { getHealth, getVersion } from '@/api/common'
import { listEntries } from '@/api/entry'

const common = useCommonStore()
const modalOpen = ref(false)
const drawerOpen = ref(false)
const activeTab = ref('festival')
const inputValue = ref('')
const channelResult = ref('尚未检测')

// 统一分页条演示：点击按钮模拟加载一轮后到底
const demoLoadDone = ref(false)
const demoLoadLoading = ref(false)
function demoLoadMore() {
  demoLoadLoading.value = true
  window.setTimeout(() => {
    demoLoadLoading.value = false
    demoLoadDone.value = true
  }, 900)
}

// 数字分页条演示：48 条 / 每页 6 条 = 8 页（含省略号形态）
const demoPage = ref(2)

// 与七大文化分类口径保持一致（后端 taxonomy 种子同口径），避免演示失效的旧分类键
const demoTabs: TabItem[] = [
  { key: 'festival', label: '岁时礼俗', badge: 4 },
  { key: 'food', label: '老家味道' },
  { key: 'street', label: '街头巷尾', badge: 2 },
  { key: 'legend', label: '信仰传说' },
]

async function testChannel(kind: 'health' | 'entries') {
  try {
    if (kind === 'health') {
      const [health, version] = await Promise.all([getHealth(), getVersion()])
      channelResult.value = `${health.service} / ${version.version} · ${health.time.slice(0, 19)}`
    } else {
      const page = await listEntries({ page: 1, pageSize: 3 })
      channelResult.value = `条目接口：共 ${page.total} 条，本页 ${page.items.length} 条 → ${page.items.map((i) => i.title).join('、')}`
    }
    common.showToast('数据通道正常', 'success')
  } catch (err) {
    channelResult.value = `请求失败：${(err as Error).message}`
    common.showToast('数据通道异常', 'error')
  }
}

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

    <!-- 表单输入 -->
    <section class="block">
      <h2 class="section-title">输入框 InkInput</h2>
      <div class="form-demo">
        <InkInput v-model="inputValue" placeholder="默认输入框，回车触发" style="max-width: 320px" @enter="common.showToast(`回车提交：${inputValue || '空'}`, 'info')" />
        <InkInput type="search" placeholder="搜索样式" style="max-width: 320px" />
        <InkInput placeholder="错误态" error="该名称已被占用" style="max-width: 320px" />
        <InkInput type="textarea" placeholder="多行文本：写下你的田野调查笔记…" />
      </div>
    </section>

    <!-- 标签页 / 弹层 / 抽屉 -->
    <section class="block">
      <h2 class="section-title">标签页 · 弹层 · 抽屉 · 加载态</h2>
      <InkTabs v-model="activeTab" :tabs="demoTabs" style="margin-bottom: 16px" />
      <div class="component-row">
        <InkButton @click="modalOpen = true">打开水墨弹层</InkButton>
        <InkButton variant="jade" @click="drawerOpen = true">打开筛选抽屉</InkButton>
        <InkButton variant="cinnabar" @click="common.showToast('朱砂提示示例', 'error')">错误 Toast</InkButton>
        <InkButton variant="outline" @click="common.showToast('普通提示示例', 'info')">普通 Toast</InkButton>
      </div>
      <div class="component-row">
        <LoadingBlock text="区域加载中…" />
      </div>
    </section>

    <!-- 分页组件 -->
    <section class="block">
      <h2 class="section-title">统一分页条 InkPagination · 加载更多 InkLoadMore</h2>
      <p class="text-muted" style="margin-bottom: 4px">整页替换型列表用 InkPagination；增量加载型列表用 InkLoadMore。</p>
      <InkPagination :page="demoPage" :total="48" :page-size="6" @change="demoPage = $event" />
      <InkLoadMore
        :has-more="!demoLoadDone"
        :loading="demoLoadLoading"
        :total="demoLoadDone ? 48 : undefined"
        @more="demoLoadMore"
      />
    </section>

    <!-- 数据通道验收 -->
    <section class="block">
      <h2 class="section-title">数据通道（VITE_USE_MOCK 开关）</h2>
      <InkCard>
        <p class="text-muted" style="margin-bottom: 12px">
          当前模式：<strong>{{ channelResult }}</strong>
        </p>
        <div class="component-row">
          <InkButton variant="jade" @click="testChannel('health')">检测 /health</InkButton>
          <InkButton @click="testChannel('entries')">检测 /entries 分页</InkButton>
        </div>
      </InkCard>
    </section>

    <InkModal v-model="modalOpen" title="水墨弹层示例" width="480px">
      <p class="song-text" style="line-height: 2">
        弹层采用 Teleport 挂载与宣纸底色，配合墨色柔影。此处可承载条目引用、投稿确认等交互。
      </p>
      <template #footer>
        <InkButton variant="ghost" @click="modalOpen = false">取消</InkButton>
        <InkButton @click="modalOpen = false; common.showToast('已确认', 'success')">确认</InkButton>
      </template>
    </InkModal>

    <FilterDrawer v-model="drawerOpen" title="筛选条目" @reset="common.showToast('筛选已重置', 'info')" @apply="common.showToast('筛选已应用', 'success')">
      <h4 class="drawer-group">文化分类</h4>
      <div class="drawer-tags">
        <InkTag v-for="t in demoTabs" :key="t.key" :type="activeTab === t.key ? 'primary' : 'neutral'">{{ t.label }}</InkTag>
      </div>
      <h4 class="drawer-group">所在地区</h4>
      <div class="drawer-tags">
        <InkTag type="neutral">济南市</InkTag>
        <InkTag type="neutral">青岛市</InkTag>
        <InkTag type="neutral">潍坊市</InkTag>
        <InkTag type="neutral">济宁市</InkTag>
      </div>
    </FilterDrawer>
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

.form-demo {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
  margin-top: $sp-4;
}

.drawer-group {
  font-size: $fs-md;
  color: $color-ink-800;
  margin-bottom: $sp-3;
  &:not(:first-child) {
    margin-top: $sp-6;
  }
}

.drawer-tags {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-2;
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
