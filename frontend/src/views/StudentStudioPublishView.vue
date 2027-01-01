<script setup lang="ts">
// 学生工作台 · 发布作品页（条目投稿版）：表单与公开投稿页 /submit 同源（POST /entries → pending + 审核任务），
// 页面名称与侧栏入口保持"发布作品"不变；流程不变——学生提交 → 教师审核 → 通过后收入条目库。
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import { createEntry } from '@/api/entry'
import { getMyClasses } from '@/api/workspace'
import { getCategories } from '@/api/taxonomy'
import { getRegions } from '@/api/region'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SUBMISSION_IMAGES,
  MAX_UPLOAD_BYTES,
  uploadImage,
} from '@/api/media'
import type { Category, MyClass, Region, UploadedMedia } from '@/types'

const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const categories = ref<Category[]>([])
const cities = ref<Region[]>([])
const formLoading = ref(true)
const submitting = ref(false)
const submitted = ref(false)
const createdId = ref(0)

const form = reactive({
  title: '',
  categoryKey: '',
  adcode: 0,
  tags: '',
  summary: '',
  content: '',
  sourceDoc: '',
  agreement: false,
})
const errors = reactive<Record<string, string>>({})
const myClasses = ref<MyClass[]>([])

onMounted(async () => {
  try {
    const [cats, regions, classes] = await Promise.all([
      getCategories(),
      getRegions(370000),
      // 发布门槛前置校验：学生未入班直接给引导，避免填完表单才被后端拦截
      auth.user?.role === 'student' ? getMyClasses().catch(() => []) : Promise.resolve([]),
    ])
    categories.value = cats
    cities.value = regions.filter((r) => r.level === 'city')
    if (auth.user?.role === 'student') myClasses.value = classes
  } catch {
    // 拦截器已提示；字典加载失败时表单仍可渲染（提交时会校验拦截）
  } finally {
    formLoading.value = false
  }
})

function pickCategory(key: string) {
  form.categoryKey = key
  errors.categoryKey = ''
}

// ---------- 图片素材：选择即上传，投稿时只回传媒体 id（与 /submit 同口径） ----------
interface PendingImage {
  localUrl: string
  name: string
  status: 'uploading' | 'done' | 'error'
  media: UploadedMedia | null
}

const images = ref<PendingImage[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const anyUploading = computed(() => images.value.some((i) => i.status === 'uploading'))

async function onFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = '' // 允许再次选择同一文件
  for (const file of files) {
    if (images.value.length >= MAX_SUBMISSION_IMAGES) {
      common.showToast(`单条投稿最多上传 ${MAX_SUBMISSION_IMAGES} 张图片`, 'info')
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
    // 必须经数组取出的响应式代理回写：裸 item 的变更不触发视图更新
    const target = images.value[images.value.length - 1]
    try {
      target.media = await uploadImage(file)
      target.status = 'done'
    } catch {
      target.status = 'error'
      common.showToast(`「${file.name}」上传失败，请移除后重试`, 'error')
    }
  }
}

function removeImage(index: number) {
  const [item] = images.value.splice(index, 1)
  URL.revokeObjectURL(item.localUrl)
}

onUnmounted(() => {
  images.value.forEach((i) => URL.revokeObjectURL(i.localUrl))
})

function validate() {
  Object.keys(errors).forEach((k) => delete errors[k])
  if (form.title.trim().length < 4) errors.title = '标题至少 4 个字符'
  if (!form.categoryKey) errors.categoryKey = '请选择文化分类'
  if (!form.adcode) errors.adcode = '请选择所在地区'
  if (form.summary.trim().length < 10) errors.summary = '条目简介至少 10 个字符'
  if (form.content.trim().length < 20) errors.content = '田野记录至少 20 个字符'
  if (!form.agreement) errors.agreement = '请勾选原创承诺后再提交'
  return Object.keys(errors).length === 0
}

async function onSubmit() {
  // 纵深防御：会话可能在停留期间失效，提交前再校验一次
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再发布作品', 'info')
    router.push({ path: '/login', query: { redirect: '/studio/publish' } })
    return
  }
  if (!validate() || submitting.value) return
  if (anyUploading.value) {
    common.showToast('图片仍在上传中，请稍候再提交', 'info')
    return
  }
  if (images.value.some((i) => i.status === 'error')) {
    common.showToast('存在上传失败的图片，请移除后再提交', 'info')
    return
  }
  const region = cities.value.find((r) => r.adcode === form.adcode)
  submitting.value = true
  const tags = form.tags
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 5)
  const mediaIds = images.value.filter((i) => i.media).map((i) => i.media!.id)
  try {
    const result = await createEntry({
      title: form.title.trim(),
      categoryKey: form.categoryKey,
      adcode: form.adcode,
      regionName: region?.name ?? '',
      summary: form.summary.trim(),
      content: form.content.trim(),
      tags,
      ...(form.sourceDoc.trim() ? { sourceDoc: form.sourceDoc.trim() } : {}),
      mediaIds,
    })
    createdId.value = result.id
    submitted.value = true
    common.showToast('作品已提交，等待教师审核', 'success')
  } catch {
    // 拦截器已统一提示错误
  } finally {
    submitting.value = false
  }
}

