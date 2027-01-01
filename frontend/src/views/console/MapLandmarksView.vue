<script setup lang="ts">
// 地图组件运营：城市代表图标（地图点景插画）后台配置，覆盖全部 16 地市。
// 图标可选内置图库（presetKey）或上传自定义图（imageId）；每个城市同一端（桌面/移动）启用态仅允许一个图标。
// 写操作由后端落审计；保存后失效前台地标缓存，返回前台即见新配置。
import { computed, onMounted, reactive, ref } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import {
  createConsoleMapLandmark,
  deleteConsoleMapLandmark,
  getConsoleMapLandmarks,
  updateConsoleMapLandmark,
} from '@/api/console'
import { getRegions } from '@/api/region'
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadImage } from '@/api/media'
import InkIcon from '@/components/common/InkIcon.vue'
import { LANDMARK_PRESET_IMAGES, LANDMARK_PRESETS } from '@/components/maps/InkMap/layers/landmarks'
import { useLandmarkStore } from '@/stores/landmark'
import type { ConsoleMapLandmark, MapLandmarkUpdate, Region } from '@/types'

const landmarkStore = useLandmarkStore()

const loading = ref(false)
const cities = ref<Region[]>([])
const rows = ref<ConsoleMapLandmark[]>([])

// 0 = 全部城市；非 0 = 只看该城市（点击覆盖概览 chip 切换）
const filterAdcode = ref(0)

const filteredRows = computed(() =>
  filterAdcode.value ? rows.value.filter((r) => r.adcode === filterAdcode.value) : rows.value,
)

const filterCityName = computed(
  () => cities.value.find((c) => c.adcode === filterAdcode.value)?.name ?? '',
)

const cityCoverage = computed(() =>
  cities.value.map((city) => {
    const list = rows.value.filter((r) => r.adcode === city.adcode)
    return {
      adcode: city.adcode,
      name: city.name,
      total: list.length,
      active: list.filter((r) => r.isActive).length,
    }
  }),
)

const coveredCount = computed(() => cityCoverage.value.filter((c) => c.active > 0).length)

function shortCity(name: string): string {
  return name.replace(/市$/, '')
}

function errMsg(err: unknown, fallback: string): string {
  return (err as { message?: string })?.message || fallback
}

function iconUrlOf(row: { imageUrl?: string | null; presetKey?: string }): string {
  return row.imageUrl || LANDMARK_PRESET_IMAGES[row.presetKey ?? ''] || ''
}

async function load() {
  loading.value = true
  try {
    const [cityList, list] = await Promise.all([getRegions(370000), getConsoleMapLandmarks()])
    cities.value = cityList.filter((r) => r.level === 'city')
    rows.value = list
  } catch (err) {
    ElMessage.error(errMsg(err, '地标配置加载失败'))
  } finally {
    loading.value = false
  }
}

function toggleFilter(adcode: number) {
  filterAdcode.value = filterAdcode.value === adcode ? 0 : adcode
}

// ---------- 新增 / 编辑 ----------
const dialogVisible = ref(false)
const saving = ref(false)
const uploading = ref(false)
const editingId = ref<number | null>(null)

const form = reactive({
  adcode: null as number | null,
  name: '',
  presetKey: '',
  imageId: null as number | null,
  imageUrl: null as string | null,
  showOnDesktop: true,
  showOnMobile: true,
  labelPosDesk: '',
  labelPosMobile: '',
  sortOrder: 0,
  isActive: true,
})

const labelPosOptions = [
  { value: '', label: '默认（下方）' },
  { value: 'top', label: '上方' },
  { value: 'bottom', label: '下方' },
  { value: 'left', label: '左侧' },
  { value: 'right', label: '右侧' },
]

// 当前选中图标预览：自定义上传优先，其次内置图库
const previewIcon = computed(() => form.imageUrl || LANDMARK_PRESET_IMAGES[form.presetKey] || '')
const previewLabel = computed(() => {
  if (form.imageUrl) return '自定义上传图标'
  const hit = LANDMARK_PRESETS.find((p) => p.key === form.presetKey)
  return hit ? `内置图库 · ${hit.label}` : '尚未选择图标'
})
const isEditing = computed(() => editingId.value !== null)

