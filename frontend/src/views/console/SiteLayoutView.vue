<script setup lang="ts">
// C5 站点装修：SiteLayout 单例双 JSON 树的控制台编辑器。
// 本地只改 draft 副本，保存草稿不影响前台；发布走 expectedVersion 乐观锁，冲突 409 提示重载。
// 所有 key/path 为后端白名单硬契约，编辑器只读展示；可改的只有 label/visible/sort 与白名单叶子值。
import { computed, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import SortableList from '@/components/console/SortableList.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import {
  getConsoleLayout,
  publishLayout,
  resetLayoutDraft,
  saveLayoutDraft,
} from '@/api/site'
import {
  BOARD_BLOCK_LABELS,
  CATS_GRID_BREAKPOINTS,
  GRID_COL_MAX,
  GRID_COL_MIN,
  PAGE_SIZE_MAX,
  PAGE_SIZE_MIN,
  SECTION_KEY_LABELS,
  STRIP_GRID_BREAKPOINTS,
  cloneDefaultLayout,
} from '@/constants/siteLayout'
import { formatDateTime } from '@/utils/format'
import type {
  ApiError,
  LayoutSectionItem,
  LayoutTabItem,
  SiteLayoutConsole,
  SiteLayoutTree,
} from '@/types'

interface ReorderPayload {
  oldIndex: number
  newIndex: number
}

const loading = ref(false)
const saving = ref(false)
const publishing = ref(false)
const resetting = ref(false)

const draft = ref<SiteLayoutTree>(cloneDefaultLayout())
const version = ref(0)
const draftUpdatedAt = ref<string | null>(null)
const draftUpdatedByName = ref<string | null>(null)
const publishedAt = ref<string | null>(null)
const publishedByName = ref<string | null>(null)
// 已落库快照的 JSON 串：脏状态唯一判据，避免深比较
let snapshot = ''

const isDirty = computed(() => JSON.stringify(draft.value) !== snapshot)

// chips 三组同构（key 只读、label 可改），合并成描述列表驱动同一套卡片
const chipGroups = computed(() => [
  {
    title: '状态 chips',
    hint: '条目条带筛选面板第一行，key 对齐条目状态机',
    items: draft.value.home.filterPanel.statusChips,
  },
  {
    title: '专题 chips',
    hint: 'key 对齐 taxonomy.Topic 表，前台按 topicKey 过滤条目',
    items: draft.value.home.filterPanel.topicChips,
  },
  {
    title: '来源 chips',
    hint: '一期为展示型配置，后端暂不接收 source 过滤',
    items: draft.value.home.filterPanel.sourceChips,
  },
])

const blockDescriptors = computed(() =>
  (['filter', 'map', 'rail'] as const).map((key) => ({
    key,
    label: BOARD_BLOCK_LABELS[key],
  })),
)

function applyConsole(data: SiteLayoutConsole) {
  draft.value = structuredClone(data.draft)
  version.value = data.version
  draftUpdatedAt.value = data.draftUpdatedAt
  draftUpdatedByName.value = data.draftUpdatedByName
  publishedAt.value = data.publishedAt
  publishedByName.value = data.publishedByName
  snapshot = JSON.stringify(draft.value)
}

async function load() {
  loading.value = true
  try {
    applyConsole(await getConsoleLayout())
  } catch (err) {
    ElMessage.error((err as ApiError)?.message ?? '装修树加载失败，已展示代码默认树')
  } finally {
    loading.value = false
  }
}

function errorMessage(err: unknown, fallback: string): string {
  return (err as ApiError)?.message ?? fallback
}

// ---------- 拖拽：只 splice 数组并把 sort 重排为下标，DOM 由 Vue 回收 ----------
function moveItem<T>(list: T[], oldIndex: number, newIndex: number): void {
  const [moved] = list.splice(oldIndex, 1)
  list.splice(newIndex, 0, moved)
}

function reindexSort(items: Array<{ sort: number }>): void {
  items.forEach((item, index) => {
    item.sort = index
  })
}