function resetForm() {
  Object.assign(form, {
    title: '',
    categoryKey: '',
    adcode: 0,
    tags: '',
    summary: '',
    content: '',
    sourceDoc: '',
    agreement: false,
  })
  images.value.forEach((i) => URL.revokeObjectURL(i.localUrl))
  images.value = []
  Object.keys(errors).forEach((k) => delete errors[k])
  submitted.value = false
}
</script>

<template>
  <div class="publish-page">
    <!-- 页头行：名称保持"发布作品"，口径换成条目投稿 -->
    <section class="publish-head" aria-label="发布作品页头">
      <div class="publish-head__row">
        <h1 class="publish-head__title">
          <span class="publish-head__icon"><InkIcon name="send" :size="22" /></span>
          发布作品
        </h1>
        <p class="publish-head__welcome">
          按条目格式记录你的家乡文化记忆，提交后经教师审核通过即收入齐鲁拾遗条目库。
        </p>
      </div>
    </section>

    <!-- 未入班门槛：学生须先凭邀请码入班才能发布 -->
    <div v-if="!formLoading && myClasses.length === 0" class="card publish-gate">
      <span class="publish-gate__icon"><InkIcon name="school" :size="26" /></span>
      <p class="publish-gate__title">加入班级后才能发布作品</p>
      <p class="publish-gate__desc">
        你的账号还没有班级归属。请向带班教师索取 8 位邀请码，在侧栏「我的班级」入班后再来发布。
      </p>
      <div class="publish-gate__actions">
        <InkButton @click="router.push('/studio/class')">
          <InkIcon name="arrowRight" :size="15" /> 去加入班级
        </InkButton>
      </div>
    </div>

    <!-- 提交成功态 -->
    <div v-else-if="submitted" class="card publish-success">
      <span class="publish-success__icon"><InkIcon name="check" :size="26" /></span>
      <p class="publish-success__text">作品已提交（工单编号 {{ createdId }}），教师审核通过后将收入条目库并通知你</p>
      <div class="publish-success__actions">
        <InkButton variant="outline" @click="resetForm">继续发布</InkButton>
        <InkButton @click="router.push('/studio/account')">
          <InkIcon name="doc" :size="15" /> 查看投稿进度
        </InkButton>
      </div>
    </div>

    <!-- 表单骨架 -->
    <div v-else-if="formLoading" class="card publish-form" aria-hidden="true">
      <InkSkeleton height="22px" width="120px" />
      <InkSkeleton v-for="i in 5" :key="i" height="44px" width="100%" radius="8px" class="publish-skel__field" />
      <div class="publish-skel__chips">
        <InkSkeleton v-for="i in 7" :key="`c-${i}`" width="72px" height="32px" radius="999px" />
      </div>
    </div>

    <form v-else class="card publish-form ink-fade-in" @submit.prevent="onSubmit">
      <h2 class="publish-form__title"><InkIcon name="doc" :size="18" /> 条目信息</h2>

      <label class="publish-form__field">
        <span class="publish-form__label">条目标题 <em>*</em></span>
        <InkInput
          v-model="form.title"
          placeholder="例如：济南油旋的百年市井香气"
          :error="errors.title"
          @update:model-value="errors.title = ''"
        />
      </label>

      <div class="publish-form__field">
        <span class="publish-form__label">文化分类 <em>*</em></span>
        <div class="publish-form__chips">
          <button
            v-for="c in categories"
            :key="c.key"
            type="button"
            class="publish-form__chip"
            :class="{ 'is-active': form.categoryKey === c.key }"
            @click="pickCategory(c.key)"
          >
            {{ c.label }}
          </button>
        </div>
        <p v-if="errors.categoryKey" class="publish-form__error">{{ errors.categoryKey }}</p>
      </div>

      <div class="publish-form__row">
        <label class="publish-form__field">
          <span class="publish-form__label">所在地区 <em>*</em></span>
          <select v-model.number="form.adcode" class="publish-form__select" @change="errors.adcode = ''">
            <option :value="0" disabled>请选择地市</option>
            <option v-for="c in cities" :key="c.adcode" :value="c.adcode">{{ c.name }}</option>
          </select>
          <p v-if="errors.adcode" class="publish-form__error">{{ errors.adcode }}</p>
        </label>
        <label class="publish-form__field">
          <span class="publish-form__label">标签</span>
          <InkInput v-model="form.tags" placeholder="逗号分隔，最多 5 个" />
        </label>
      </div>

      <label class="publish-form__field">
        <span class="publish-form__label">条目简介 <em>*</em></span>
        <InkInput
          v-model="form.summary"
          type="textarea"
          :rows="3"
          placeholder="一两句话概括这条文化记忆的核心内容（至少 10 字）"
          :error="errors.summary"
          @update:model-value="errors.summary = ''"
        />
      </label>

      <label class="publish-form__field">
        <span class="publish-form__label">田野记录 / 正文 <em>*</em></span>
        <InkInput
          v-model="form.content"
          type="textarea"
          :rows="7"
          placeholder="记录访谈、出处、观察过程与你的发现……（至少 20 字）"
          :error="errors.content"
          @update:model-value="errors.content = ''"
        />
      </label>

      <label class="publish-form__field">
        <span class="publish-form__label">资料来源</span>
        <InkInput v-model="form.sourceDoc" placeholder="口述人、文献名称或调研笔记编号（选填）" />
      </label>

      <div class="publish-form__field">
        <span class="publish-form__label">图片素材（选填，最多 {{ MAX_SUBMISSION_IMAGES }} 张，首张作封面）</span>
        <div class="publish-form__images">
          <div
            v-for="(img, i) in images"
            :key="img.localUrl"
            class="publish-form__thumb"
            :class="`is-${img.status}`"
          >
            <img :src="img.localUrl" :alt="img.name" loading="lazy" />
            <span v-if="img.status === 'uploading'" class="publish-form__thumb-state">上传中…</span>
            <span v-else-if="img.status === 'error'" class="publish-form__thumb-state">上传失败</span>
            <button type="button" class="publish-form__thumb-remove" :aria-label="`移除图片 ${img.name}`" @click="removeImage(i)">✕</button>
          </div>
          <button
            v-if="images.length < MAX_SUBMISSION_IMAGES"
            type="button"
            class="publish-form__add"
            @click="fileInput?.click()"
          >
            <InkIcon name="image" :size="20" />
            <span>上传素材 {{ images.length + 1 }}</span>
          </button>
        </div>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden @change="onFileSelect" />
        <p class="publish-form__hint">支持 JPEG / PNG / WEBP / GIF，单张不超过 10MB</p>
      </div>

      <label class="publish-form__agreement">
        <input v-model="form.agreement" type="checkbox" @change="errors.agreement = ''" />
        <span>我承诺投稿内容为原创或已注明出处，遵守平台共建公约与乡土伦理</span>
      </label>
      <p v-if="errors.agreement" class="publish-form__error">{{ errors.agreement }}</p>

      <div class="publish-form__actions">
        <InkButton variant="outline" type="button" @click="resetForm">清空重填</InkButton>
        <InkButton type="submit" size="lg" :disabled="submitting">
          <InkIcon name="send" :size="16" /> {{ submitting ? '提交中…' : '提交审核' }}
        </InkButton>
      </div>
    </form>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.publish-page {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
}