function openCreate(adcode: number | null = null) {
  editingId.value = null
  Object.assign(form, {
    adcode,
    name: '',
    presetKey: '',
    imageId: null,
    imageUrl: null,
    showOnDesktop: true,
    showOnMobile: true,
    labelPosDesk: '',
    labelPosMobile: '',
    sortOrder: 0,
    isActive: true,
  })
  dialogVisible.value = true
}

function openEdit(row: ConsoleMapLandmark) {
  editingId.value = row.id
  Object.assign(form, {
    adcode: row.adcode,
    name: row.name,
    presetKey: row.presetKey,
    imageId: row.imageId,
    imageUrl: row.imageUrl,
    showOnDesktop: row.showOnDesktop,
    showOnMobile: row.showOnMobile,
    labelPosDesk: row.labelPosDesk,
    labelPosMobile: row.labelPosMobile,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  })
  dialogVisible.value = true
}

function pickPreset(key: string) {
  form.presetKey = key
  form.imageId = null
  form.imageUrl = null
}

async function handleUpload(options: UploadRequestOptions) {
  const file = options.file
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    ElMessage.warning('仅支持 JPG / PNG / WebP / GIF 图片')
    return
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    ElMessage.warning('图片不能超过 10MB')
    return
  }
  uploading.value = true
  try {
    const media = await uploadImage(file)
    form.imageId = media.id
    form.imageUrl = media.url
    form.presetKey = ''
  } catch (err) {
    ElMessage.error(errMsg(err, '图标上传失败'))
  } finally {
    uploading.value = false
  }
}

function clearCustomIcon() {
  form.imageId = null
  form.imageUrl = null
}

async function submit() {
  const adcode = form.adcode
  if (!adcode) {
    ElMessage.warning('请选择城市')
    return
  }
  if (!form.name.trim()) {
    ElMessage.warning('地标名称不能为空')
    return
  }
  if (!form.imageUrl && !form.presetKey) {
    ElMessage.warning('请选择内置图标或上传自定义图标')
    return
  }
  if (!form.showOnDesktop && !form.showOnMobile) {
    ElMessage.warning('桌面端与移动端至少保留一端显示')
    return
  }
  saving.value = true
  try {
    if (editingId.value === null) {
      await createConsoleMapLandmark({
        adcode,
        name: form.name.trim(),
        presetKey: form.presetKey,
        imageId: form.imageId,
        showOnDesktop: form.showOnDesktop,
        showOnMobile: form.showOnMobile,
        labelPosDesk: form.labelPosDesk,
        labelPosMobile: form.labelPosMobile,
        sortOrder: form.sortOrder,
        isActive: form.isActive,
      })
      const cityName = cities.value.find((c) => c.adcode === adcode)?.name ?? '所选城市'
      ElMessage.success(`已为「${cityName}」新增地标图标`)
    } else {
      const payload: MapLandmarkUpdate = {
        name: form.name.trim(),
        presetKey: form.presetKey,
        imageId: form.imageId,
        showOnDesktop: form.showOnDesktop,
        showOnMobile: form.showOnMobile,
        labelPosDesk: form.labelPosDesk,
        labelPosMobile: form.labelPosMobile,
        sortOrder: form.sortOrder,
        isActive: form.isActive,
      }
      await updateConsoleMapLandmark(editingId.value, payload)
      ElMessage.success('地标图标已更新')
    }
    dialogVisible.value = false
    landmarkStore.invalidate()
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err, '地标图标保存失败'))
  } finally {
    saving.value = false
  }
}

// 行内启停：乐观更新 + 失败回滚（启用态受同端占用约束，失败时展示后端提示）
async function toggleActive(row: ConsoleMapLandmark, active: boolean) {
  const previous = row.isActive
  row.isActive = active
  try {
    await updateConsoleMapLandmark(row.id, { isActive: active })
    ElMessage.success(active ? `「${row.name}」已启用` : `「${row.name}」已停用`)
    landmarkStore.invalidate()
  } catch (err) {
    row.isActive = previous
    ElMessage.error(errMsg(err, '操作失败，已恢复原状态'))
  }
}