function moveNav(group: 'main' | 'mobile', payload: ReorderPayload) {
  const list = draft.value.nav[group]
  moveItem(list, payload.oldIndex, payload.newIndex)
  reindexSort(list)
}

function moveSections(payload: ReorderPayload) {
  const list = draft.value.home.sections
  moveItem<LayoutSectionItem>(list, payload.oldIndex, payload.newIndex)
  reindexSort(list)
}

function moveStripTabs(payload: ReorderPayload) {
  const list = draft.value.home.strip.tabs
  moveItem<LayoutTabItem>(list, payload.oldIndex, payload.newIndex)
  reindexSort(list)
}

// Hero 配图保持 null 语义：空串归一化为 null，前台据此回退打包内置背景
function setHeroImage(value: string) {
  draft.value.branding.hero.imageUrl = value.trim() ? value : null
}

// ---------- 底部固定条四个动作 ----------
async function saveDraft() {
  saving.value = true
  try {
    applyConsole(await saveLayoutDraft(draft.value))
    ElMessage.success('草稿已保存；前台仍读已发布树，可预览确认后再发布')
  } catch (err) {
    ElMessage.error(errorMessage(err, '草稿保存失败，请检查各卡片必填项'))
  } finally {
    saving.value = false
  }
}

async function discard() {
  if (!isDirty.value) {
    ElMessage.info('当前没有未保存的改动')
    return
  }
  try {
    await ElMessageBox.confirm(
      '弃稿会用已发布树回灌当前草稿，未保存的本地改动将丢失。确认弃稿？',
      '弃稿复位',
      { type: 'warning', confirmButtonText: '弃稿并复位', cancelButtonText: '继续编辑' },
    )
  } catch {
    return
  }
  resetting.value = true
  try {
    applyConsole(await resetLayoutDraft())
    ElMessage.success('草稿已复位为当前已发布版本')
  } catch (err) {
    ElMessage.error(errorMessage(err, '复位失败'))
  } finally {
    resetting.value = false
  }
}

function openPreview() {
  // 预览端点直读服务端 draft，本地未保存的改动不会出现——按钮旁有固定提示
  window.open('/?preview=1', '_blank')
}

async function publish() {
  try {
    await ElMessageBox.confirm(
      `发布后前台匿名访问将读到新树（多进程缓存最长 60 秒滞后）。当前版本 v${version.value}，确认发布？`,
      '确认发布装修树',
      { type: 'warning', confirmButtonText: '确认发布', cancelButtonText: '再看看' },
    )
  } catch {
    return
  }
  publishing.value = true
  try {
    const data = await publishLayout(version.value)
    applyConsole(data)
    ElMessage.success(`已发布 v${data.version}，缓存失效后前台全量生效`)
  } catch (err) {
    const apiErr = err as ApiError
    if (apiErr?.code === 'layout_version_conflict') {
      try {
        await ElMessageBox.confirm(
          '装修树已被其他人修改并发布（版本冲突）。重载会放弃你当前未保存的改动，是否拉取最新草稿？',
          '版本冲突',
          { type: 'error', confirmButtonText: '重载最新', cancelButtonText: '取消' },
        )
        await load()
      } catch {
        // 用户选择保留本地草稿，停留当前页
      }
    } else {
      ElMessage.error(errorMessage(err, '发布失败'))
    }
  } finally {
    publishing.value = false
  }
}

// 脏状态离开守卫：只拦站内路由，硬跳转由浏览器默认行为承接
onBeforeRouteLeave(async () => {
  if (!isDirty.value) return true
  try {
    await ElMessageBox.confirm(
      '装修页还有未保存的草稿改动，离开页面将丢失这些改动。确认离开？',
      '未保存的改动',
      { type: 'warning', confirmButtonText: '离开', cancelButtonText: '继续编辑' },
    )
    return true
  } catch {
    return false
  }
})

onMounted(load)
</script>

