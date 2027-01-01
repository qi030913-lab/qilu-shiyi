<script setup lang="ts">
// 学生作品投稿弹窗：表单 + 图片上传 + POST /works 落待审，审核通过后进入学生成果页
import { reactive, ref } from 'vue'
import InkModal from '@/components/ink/InkModal.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { createWork } from '@/api/work'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SUBMISSION_IMAGES,
  MAX_UPLOAD_BYTES,
  uploadImage,
} from '@/api/media'
import { workTypeLabels } from '@/constants/labels'
import { useCommonStore } from '@/stores/common'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
import type { UploadedMedia, Work } from '@/types'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  submitted: [id: number]
}>()

const common = useCommonStore()
const auth = useAuthStore()
const router = useRouter()

const form = reactive({
  title: '',
  workType: 'image_text' as Work['workType'],
  summary: '',
  content: '',
  sourceCourse: '',
})
const errors = reactive<Record<string, string>>({})
const submitting = ref(false)

interface PendingImage {
  localUrl: string
  name: string
  status: 'uploading' | 'done' | 'error'
  media: UploadedMedia | null
}
const images = ref<PendingImage[]>([])
const fileInput = ref<HTMLInputElement | null>(null)

const typeOptions = Object.entries(workTypeLabels) as [Work['workType'], string][]

function close() {
  emit('update:modelValue', false)
}

function validate() {
  Object.keys(errors).forEach((k) => delete errors[k])
  if (form.title.trim().length < 2) errors.title = '作品标题至少 2 个字符'
  if (form.summary.trim().length < 10) errors.summary = '作品简介至少 10 个字符'
  if (images.value.some((i) => i.status === 'uploading')) errors.images = '图片仍在上传中，请稍候'
  return Object.keys(errors).length === 0
}

async function onFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  for (const file of files) {
    if (images.value.length >= MAX_SUBMISSION_IMAGES) {
      common.showToast(`单个作品最多上传 ${MAX_SUBMISSION_IMAGES} 张图片`, 'info')
      break
    }
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      common.showToast(`「${file.name}」格式不支持，仅收 JPEG / PNG / WEBP / GIF`, 'error')
      continue
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      common.showToast(`「${file.name}」超过 10MB 上限`, 'error')
      continue
    }
    images.value.push({ localUrl: URL.createObjectURL(file), name: file.name, status: 'uploading', media: null })
    const target = images.value[images.value.length - 1]
    try {
      target.media = await uploadImage(file)
      target.status = 'done'
    } catch {
      target.status = 'error'
    }
  }
}

function removeImage(index: number) {
  const [item] = images.value.splice(index, 1)
  URL.revokeObjectURL(item.localUrl)
}

function reset() {
  form.title = ''
  form.workType = 'image_text'
  form.summary = ''
  form.content = ''
  form.sourceCourse = ''
  images.value.forEach((i) => URL.revokeObjectURL(i.localUrl))
  images.value = []
  Object.keys(errors).forEach((k) => delete errors[k])
}