async function removeRow(row: ConsoleMapLandmark) {
  try {
    await ElMessageBox.confirm(
      `确认删除「${row.cityName} · ${row.name}」的地标图标？删除后前台地图立即不再显示该图标，且不可恢复。`,
      '删除地标图标',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  try {
    await deleteConsoleMapLandmark(row.id)
    ElMessage.success('地标图标已删除')
    landmarkStore.invalidate()
    await load()
  } catch (err) {
    ElMessage.error(errMsg(err, '删除失败'))
  }
}

onMounted(load)
</script>

<template>
  <div class="map-landmarks-page">
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">地图组件运营</h2>
        <p class="cs-page-head__desc">
          首页、文化地图、学生作品与条目详情地图上的城市代表图标（点景插画）：覆盖全部 16 地市，
          可为每个城市选用内置图库或上传自定义图标，并设置桌面端 / 移动端显示、市名标签位置、排序与启用状态。
        </p>
      </div>
      <el-button type="primary" @click="openCreate(filterAdcode || null)">新增地标图标</el-button>
    </header>

    <!-- 16 地市覆盖概览：点击城市筛选下方列表 -->
    <el-card shadow="never" class="coverage-card">
      <div class="coverage-head">
        <span class="coverage-head__title">城市覆盖</span>
        <span class="coverage-head__count">已配置 {{ coveredCount }} / {{ cities.length }} 个城市</span>
        <el-button v-if="filterAdcode" link type="primary" size="small" @click="filterAdcode = 0">
          查看全部
        </el-button>
      </div>
      <div class="coverage-grid">
        <button
          v-for="c in cityCoverage"
          :key="c.adcode"
          type="button"
          class="coverage-chip"
          :class="{
            'is-active': filterAdcode === c.adcode,
            'is-covered': c.active > 0,
            'is-empty': c.active === 0,
          }"
          :title="c.active > 0 ? `${c.name}：已启用 ${c.active} 个地标图标` : `${c.name}：尚未配置代表图标`"
          @click="toggleFilter(c.adcode)"
        >
          <span class="coverage-chip__dot" />
          <span class="coverage-chip__name">{{ shortCity(c.name) }}</span>
          <span class="coverage-chip__num">{{ c.active || '—' }}</span>
        </button>
      </div>
      <p class="coverage-foot">
        点击城市可筛选下方列表；未配置的城市点击「新增地标图标」即可补充代表图标（支持内置图库与自定义上传）。
      </p>
    </el-card>

    <el-card shadow="never">
      <div class="lm-table-head">
        <h3 class="lm-table-head__title">
          {{ filterAdcode ? `${filterCityName} · 地标图标` : '全部城市地标图标' }}
        </h3>
        <span class="lm-table-head__hint">共 {{ filteredRows.length }} 条</span>
      </div>
      <el-table v-ink-loading="loading" :data="filteredRows" row-key="id">
        <el-table-column label="城市" width="110">
          <template #default="{ row }">
            <div class="city-cell">
              <p class="city-cell__name">{{ row.cityName }}</p>
              <span class="city-cell__code">{{ row.adcode }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="图标" width="92" align="center">
          <template #default="{ row }">
            <div class="lm-thumb">
              <img v-if="iconUrlOf(row)" :src="iconUrlOf(row)" :alt="row.name" />
              <span v-else class="muted">无图</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="地标名称" min-width="140">
          <template #default="{ row }">
            <p class="lm-name">{{ row.name }}</p>
            <span class="lm-source">{{ row.imageUrl ? '自定义图标' : `内置图库 · ${row.presetKey}` }}</span>
          </template>
        </el-table-column>
        <el-table-column label="显示端" width="150">
          <template #default="{ row }">
            <div class="side-tags">
              <el-tag v-if="row.showOnDesktop" size="small" type="success">桌面端</el-tag>
              <el-tag v-else size="small" type="info">桌面端隐藏</el-tag>
              <el-tag v-if="row.showOnMobile" size="small" type="success">移动端</el-tag>
              <el-tag v-else size="small" type="info">移动端隐藏</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" label="排序" width="72" align="center" />
        <el-table-column label="启用" width="84" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.isActive"
              @change="(val) => toggleActive(row as ConsoleMapLandmark, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as ConsoleMapLandmark)">
              编辑
            </el-button>
            <el-button link type="danger" size="small" @click="removeRow(row as ConsoleMapLandmark)">
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <div class="lm-empty">
            <p>{{ filterAdcode ? `${filterCityName}尚未配置地标图标` : '暂无地标图标配置' }}</p>
            <el-button type="primary" plain size="small" @click="openCreate(filterAdcode || null)">
              {{ filterAdcode ? `为${shortCity(filterCityName)}新增地标图标` : '新增地标图标' }}
            </el-button>
          </div>
        </template>
      </el-table>
    </el-card>

    <!-- 新增 / 编辑地标图标 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEditing ? '编辑地标图标' : '新增地标图标'"
      width="min(680px, 94vw)"
      class="lm-dialog"
    >
      <el-form label-position="top">
        <div class="lm-form-row">
          <el-form-item label="城市" required class="lm-form-row__city">
            <el-select
              v-model.number="form.adcode"
              :disabled="isEditing"
              filterable
              placeholder="选择城市"
              class="lm-city-select"
            >
              <el-option
                v-for="c in cities"
                :key="c.adcode"
                :value="c.adcode"
                :label="c.name"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="地标名称（显示在图标下方/旁侧的市名取自城市，此处为图标意象名）" required>
            <el-input v-model="form.name" maxlength="32" show-word-limit placeholder="如：泉城大殿" />
          </el-form-item>
        </div>

        <el-form-item label="地标图标（点击内置图库选择，或上传透明底 PNG 自定义；自定义图标优先）">
          <div class="icon-picker">
            <div class="icon-preview">
              <img v-if="previewIcon" :src="previewIcon" alt="" />
              <InkIcon v-else name="image" :size="22" />
              <span class="icon-preview__label">{{ previewLabel }}</span>
            </div>
            <div class="icon-picker__body">
              <div class="preset-grid">
                <button
                  v-for="p in LANDMARK_PRESETS"
                  :key="p.key"
                  type="button"
                  class="preset-item"
                  :class="{ 'is-selected': !form.imageUrl && form.presetKey === p.key }"
                  :title="`${p.label}（${p.key}）`"
                  @click="pickPreset(p.key)"
                >
                  <img :src="p.img" :alt="p.label" />
                  <span>{{ p.label }}</span>
                </button>
              </div>
              <div class="icon-picker__actions">
                <el-upload
                  :show-file-list="false"
                  :http-request="handleUpload"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                >
                  <el-button :loading="uploading" size="small">
                    {{ form.imageUrl ? '重新上传自定义图标' : '上传自定义图标' }}
                  </el-button>
                </el-upload>
                <el-button v-if="form.imageUrl" link type="danger" size="small" @click="clearCustomIcon">
                  移除自定义图标
                </el-button>
                <span class="muted">建议透明底 PNG，图形居中，约 240×240</span>
              </div>
            </div>
          </div>
        </el-form-item>

        <div class="lm-form-row">
          <el-form-item label="显示端（同一城市同一端仅允许一个启用中的图标）">
            <div class="side-checks">
              <el-checkbox v-model="form.showOnDesktop">桌面端显示</el-checkbox>
              <el-checkbox v-model="form.showOnMobile">移动端显示</el-checkbox>
            </div>
          </el-form-item>
          <el-form-item label="市名标签位置">
            <div class="label-pos-row">
              <label class="label-pos">
                <span>桌面</span>
                <el-select v-model="form.labelPosDesk" size="small">
                  <el-option v-for="opt in labelPosOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                </el-select>
              </label>
              <label class="label-pos">
                <span>移动</span>
                <el-select v-model="form.labelPosMobile" size="small">
                  <el-option v-for="opt in labelPosOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
                </el-select>
              </label>
            </div>
          </el-form-item>
        </div>

        <div class="lm-form-row lm-form-row--tail">
          <el-form-item label="排序（同一城市多条时升序）">
            <el-input-number v-model="form.sortOrder" :min="0" controls-position="right" />
          </el-form-item>
          <el-form-item label="启用">
            <el-switch v-model="form.isActive" active-text="停用后前台地图不显示该图标" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.muted {
  color: $color-ink-400;
  font-size: $fs-xs;
}

.coverage-card {
  margin-bottom: $sp-4;
}

.coverage-head {
  display: flex;
  align-items: center;
  gap: $sp-3;
  margin-bottom: $sp-3;

  &__title {
    font-size: $fs-sm;
    font-weight: 700;
    color: $color-ink-800;
  }

  &__count {
    font-size: $fs-xs;
    color: $color-ink-500;
  }
}

.coverage-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: $sp-2;
}

.coverage-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  background: #fff;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
  font-size: $fs-xs;
  color: $color-ink-800;

  &__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: $color-ink-400;
    flex-shrink: 0;
  }

  &__name {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__num {
    font-variant-numeric: tabular-nums;
    color: $color-ink-400;
  }

  &.is-covered .coverage-chip__dot {
    background: $color-jade-600;
  }

  &.is-covered .coverage-chip__num {
    color: $color-jade-600;
    font-weight: 600;
  }

  &.is-active {
    border-color: $color-primary-600;
    background: $color-primary-50;
  }

  &:hover {
    border-color: $color-primary-400;
  }
}