<template>
  <div v-ink-loading="loading" class="sl-page">
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">站点装修</h2>
        <p class="cs-page-head__desc">
          拖拽编排导航、首页分区与条带 Tab，调整文案、卡片数量与网格列数；草稿预览确认后再发布，前台零停机切换。
        </p>
      </div>
      <div class="sl-head__meta">
        <span class="meta-line">
          草稿：{{ draftUpdatedByName || '迁移播种（无修改人）' }}
          <template v-if="draftUpdatedAt"> · {{ formatDateTime(draftUpdatedAt) }}</template>
        </span>
        <span class="meta-line">
          已发布 v{{ version }}：{{ publishedByName || '迁移播种（无修改人）' }}
          <template v-if="publishedAt"> · {{ formatDateTime(publishedAt) }}</template>
        </span>
        <el-button size="small" :loading="loading" @click="load">重载</el-button>
      </div>
    </header>

    <!-- 1. 品牌与 Hero -->
    <el-card shadow="never" class="sl-card">
      <template #header>品牌与 Hero 主视觉</template>
      <div class="sl-form-grid">
        <label class="sl-field">
          <span class="sl-field__label">站点名称</span>
          <el-input v-model="draft.branding.siteName" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">品牌副标</span>
          <el-input v-model="draft.branding.brandSub" size="small" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">全局公告（空串表示不渲染公告条）</span>
          <el-input v-model="draft.branding.globalAnnouncement" size="small" maxlength="120" show-word-limit />
        </label>
      </div>

      <div class="sl-subtitle">Hero 文案</div>
      <div class="sl-form-grid">
        <label v-for="(_line, index) in draft.branding.hero.poem" :key="index" class="sl-field">
          <span class="sl-field__label">诗句 {{ index + 1 }}</span>
          <el-input v-model="draft.branding.hero.poem[index]" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">主标题</span>
          <el-input v-model="draft.branding.hero.title" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">印章字</span>
          <el-input v-model="draft.branding.hero.sealText" size="small" maxlength="4" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">主标语</span>
          <el-input v-model="draft.branding.hero.slogan" size="small" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">副标说明</span>
          <el-input v-model="draft.branding.hero.sub" size="small" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">Hero 配图 URL（留空回退打包内置水墨背景）</span>
          <el-input
            :model-value="draft.branding.hero.imageUrl ?? ''"
            size="small"
            placeholder="https 图片地址；清空即恢复内置背景"
            @update:model-value="setHeroImage"
          />
        </label>
      </div>
    </el-card>

    <!-- 2. 顶部导航（PC） -->
    <el-card shadow="never" class="sl-card">
      <template #header>顶部导航（PC 7 项，拖拽排序 + 显隐；path 为固定路由契约）</template>
      <SortableList handle=".sl-drag-handle" @reorder="(payload) => moveNav('main', payload)">
        <div v-for="item in draft.nav.main" :key="item.key" class="sl-drag-row">
          <span class="sl-drag-handle"><InkIcon name="menu" :size="15" /></span>
          <span class="sl-key">{{ item.key }}</span>
          <el-input v-model="item.label" size="small" class="sl-drag-row__label" />
          <span class="sl-path">{{ item.path }}</span>
          <el-switch v-model="item.visible" />
        </div>
      </SortableList>
    </el-card>

    <!-- 3. 移动端底部 Tab -->
    <el-card shadow="never" class="sl-card">
      <template #header>移动端底部 Tab（5 项，图标按键映射，拖拽只改顺序）</template>
      <SortableList handle=".sl-drag-handle" @reorder="(payload) => moveNav('mobile', payload)">
        <div v-for="item in draft.nav.mobile" :key="item.key" class="sl-drag-row">
          <span class="sl-drag-handle"><InkIcon name="menu" :size="15" /></span>
          <span class="sl-key">{{ item.key }}</span>
          <el-input v-model="item.label" size="small" class="sl-drag-row__label" />
          <span class="sl-path">{{ item.path }}</span>
          <el-switch v-model="item.visible" />
        </div>
      </SortableList>
    </el-card>

    <!-- 4. 首页分区 -->
    <el-card shadow="never" class="sl-card">
      <template #header>首页分区（5 个，拖拽改顺序、开关控显隐；分区键为前端分支契约）</template>
      <SortableList handle=".sl-drag-handle" @reorder="moveSections">
        <div v-for="section in draft.home.sections" :key="section.key" class="sl-drag-row">
          <span class="sl-drag-handle"><InkIcon name="menu" :size="15" /></span>
          <span class="sl-key">{{ section.key }}</span>
          <span class="sl-drag-row__name">{{ SECTION_KEY_LABELS[section.key] ?? section.key }}</span>
          <el-switch v-model="section.visible" />
        </div>
      </SortableList>
    </el-card>

    <!-- 5. 分类导览网格 -->
    <el-card shadow="never" class="sl-card">
      <template #header>分类导览网格列数（1-12 整数）</template>
      <div class="sl-inline-numbers">
        <label v-for="bp in CATS_GRID_BREAKPOINTS" :key="bp.key" class="sl-field sl-field--num">
          <span class="sl-field__label">{{ bp.label }}</span>
          <el-input-number
            v-model="draft.home.cats.grid[bp.key]"
            :min="GRID_COL_MIN"
            :max="GRID_COL_MAX"
            size="small"
            controls-position="right"
          />
        </label>
      </div>
    </el-card>

    <!-- 6. 数据看板区块 -->
    <el-card shadow="never" class="sl-card">
      <template #header>数据看板区块开关</template>
      <div class="sl-switch-row">
        <label v-for="block in blockDescriptors" :key="block.key" class="sl-switch-item">
          <el-switch v-model="draft.home.board.blocks[block.key]" />
          <span>{{ block.label }}</span>
        </label>
      </div>
    </el-card>

    <!-- 7. 条目条带 -->
    <el-card shadow="never" class="sl-card">
      <template #header>条目条带（卡片数量、Tab 编排、响应式列数）</template>
      <label class="sl-field sl-field--num sl-pagesize">
        <span class="sl-field__label">每屏卡片数 pageSize（{{ PAGE_SIZE_MIN }}-{{ PAGE_SIZE_MAX }}）</span>
        <el-input-number
          v-model="draft.home.strip.pageSize"
          :min="PAGE_SIZE_MIN"
          :max="PAGE_SIZE_MAX"
          size="small"
          controls-position="right"
        />
      </label>

      <div class="sl-subtitle">条带 Tab（拖拽排序 + 显隐 + 改名）</div>
      <SortableList handle=".sl-drag-handle" @reorder="moveStripTabs">
        <div v-for="tab in draft.home.strip.tabs" :key="tab.key" class="sl-drag-row">
          <span class="sl-drag-handle"><InkIcon name="menu" :size="15" /></span>
          <span class="sl-key">{{ tab.key }}</span>
          <el-input v-model="tab.label" size="small" class="sl-drag-row__label" />
          <el-switch v-model="tab.visible" />
        </div>
      </SortableList>

      <div class="sl-subtitle">响应式网格列数（1-12 整数；sm/md 以下前台仍走横滑模式）</div>
      <div class="sl-inline-numbers">
        <label v-for="bp in STRIP_GRID_BREAKPOINTS" :key="bp.key" class="sl-field sl-field--num">
          <span class="sl-field__label">{{ bp.label }}</span>
          <el-input-number
            v-model="draft.home.strip.grid[bp.key]"
            :min="GRID_COL_MIN"
            :max="GRID_COL_MAX"
            size="small"
            controls-position="right"
          />
        </label>
      </div>
    </el-card>

    <!-- 8. 筛选 chips -->
    <el-card v-for="group in chipGroups" :key="group.title" shadow="never" class="sl-card">
      <template #header>
        {{ group.title }}
        <span class="sl-card__hint">{{ group.hint }}</span>
      </template>
      <div class="sl-chip-list">
        <label v-for="chip in group.items" :key="chip.key" class="sl-chip-edit">
          <span class="sl-key">{{ chip.key }}</span>
          <el-input v-model="chip.label" size="small" />
        </label>
      </div>
    </el-card>

    <!-- 9. 侧栏标题 -->
    <el-card shadow="never" class="sl-card">
      <template #header>看板侧栏文案</template>
      <div class="sl-form-grid">
        <label class="sl-field">
          <span class="sl-field__label">数据区标题</span>
          <el-input v-model="draft.home.rail.statsTitle" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">数据区副标</span>
          <el-input v-model="draft.home.rail.statsSub" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">动态区标题</span>
          <el-input v-model="draft.home.rail.newsTitle" size="small" />
        </label>
      </div>
    </el-card>

    <!-- 10. AI 横幅 -->
    <el-card shadow="never" class="sl-card">
      <template #header>AI 横幅</template>
      <div class="sl-form-grid">
        <label class="sl-field sl-field--switch">
          <span class="sl-field__label">显示横幅</span>
          <el-switch v-model="draft.home.aiBanner.visible" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">标题</span>
          <el-input v-model="draft.home.aiBanner.title" size="small" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">描述</span>
          <el-input v-model="draft.home.aiBanner.desc" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">按钮文案</span>
          <el-input v-model="draft.home.aiBanner.buttonText" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">跳转路径（固定契约）</span>
          <el-input v-model="draft.home.aiBanner.link" size="small" disabled />
        </label>
      </div>
    </el-card>

    <!-- 11. 页脚 -->
    <el-card shadow="never" class="sl-card">
      <template #header>页脚文案与快捷入口</template>
      <div class="sl-form-grid">
        <label class="sl-field">
          <span class="sl-field__label">页脚名称</span>
          <el-input v-model="draft.branding.footer.name" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">页脚标语</span>
          <el-input v-model="draft.branding.footer.slogan" size="small" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">简介</span>
          <el-input v-model="draft.branding.footer.desc" size="small" type="textarea" :autosize="{ minRows: 2 }" />
        </label>
        <label class="sl-field sl-field--wide">
          <span class="sl-field__label">版权行</span>
          <el-input v-model="draft.branding.footer.copyright" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">备案说明</span>
          <el-input v-model="draft.branding.footer.icpText" size="small" />
        </label>
        <label class="sl-field">
          <span class="sl-field__label">备案号</span>
          <el-input v-model="draft.branding.footer.icpNumber" size="small" />
        </label>
      </div>

      <div class="sl-subtitle">快捷入口切片（取自顶部导航可见序列，0 ≤ 起点 &lt; 终点 ≤ 7）</div>
      <div class="sl-inline-numbers">
        <label class="sl-field sl-field--num">
          <span class="sl-field__label">sliceStart</span>
          <el-input-number
            v-model="draft.nav.footerQuick.sliceStart"
            :min="0"
            :max="draft.nav.footerQuick.sliceEnd - 1"
            size="small"
            controls-position="right"
          />
        </label>
        <label class="sl-field sl-field--num">
          <span class="sl-field__label">sliceEnd</span>
          <el-input-number
            v-model="draft.nav.footerQuick.sliceEnd"
            :min="draft.nav.footerQuick.sliceStart + 1"
            :max="draft.nav.main.length"
            size="small"
            controls-position="right"
          />
        </label>
      </div>

      <div class="sl-subtitle">页脚分组链接</div>
      <div v-for="(group, gi) in draft.nav.footerGroups" :key="gi" class="sl-footer-group">
        <el-input v-model="group.title" size="small" class="sl-footer-group__title" />
        <div v-for="(link, li) in group.links" :key="li" class="sl-footer-link">
          <el-input v-model="link.label" size="small" placeholder="链接文案" />
          <el-input v-model="link.path" size="small" placeholder="站内路径" />
        </div>
      </div>
    </el-card>

    <!-- 底部固定操作条 -->
    <div class="sl-action-bar">
      <span class="sl-action-bar__state" :class="{ 'is-dirty': isDirty }">
        {{ isDirty ? '● 有未保存的草稿改动' : '○ 所有改动均已落库' }}
      </span>
      <span class="sl-action-bar__hint">预览读取服务端已保存草稿，发布前请先保存</span>
      <div class="sl-action-bar__buttons">
        <el-button :loading="resetting" :disabled="!isDirty" @click="discard">弃稿复位</el-button>
        <el-button :loading="saving" :disabled="!isDirty" type="primary" @click="saveDraft">保存草稿</el-button>
        <el-button @click="openPreview">新窗口预览</el-button>
        <el-button :loading="publishing" type="success" @click="publish">发布 v{{ version }}</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use './console-shared' as *;

