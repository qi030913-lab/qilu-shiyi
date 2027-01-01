<script setup lang="ts">
// 首页背景运营：内置水墨长卷一键切换，或上传自定义底图；PATCH 保存即前台生效并落审计。
// 背景仅作用于首页（App.vue 按路由注入 CSS 变量），其余页面保持默认长卷。
import { computed, onMounted, ref } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import {
  getConsoleHomeBackground,
  updateConsoleHomeBackground,
} from '@/api/console'
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadImage } from '@/api/media'
import { formatDateTime } from '@/utils/format'
import { HOME_BG_PRESETS } from '@/constants/homeBackground'
import { useHomeBackgroundStore } from '@/stores/homeBackground'
import type { ConsoleHomeBackground, HomeBackgroundPreset } from '@/types'

const homeBgStore = useHomeBackgroundStore()
const loading = ref(false)
const saving = ref(false)
const uploading = ref(false)
const saved = ref<ConsoleHomeBackground | null>(null)
const presetKey = ref<HomeBackgroundPreset>('blue_sea')
const imageId = ref<number | null>(null)
const imageUrl = ref<string | null>(null)

const dirty = computed(() => {
  if (!saved.value) return false
  return saved.value.presetKey !== presetKey.value || saved.value.imageId !== imageId.value
})

const selectedPreset = computed(() => HOME_BG_PRESETS.find((p) => p.key === presetKey.value))
const previewImage = computed(() =>
  presetKey.value === 'custom' ? imageUrl.value : selectedPreset.value?.imageUrl ?? null,
)

async function load() {
  loading.value = true
  try {
    const row = await getConsoleHomeBackground()
    applyRow(row)
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '首页背景配置加载失败')
  } finally {
    loading.value = false
  }
}

function applyRow(row: ConsoleHomeBackground) {
  saved.value = row
  presetKey.value = row.presetKey
  imageId.value = row.imageId
  imageUrl.value = row.imageUrl
}

function pickPreset(key: HomeBackgroundPreset) {
  presetKey.value = key
  if (key !== 'custom') {
    imageId.value = null
    imageUrl.value = null
  }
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
    imageId.value = media.id
    imageUrl.value = media.url
    presetKey.value = 'custom'
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '背景图上传失败')
  } finally {
    uploading.value = false
  }
}

function clearCustom() {
  imageId.value = null
  imageUrl.value = null
  presetKey.value = 'blue_sea'
}