.coverage-foot {
  margin-top: $sp-3;
  font-size: $fs-xs;
  color: $color-ink-400;
}

.lm-table-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: $sp-3;

  &__title {
    font-size: $fs-sm;
    font-weight: 700;
    color: $color-ink-800;
  }

  &__hint {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.city-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;

  &__name {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;
  }

  &__code {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.lm-thumb {
  width: 56px;
  height: 56px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  background: #f7f4ec;
  overflow: hidden;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
}

.lm-name {
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-ink-800;
}

.lm-source {
  font-size: $fs-xs;
  color: $color-ink-400;
}

.side-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.lm-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $sp-2;
  padding: $sp-2 0;
  font-size: $fs-sm;
  color: $color-ink-500;
}

.lm-form-row {
  display: flex;
  gap: $sp-4;

  &__city {
    flex: 0 0 190px;
  }

  &--tail {
    align-items: flex-end;
  }
}

.lm-city-select {
  width: 100%;
}

.icon-picker {
  display: flex;
  gap: $sp-4;
  width: 100%;
  align-items: flex-start;
}

.icon-preview {
  flex: 0 0 112px;
  height: 112px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px dashed $color-paper-300;
  border-radius: $radius-base;
  background: #f7f4ec;
  color: $color-ink-400;

  img {
    max-width: 72px;
    max-height: 72px;
    object-fit: contain;
  }

  &__label {
    font-size: $fs-xs;
    color: $color-ink-500;
    text-align: center;
    line-height: 1.3;
    padding: 0 6px;
  }
}

.icon-picker__body {
  flex: 1;
  min-width: 0;
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
  gap: 6px;
  max-height: 196px;
  overflow-y: auto;
  padding-right: 2px;
}

.preset-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px 2px;
  border: 1px solid transparent;
  border-radius: $radius-base;
  background: transparent;
  cursor: pointer;
  font-size: 11px;
  color: $color-ink-500;
  transition: border-color 0.15s, background-color 0.15s;

  img {
    width: 40px;
    height: 40px;
    object-fit: contain;
  }

  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 64px;
  }

  &:hover {
    background: $color-primary-50;
  }

  &.is-selected {
    border-color: $color-primary-600;
    background: $color-primary-50;
    color: $color-primary-700;
  }
}

.icon-picker__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: $sp-2;
  margin-top: $sp-2;
}

.side-checks {
  display: flex;
  gap: $sp-3;
  flex-wrap: wrap;
}

.label-pos-row {
  display: flex;
  gap: $sp-3;
}

.label-pos {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: $fs-xs;
  color: $color-ink-500;
}

@media (max-width: 640px) {
  .lm-form-row {
    flex-direction: column;
    gap: 0;

    &__city {
      flex: none;
    }
  }

  .icon-picker {
    flex-direction: column;
  }

  .icon-preview {
    flex: none;
    width: 100%;
  }
}
</style>