.sl-page {
  padding-bottom: $sp-10;
}

.sl-card {
  margin-bottom: $sp-4;

  :deep(.el-card__header) {
    font-weight: 600;
    color: $color-ink-800;
    background: $color-paper-50;
  }
}

.sl-card__hint {
  margin-left: $sp-2;
  font-size: $fs-xs;
  font-weight: 400;
  color: $color-ink-400;
}

.sl-head__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.meta-line {
  font-size: $fs-sm;
  color: $color-ink-500;
}

.sl-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: $sp-3 $sp-4;
}

.sl-field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &--wide {
    grid-column: 1 / -1;
  }

  &--num {
    max-width: 200px;
  }

  &--switch {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.sl-field__label {
  font-size: $fs-sm;
  color: $color-ink-500;
}

.sl-subtitle {
  margin: $sp-4 $sp-2;
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-ink-700;

  &:first-child {
    margin-top: 0;
  }
}

.sl-inline-numbers {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-4;
}

.sl-pagesize {
  margin-bottom: $sp-4;
}

// 拖拽行
.sl-drag-row {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-2 $sp-3;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  background: $color-card;

  &__label {
    max-width: 220px;
  }

  &__name {
    flex: 1;
    font-size: $fs-sm;
    color: $color-ink-700;
  }
}

.sl-drag-handle {
  display: inline-flex;
  color: $color-ink-400;
  cursor: grab;

  &:active {
    cursor: grabbing;
  }
}

.sl-key {
  flex-shrink: 0;
  min-width: 88px;
  padding: 2px 8px;
  border-radius: $radius-sm;
  background: $color-primary-50;
  color: $color-primary-700;
  font-size: $fs-xs;
  text-align: center;
}

.sl-path {
  flex: 1;
  font-size: $fs-sm;
  color: $color-ink-400;
  font-family: monospace;
}

.sl-switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-6;
}