async function onSubmit() {
  // 纵深防御：弹窗可能因会话在打开后失效（token 过期/被清）而处于未登录态，
  // 提交前再校验一次，未登录引导回登录页并携带回跳
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再发布作品', 'info')
    close()
    router.push({ path: '/login', query: { redirect: '/works' } })
    return
  }
  if (!validate() || submitting.value) return
  submitting.value = true
  try {
    const mediaIds = images.value.filter((i) => i.media).map((i) => i.media!.id)
    const result = await createWork({
      title: form.title.trim(),
      workType: form.workType,
      summary: form.summary.trim(),
      content: form.content.trim(),
      sourceCourse: form.sourceCourse.trim(),
      mediaIds,
    })
    common.showToast('作品已提交，等待教师审核后展示', 'success')
    reset()
    close()
    emit('submitted', result.id)
  } catch {
    // 拦截器已统一提示错误
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <InkModal :model-value="props.modelValue" title="发布学生作品" width="640px" @update:model-value="emit('update:modelValue', $event)">
    <form class="work-form" @submit.prevent="onSubmit">
      <label class="work-form__field">
        <span class="work-form__label">作品标题</span>
        <InkInput v-model="form.title" placeholder="如：我奶奶的花饽饽食谱" :error="errors.title" @update:model-value="errors.title = ''" />
      </label>

      <div class="work-form__field">
        <span class="work-form__label">作品类型</span>
        <div class="work-form__types">
          <button
            v-for="[value, label] in typeOptions"
            :key="value"
            type="button"
            class="work-form__type"
            :class="{ 'is-active': form.workType === value }"
            @click="form.workType = value"
          >
            {{ label }}
          </button>
        </div>
      </div>

      <label class="work-form__field">
        <span class="work-form__label">作品简介</span>
        <InkInput v-model="form.summary" type="textarea" :rows="2" placeholder="一句话介绍作品内容与亮点（至少 10 字）" :error="errors.summary" @update:model-value="errors.summary = ''" />
      </label>

      <label class="work-form__field">
        <span class="work-form__label">创作说明（可选）</span>
        <InkInput v-model="form.content" type="textarea" :rows="4" placeholder="创作过程、田野记录、参考资料等" />
      </label>

      <label class="work-form__field">
        <span class="work-form__label">来源课程（可选）</span>
        <InkInput v-model="form.sourceCourse" placeholder="如：六年级研学实践周" />
      </label>

      <div class="work-form__field">
        <span class="work-form__label">作品图片（最多 {{ MAX_SUBMISSION_IMAGES }} 张，首张作封面）</span>
        <div class="work-form__images">
          <div v-for="(img, i) in images" :key="img.localUrl" class="work-form__thumb" :class="`is-${img.status}`">
            <img :src="img.localUrl" :alt="img.name" />
            <button type="button" class="work-form__thumb-remove" aria-label="移除" @click="removeImage(i)">✕</button>
            <span v-if="img.status === 'uploading'" class="work-form__thumb-state">上传中</span>
            <span v-else-if="img.status === 'error'" class="work-form__thumb-state">失败</span>
          </div>
          <button
            v-if="images.length < MAX_SUBMISSION_IMAGES"
            type="button"
            class="work-form__add"
            @click="fileInput?.click()"
          >
            <InkIcon name="image" :size="20" />
            <span>上传图片</span>
          </button>
        </div>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden @change="onFileSelect" />
        <p v-if="errors.images" class="work-form__error">{{ errors.images }}</p>
      </div>
    </form>

    <template #footer>
      <InkButton variant="outline" @click="close">取消</InkButton>
      <InkButton :disabled="submitting" @click="onSubmit">
        {{ submitting ? '提交中…' : '提交审核' }}
      </InkButton>
    </template>
  </InkModal>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.work-form {
  display: flex;
  flex-direction: column;
  gap: $sp-4;

  &__field {
    display: block;
  }
  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
  }
  &__types {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
  }
  &__type {
    padding: 6px 14px;
    border-radius: $radius-base;
    border: 1px solid $color-paper-300;
    background: $color-card;
    font-size: $fs-sm;
    color: $color-ink-600;
    transition: all $transition-base;
    &.is-active {
      border-color: $color-primary-400;
      background: $color-primary-50;
      color: $color-primary-700;
    }
  }
  &__images {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-3;
  }
  &__thumb {
    position: relative;
    width: 88px;
    height: 88px;
    border-radius: $radius-base;
    overflow: hidden;
    border: 1px solid $color-paper-300;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    &.is-error {
      border-color: $color-danger;
    }
  }
  &__thumb-remove {
    position: absolute;
    top: 2px;
    right: 2px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 11px;
    line-height: 1;
  }
  &__thumb-state {
    position: absolute;
    inset: auto 0 0 0;
    padding: 2px 0;
    text-align: center;
    font-size: 11px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
  }
  &__add {
    width: 88px;
    height: 88px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-radius: $radius-base;
    border: 1px dashed $color-paper-300;
    background: $color-card;
    color: $color-ink-400;
    font-size: 12px;
    transition: all $transition-base;
    &:hover {
      border-color: $color-primary-400;
      color: $color-primary-600;
    }
  }
  &__error {
    margin-top: $sp-2;
    font-size: 12px;
    color: $color-danger;
  }
}
</style>