.publish-gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $sp-2;
  padding: $sp-6 $sp-5;
  text-align: center;

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border-radius: 14px;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-600;
    margin-bottom: $sp-2;
  }

  &__title {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__desc {
    margin: 0;
    max-width: 480px;
    font-size: 14px;
    line-height: 1.7;
    color: $color-ink-600;
  }

  &__actions {
    margin-top: $sp-3;
  }
}

.publish-head {
  &__row {
    display: flex;
    align-items: center;
    gap: $sp-3;
    flex-wrap: wrap;
  }

  &__title {
    display: inline-flex;
    align-items: center;
    gap: $sp-2;
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-600;
  }

  &__welcome {
    flex: 1 1 280px;
    margin: 0;
    font-size: 14px;
    color: $color-ink-600;
  }
}

.publish-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $sp-3;
  padding: $sp-8 $sp-5;
  text-align: center;

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    color: #fff;
    background: linear-gradient(145deg, #58a377, #2f6d4f);
  }

  &__text {
    margin: 0;
    font-size: 14.5px;
    font-weight: 600;
    color: #2f6d4f;
  }

  &__actions {
    display: flex;
    gap: $sp-3;
    flex-wrap: wrap;
    justify-content: center;
  }
}

.publish-form {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
  padding: $sp-5;

  &__title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding-bottom: $sp-3;
    border-bottom: 1px solid rgba(31, 85, 122, 0.14);
    font-size: 16px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__field {
    display: block;
  }
  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: 13.5px;
    color: $color-ink-700;
    em {
      font-style: normal;
      color: #c0504a;
    }
  }
  &__row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $sp-4;
  }
  &__select {
    width: 100%;
    padding: 10px 14px;
    border: 1px solid rgba(31, 85, 122, 0.18);
    border-radius: 8px;
    background: #fff;
    font-size: 14px;
    color: $color-ink-800;
    outline: none;
    cursor: pointer;

    &:focus {
      border-color: $color-primary-400;
      box-shadow: 0 0 0 3px rgba(77, 136, 174, 0.14);
    }
  }
  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
  }
  &__chip {
    padding: 6px 16px;
    border-radius: 999px;
    border: 1px solid rgba(31, 85, 122, 0.18);
    background: #fff;
    font-size: 13px;
    color: $color-ink-600;
    transition: all 0.2s;

    &.is-active {
      color: #fff;
      border-color: transparent;
      background: linear-gradient(135deg, #4d88ae, #1f557a);
    }
  }
  &__images {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: $sp-3;
  }
  &__thumb {
    position: relative;
    aspect-ratio: 1.4;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid rgba(31, 85, 122, 0.18);
    background: rgba(31, 85, 122, 0.06);
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    &.is-error {
      border-color: #c0504a;
    }
  }
  &__thumb-remove {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 20px;
    height: 20px;
    border: none;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 42, 61, 0.65);
    color: #fff;
    font-size: 11px;
    cursor: pointer;

    &:hover {
      background: #9a3c30;
    }
  }
  &__thumb-state {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 42, 61, 0.55);
    color: #fff;
    font-size: 12px;
  }
  &__add {
    aspect-ratio: 1.4;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    border-radius: 8px;
    border: 1.5px dashed rgba(31, 85, 122, 0.35);
    background: rgba(31, 85, 122, 0.05);
    color: $color-primary-500;
    font-size: 12px;
    transition: all 0.2s;
    &:hover {
      border-color: $color-primary-400;
      color: $color-primary-600;
    }
  }
  &__hint {
    margin: $sp-2 0 0;
    font-size: 12px;
    color: $color-ink-400;
  }
  &__agreement {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 13.5px;
    line-height: 1.7;
    color: $color-ink-600;
    input {
      margin-top: 4px;
      accent-color: $color-primary-500;
    }
  }
  &__error {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: #c0504a;
  }
  &__actions {
    display: flex;
    justify-content: flex-end;
    gap: $sp-3;
    padding-top: $sp-2;
  }
}

.publish-skel {
  &__field {
    margin-top: $sp-2;
  }
  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
  }
}

@media (max-width: 640px) {
  .publish-form__row,
  .publish-form__images {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