.sl-switch-item {
  display: inline-flex;
  align-items: center;
  gap: $sp-2;
  font-size: $fs-sm;
  color: $color-ink-700;
}

.sl-chip-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: $sp-3;
}

.sl-chip-edit {
  display: flex;
  align-items: center;
  gap: $sp-3;
}

.sl-footer-group {
  padding: $sp-3;
  border: 1px dashed $color-paper-300;
  border-radius: $radius-base;
  margin-bottom: $sp-3;

  &__title {
    max-width: 240px;
    margin-bottom: $sp-2;
  }
}

.sl-footer-link {
  display: grid;
  grid-template-columns: minmax(120px, 200px) 1fr;
  gap: $sp-3;
  margin-bottom: $sp-2;
}

// 底部固定操作条：sticky 吸附控制台内容区底沿
.sl-action-bar {
  position: sticky;
  bottom: 0;
  z-index: $z-header;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $sp-3;
  padding: $sp-3 $sp-4;
  background: rgba(255, 254, 251, 0.96);
  border: 1px solid $color-paper-300;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;

  &__state {
    font-size: $fs-sm;
    color: $color-ink-400;

    &.is-dirty {
      color: $color-cinnabar-600;
      font-weight: 600;
    }
  }

  &__hint {
    font-size: $fs-xs;
    color: $color-ink-400;
  }

  &__buttons {
    margin-left: auto;
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
  }

  // 窄屏（390 手机视口）：固定条纵向堆叠、按钮两列等宽换行，
  // 避免四钮一行横向溢出把页面撑出横向滚动，sticky 条随之抖动导致点击落点不稳定
  @include respond-to(sm) {
    flex-direction: column;
    align-items: stretch;

    &__buttons {
      margin-left: 0;

      :deep(.el-button) {
        flex: 1 1 calc(50% - #{$sp-2});
        margin-left: 0;
      }
    }
  }
}
</style>
