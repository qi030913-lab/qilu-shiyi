<script setup lang="ts">
// 首页七大分类入口（home-cats）运营：标题/描述/自定义封面/排序/启用，复用分类词表 /console/categories 读写。
// 封面图经 /media/uploads 上传挂 coverImageId；清空封面后前台回落内置分类图；写操作由后端落审计日志。
import { computed, onMounted, reactive, ref } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import { getConsoleCategories, updateConsoleCategory } from '@/api/console'
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadImage } from '@/api/media'
import CategoryCover from '@/components/common/CategoryCover.vue'
import type { ConsoleCategory } from '@/types'

const loading = ref(false)
const rows = ref<ConsoleCategory[]>([])

async function load() {
  loading.value = true
  try {
    rows.value = await getConsoleCategories()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '分类入口加载失败')
  } finally {
    loading.value = false
  }
}

// ---------- 编辑 ----------
const dialogVisible = ref(false)
const saving = ref(false)
const uploading = ref(false)
const editingKey = ref<string | null>(null)
const form = reactive({
  label: '',
  subtitle: '',
  coverImageId: null as number | null,
  coverUrl: null as string | null,
  sortOrder: 0,
  isActive: true,
})

function openEdit(row: ConsoleCategory) {
  editingKey.value = row.key
  Object.assign(form, {
    label: row.label,
    subtitle: row.subtitle,
    coverImageId: row.coverImageId,
    coverUrl: row.coverUrl,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  })
  dialogVisible.value = true
}

// el-upload 自定义上传：走统一 uploadImage 通道（mock 模式由浏览器侧替身承接）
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
    form.coverImageId = media.id
    form.coverUrl = media.url
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '图片上传失败')
  } finally {
    uploading.value = false
  }
}

function clearCover() {
  form.coverImageId = null
  form.coverUrl = null
}

// 模板内对 reactive 成员的真值/空值收窄统一走 computed（避免 Volar dotValue 将 reactive 误当 ref）
const coverPreview = computed(() => form.coverUrl ?? '')

async function submit() {
  if (editingKey.value === null) return
  if (!form.label.trim()) {
    ElMessage.warning('分类标题不能为空')
    return
  }
  saving.value = true
  try {
    await updateConsoleCategory(editingKey.value, {
      label: form.label.trim(),
      subtitle: form.subtitle.trim(),
      coverImageId: form.coverImageId,
      sortOrder: form.sortOrder,
      isActive: form.isActive,
    })
    ElMessage.success('分类入口已更新')
    dialogVisible.value = false
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '分类入口保存失败')
  } finally {
    saving.value = false
  }
}

// 行内启停：乐观更新 + 失败回滚（停用后首页分类卡与公开分类筛选同步隐藏）
async function toggleActive(row: ConsoleCategory, active: boolean) {
  const previous = row.isActive
  row.isActive = active
  try {
    await updateConsoleCategory(row.key, { isActive: active })
    ElMessage.success(active ? `「${row.label}」已启用` : `「${row.label}」已停用`)
  } catch (err) {
    row.isActive = previous
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">分类入口运营</h2>
        <p class="cs-page-head__desc">
          对应首页 home-cats 七大分类入口卡片：可修改标题、描述、自定义封面、排序与启用状态；
          未上传封面时回落内置分类图，停用后该入口从首页与分类筛选中隐藏。
        </p>
      </div>
    </header>

    <el-card shadow="never">
      <el-table v-ink-loading="loading" :data="rows" row-key="key">
        <el-table-column label="封面" width="150">
          <template #default="{ row }">
            <CategoryCover
              :category-key="row.key"
              :src="row.coverUrl ?? undefined"
              :show-glyph="false"
              height="54px"
              class="cats-thumb"
            />
          </template>
        </el-table-column>
        <el-table-column label="标题" min-width="150">
          <template #default="{ row }">
            <div class="cat-cell">
              <p class="cat-cell__name">{{ row.label }}</p>
              <span class="cat-cell__key">{{ row.key }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="描述" min-width="220">
          <template #default="{ row }">
            <span v-if="row.subtitle">{{ row.subtitle }}</span>
            <span v-else class="muted">未填写（首页回落内置文案）</span>
          </template>
        </el-table-column>
        <el-table-column label="封面来源" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.coverUrl" size="small" type="warning">自定义</el-tag>
            <el-tag v-else size="small" type="info">内置</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" label="排序" width="80" align="center" />
        <el-table-column label="启用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.isActive"
              @change="(val) => toggleActive(row as ConsoleCategory, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as ConsoleCategory)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无分类数据，请先在「分类词表」中维护分类</template>
      </el-table>
    </el-card>

    <!-- 编辑分类入口 -->
    <el-dialog v-model="dialogVisible" title="编辑分类入口" width="600px">
      <el-form label-position="top">
        <el-form-item label="分类键（不可修改，条目筛选与跳转依赖）">
          <el-input :model-value="editingKey ?? ''" disabled />
        </el-form-item>
        <el-form-item label="标题" required>
          <el-input v-model="form.label" maxlength="32" show-word-limit placeholder="首页卡片标题" />
        </el-form-item>
        <el-form-item label="描述（留空时首页回落内置文案）">
          <el-input v-model="form.subtitle" maxlength="128" show-word-limit placeholder="卡片副标题 / 描述" />
        </el-form-item>
        <el-form-item label="封面图（建议宽幅 16:10；不上传则使用内置分类图）">
          <div class="uploader">
            <el-image v-if="coverPreview" :src="coverPreview" fit="cover" class="uploader__preview" />
            <CategoryCover
              v-else
              :category-key="editingKey ?? ''"
              :show-glyph="true"
              height="108px"
              class="uploader__preview"
            />
            <div class="uploader__actions">
              <el-upload
                :show-file-list="false"
                :http-request="handleUpload"
                accept="image/jpeg,image/png,image/webp,image/gif"
              >
                <el-button :loading="uploading">{{ coverPreview ? '重新上传' : '上传图片' }}</el-button>
              </el-upload>
              <el-button v-if="coverPreview" link type="danger" @click="clearCover">移除封面</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="排序（升序，越小越靠前）">
          <el-input-number v-model="form.sortOrder" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.isActive" active-text="停用后首页分类卡与公开分类筛选同步隐藏" />
        </el-form-item>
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
  font-size: $fs-sm;
}

.cats-thumb {
  width: 96px;
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;
}

.cat-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;

  &__name {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;
  }

  &__key {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.uploader {
  display: flex;
  align-items: center;
  gap: $sp-4;

  &__preview {
    width: 192px;
    height: 108px;
    border-radius: $radius-base;
    border: 1px solid $color-paper-300;
    overflow: hidden;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: $sp-2;
  }
}
</style>