async function save() {
  if (presetKey.value === 'custom' && !imageId.value) {
    ElMessage.warning('请先上传自定义背景图')
    return
  }
  saving.value = true
  try {
    const payload =
      presetKey.value === 'custom'
        ? { imageId: imageId.value }
        : { presetKey: presetKey.value }
    const row = await updateConsoleHomeBackground(payload)
    applyRow(row)
    // 同步前台 store，管理员切回首页时立即看到新背景
    homeBgStore.apply({ presetKey: row.presetKey, imageUrl: row.imageUrl })
    ElMessage.success('首页背景已更新并应用')
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">首页背景运营</h2>
        <p class="cs-page-head__desc">
          切换首页全屏水墨长卷，或上传自定义底图；仅作用于首页，保存即生效并写入审计日志。
          建议使用宽幅横图（16:9 及以上），系统自动居中铺满视口并叠加轻薄纸罩保证文字可读。
        </p>
      </div>
      <div class="hb-actions">
        <el-button :disabled="!dirty || saving" @click="load">撤销</el-button>
        <el-button type="primary" :loading="saving" :disabled="!dirty" @click="save">
          保存并应用
        </el-button>
      </div>
    </header>

    <section class="hb-preview-card">
      <div class="hb-preview" :class="{ 'hb-preview--paper': !previewImage }">
        <img v-if="previewImage" :src="previewImage" alt="首页背景预览" />
        <div class="hb-preview__veil" />
        <div class="hb-preview__title">齐鲁拾遗</div>
        <p class="hb-preview__sub">让民间的声音，被看见 · 让齐鲁的故事，被续写</p>
      </div>
      <div class="hb-preview-info">
        <p class="hb-preview-info__label">当前选择</p>
        <h3 class="hb-preview-info__name">
          {{ presetKey === 'custom' ? '自定义上传' : selectedPreset?.label }}
        </h3>
        <p class="hb-preview-info__desc">
          {{ presetKey === 'custom' ? '使用管理员上传的底图铺满首页' : selectedPreset?.desc }}
        </p>
        <p v-if="saved?.updatedByName" class="hb-preview-info__meta">
          最近由 {{ saved.updatedByName }} 更新 · {{ formatDateTime(saved.updatedAt) }}
        </p>
      </div>
    </section>

    <h3 class="cs-section-title">内置背景预设</h3>
    <section v-ink-loading="loading" class="hb-preset-grid">
      <button
        v-for="p in HOME_BG_PRESETS"
        :key="p.key"
        type="button"
        class="hb-preset-card"
        :class="{ 'is-selected': presetKey === p.key }"
        @click="pickPreset(p.key)"
      >
        <div class="hb-preset-card__thumb" :class="{ 'hb-preset-card__thumb--paper': !p.thumb }">
          <img v-if="p.thumb" :src="p.thumb" :alt="p.label" />
          <span v-else class="hb-preset-card__paper">素宣</span>
          <span v-if="presetKey === p.key" class="hb-preset-card__check">✓</span>
        </div>
        <div class="hb-preset-card__body">
          <strong>{{ p.label }}</strong>
          <p>{{ p.desc }}</p>
        </div>
      </button>
    </section>

    <h3 class="cs-section-title">自定义底图</h3>
    <el-card shadow="never" class="hb-custom-card">
      <div class="hb-custom">
        <div class="hb-custom__preview" :class="{ 'hb-custom__preview--empty': !imageUrl }">
          <img v-if="imageUrl" :src="imageUrl" alt="自定义背景" />
          <span v-else>尚未上传自定义底图</span>
        </div>
        <div class="hb-custom__body">
          <p class="hb-custom__hint">
            上传后自动切换为「自定义上传」并优先于内置预设；JPG / PNG / WebP / GIF，不超过 10MB。
          </p>
          <div class="hb-custom__actions">
            <el-upload :show-file-list="false" :http-request="handleUpload" accept="image/jpeg,image/png,image/webp,image/gif">
              <el-button type="primary" plain :loading="uploading">
                {{ imageUrl ? '重新上传底图' : '上传自定义底图' }}
              </el-button>
            </el-upload>
            <el-button
              v-if="imageUrl"
              text
              type="danger"
              @click="clearCustom"
            >
              移除并恢复默认
            </el-button>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use './console-shared' as *;

.hb-actions {
  display: flex;
  gap: $sp-2;
  flex-shrink: 0;
}

.hb-preview-card {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(220px, 0.7fr);
  gap: $sp-5;
  align-items: stretch;
  margin-bottom: $sp-6;
}

.hb-preview {
  position: relative;
  min-height: 220px;
  border-radius: $radius-lg;
  overflow: hidden;
  border: $border-warm;
  background: $color-primary-50;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: $sp-5;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__veil {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(244, 248, 251, 0.14), rgba(238, 244, 248, 0.36));
  }

  &__title,
  &__sub {
    position: relative;
    z-index: 1;
    text-align: center;
    color: $color-ink-900;
  }

  &__title {
    font-family: $font-brush;
    font-size: $fs-3xl;
    letter-spacing: 0.08em;
  }

  &__sub {
    margin-top: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
  }

  &--paper {
    background:
      radial-gradient(1200px 480px at 85% -8%, rgba(125, 170, 200, 0.18), transparent 60%),
      radial-gradient(900px 420px at -10% 30%, rgba(74, 166, 148, 0.1), transparent 55%),
      $color-primary-50;
  }
}

.hb-preview-info {
  background: $color-card;
  border: $border-warm;
  border-radius: $radius-lg;
  padding: $sp-5;
  display: flex;
  flex-direction: column;
  justify-content: center;

  &__label {
    font-size: $fs-xs;
    color: $color-ink-500;
    letter-spacing: 0.08em;
  }

  &__name {
    font-family: $font-song;
    font-size: $fs-xl;
    color: $color-ink-900;
    margin: $sp-1 0 $sp-2;
  }

  &__desc {
    font-size: $fs-sm;
    color: $color-ink-600;
  }

  &__meta {
    margin-top: $sp-4;
    font-size: $fs-xs;
    color: $color-ink-500;
  }
}

.hb-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: $sp-4;
  margin-bottom: $sp-6;
}

.hb-preset-card {
  text-align: left;
  background: $color-card;
  border: 1px solid $border-warm;
  border-radius: $radius-lg;
  overflow: hidden;
  padding: 0;
  cursor: pointer;
  box-shadow: $shadow-xs;
  transition: border-color $transition-base, box-shadow $transition-base, transform $transition-base;

  &:hover {
    transform: translateY(-2px);
    box-shadow: $shadow-sm;
  }

  &.is-selected {
    border-color: $color-primary-500;
    box-shadow: 0 0 0 2px rgba($color-primary-500, 0.16);
  }

  &__thumb {
    position: relative;
    height: 112px;
    background: $color-primary-50;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &--paper {
      display: flex;
      align-items: center;
      justify-content: center;
      background:
        radial-gradient(1200px 480px at 85% -8%, rgba(125, 170, 200, 0.18), transparent 60%),
        $color-paper-100;
    }
  }

  &__paper {
    font-family: $font-song;
    font-size: $fs-lg;
    color: $color-ink-500;
    letter-spacing: 0.2em;
  }

  &__check {
    position: absolute;
    top: $sp-2;
    right: $sp-2;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: $color-primary-500;
    color: #fff;
    font-size: $fs-xs;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  &__body {
    padding: $sp-3 $sp-4;

    strong {
      display: block;
      font-size: $fs-base;
      color: $color-ink-900;
      margin-bottom: 4px;
    }

    p {
      font-size: $fs-xs;
      color: $color-ink-500;
      line-height: $lh-base;
    }
  }
}

.hb-custom {
  display: flex;
  gap: $sp-5;
  align-items: center;

  &__preview {
    width: 240px;
    height: 120px;
    flex-shrink: 0;
    border-radius: $radius-base;
    border: 1px dashed $color-primary-300;
    background: $color-primary-50;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    color: $color-ink-500;
    font-size: $fs-xs;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &__hint {
    font-size: $fs-sm;
    color: $color-ink-600;
    margin-bottom: $sp-3;
  }

  &__actions {
    display: flex;
    gap: $sp-2;
    flex-wrap: wrap;
  }
}

@include respond-to(tablet) {
  .hb-preview-card {
    grid-template-columns: 1fr;
  }

  .hb-custom {
    flex-direction: column;
    align-items: flex-start;

    &__preview {
      width: 100%;
    }
  }

  .cs-page-head {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
