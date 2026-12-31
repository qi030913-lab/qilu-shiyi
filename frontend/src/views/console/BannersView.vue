<script setup lang="ts">
// 站点运营·Banner：首页主视觉运营位行表，图片复用 /media/uploads 上传后挂 imageId，排序决定前台轮播顺序
import { computed, onMounted, reactive, ref } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import {
  createConsoleBanner,
  deleteConsoleBanner,
  getConsoleBanners,
  updateConsoleBanner,
} from '@/api/console'
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, uploadImage } from '@/api/media'
import type { ConsoleBanner } from '@/types'

const loading = ref(false)
const rows = ref<ConsoleBanner[]>([])

async function load() {
  loading.value = true
  try {
    rows.value = await getConsoleBanners()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? 'Banner 列表加载失败')
  } finally {
    loading.value = false
  }
}

// ---------- 新建 / 编辑 ----------
const dialogVisible = ref(false)
const saving = ref(false)
const uploading = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  title: '',
  imageId: null as number | null,
  imageUrl: null as string | null,
  linkUrl: '',
  position: 'home_hero' as const,
  sortOrder: 0,
  isActive: true,
})

function resetForm() {
  Object.assign(form, {
    title: '',
    imageId: null,
    imageUrl: null,
    linkUrl: '',
    position: 'home_hero',
    sortOrder: 0,
    isActive: true,
  })
}

function openCreate() {
  editingId.value = null
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: ConsoleBanner) {
  editingId.value = row.id
  Object.assign(form, {
    title: row.title,
    imageId: row.imageId,
    imageUrl: row.imageUrl,
    linkUrl: row.linkUrl,
    position: 'home_hero',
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
    form.imageId = media.id
    form.imageUrl = media.url
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '图片上传失败')
  } finally {
    uploading.value = false
  }
}

function clearImage() {
  form.imageId = null
  form.imageUrl = null
}

// 模板内对 reactive 成员的真值/空值收窄统一走 computed：直接 v-if="form.imageUrl" 或
// form.imageUrl ?? '' 会触发 Volar dotValue 机制，把 reactive 对象误当 ref 生成 form.value
// 访问导致类型红灯（全仓约定不内联收窄 reactive 成员，参见其他 console 视图）
const imagePreview = computed(() => form.imageUrl ?? '')

async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('Banner 标题不能为空')
    return
  }
  saving.value = true
  const payload = {
    title: form.title.trim(),
    imageId: form.imageId,
    linkUrl: form.linkUrl.trim(),
    position: form.position,
    sortOrder: form.sortOrder,
    isActive: form.isActive,
  }
  try {
    if (editingId.value === null) {
      await createConsoleBanner(payload)
      ElMessage.success('Banner 已创建')
    } else {
      await updateConsoleBanner(editingId.value, payload)
      ElMessage.success('Banner 已更新')
    }
    dialogVisible.value = false
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? 'Banner 保存失败')
  } finally {
    saving.value = false
  }
}

// 行内启停：停用即刻从公开集与前台轮播剔除
async function toggleActive(row: ConsoleBanner, active: boolean) {
  try {
    await updateConsoleBanner(row.id, { isActive: active })
    ElMessage.success(active ? 'Banner 已启用' : 'Banner 已停用')
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '状态切换失败')
    load()
  }
}

async function remove(row: ConsoleBanner) {
  try {
    await ElMessageBox.confirm(`确认删除 Banner「${row.title}」？`, '删除 Banner', { type: 'warning' })
    await deleteConsoleBanner(row.id)
    ElMessage.success('Banner 已删除')
    load()
  } catch (err) {
    if (err === 'cancel' || (err as { action?: string })?.action === 'cancel') return
    ElMessage.error((err as { message?: string })?.message ?? 'Banner 删除失败')
  }
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">Banner 运营位</h2>
        <p class="cs-page-head__desc">
          一期仅开放首页主视觉位；启用的 Banner 按排序值升序进入前台轮播，停用或清空后前台轮播整块不渲染，不影响原有 Hero。
        </p>
      </div>
      <el-button type="primary" @click="openCreate">新建 Banner</el-button>
    </header>

    <el-card shadow="never">
      <el-table v-ink-loading="loading" :data="rows" row-key="id">
        <el-table-column label="图片" width="130">
          <template #default="{ row }">
            <el-image
              v-if="row.imageUrl"
              :src="row.imageUrl"
              :alt="row.title"
              fit="cover"
              class="banner-thumb"
            />
            <span v-else class="muted">无图片</span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="180" />
        <el-table-column label="运营位" width="130">
          <template #default>
            <el-tag size="small">首页主视觉</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="跳转链接" min-width="180">
          <template #default="{ row }">
            <span v-if="row.linkUrl" class="link-text">{{ row.linkUrl }}</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" label="排序" width="80" align="center" />
        <el-table-column label="启用" width="90" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.isActive"
              @change="(val) => toggleActive(row as ConsoleBanner, val as boolean)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as ConsoleBanner)">编辑</el-button>
            <el-button link type="danger" size="small" @click="remove(row as ConsoleBanner)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无 Banner，零行状态下前台轮播不渲染</template>
      </el-table>
    </el-card>

    <!-- 新建 / 编辑 Banner -->
    <el-dialog v-model="dialogVisible" :title="editingId === null ? '新建 Banner' : '编辑 Banner'" width="600px">
      <el-form label-position="top">
        <el-form-item label="Banner 标题" required>
          <el-input v-model="form.title" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="配图（建议宽幅比例，复用媒体上传通道）">
          <div class="uploader">
            <el-image v-if="imagePreview" :src="imagePreview" fit="cover" class="uploader__preview" />
            <div v-else class="uploader__placeholder">未配图</div>
            <div class="uploader__actions">
              <el-upload
                :show-file-list="false"
                :http-request="handleUpload"
                accept="image/jpeg,image/png,image/webp,image/gif"
              >
                <el-button :loading="uploading">{{ imagePreview ? '重新上传' : '上传图片' }}</el-button>
              </el-upload>
              <el-button v-if="imagePreview" link type="danger" @click="clearImage">移除图片</el-button>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="跳转链接（站内路径如 /entries，外链以 http(s) 协议开头；留空则不可点击）">
          <el-input v-model="form.linkUrl" placeholder="/entries" />
        </el-form-item>
        <el-form-item label="运营位">
          <el-select :model-value="form.position" disabled style="width: 220px">
            <el-option label="首页主视觉 home_hero" value="home_hero" />
          </el-select>
        </el-form-item>
        <el-form-item label="排序值（升序，越小越靠前）">
          <el-input-number v-model="form.sortOrder" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.isActive" active-text="停用后立即从公开集与前台轮播剔除" />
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
@use '@/styles/mixins' as *;
@use './console-shared' as *;

.muted {
  color: $color-ink-400;
  font-size: $fs-sm;
}

.link-text {
  font-size: $fs-sm;
  color: $color-primary-600;
  word-break: break-all;
}

.banner-thumb {
  width: 96px;
  height: 54px;
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;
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
  }

  &__placeholder {
    width: 192px;
    height: 108px;
    border-radius: $radius-base;
    border: 1px dashed $color-paper-300;
    @include flex-center;
    color: $color-ink-400;
    font-size: $fs-sm;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: $sp-2;
  }
}
</style>
