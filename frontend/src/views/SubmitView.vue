<script setup lang="ts">
// 条目投稿（补页）：先 /media/uploads 传图拿 id，再 POST /entries 落 pending
// 并自动建审核任务，教师在工作台审核；?edit=<id> 进入编辑模式（PATCH 本人草稿/待审/驳回条目）
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import { createEntry, getEntry, updateEntry } from '@/api/entry'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_SUBMISSION_IMAGES,
  MAX_UPLOAD_BYTES,
  uploadImage,
} from '@/api/media'
import { getCategories } from '@/api/taxonomy'
import { getRegions } from '@/api/region'
import type { Category, Region, UploadedMedia } from '@/types'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const common = useCommonStore()

// 编辑模式：?edit=<id> 载入本人条目预填，提交走 PATCH（草稿/驳回编辑后重新送审）
const editId = computed(() => {
  const raw = route.query.edit
  const id = Number(typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : NaN)
  return Number.isInteger(id) && id > 0 ? id : null
})
const isEdit = computed(() => editId.value !== null)

const categories = ref<Category[]>([])
const cities = ref<Region[]>([])
const submitting = ref(false)
const submitted = ref(false)
const createdId = ref(0)
// 表单首载：分类/地区字典到达前显示加载态，避免空分类 chips 与空下拉
const formLoading = ref(true)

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

const guideSteps = [
  { icon: 'edit', title: '填写资料', desc: '标题、分类、地区与田野记录' },
  { icon: 'image', title: '上传素材', desc: '田野图片与文献出处' },
  { icon: 'seal', title: '教师审核', desc: '校本教师与策展团队把关' },
  { icon: 'star', title: '发布续写', desc: '通过后上线，开放社区共建' },
]

onMounted(async () => {
  try {
    const [cats, regions] = await Promise.all([getCategories(), getRegions(370000)])
    categories.value = cats
    cities.value = regions.filter((r) => r.level === 'city')
    if (editId.value !== null) {
      const detail = await getEntry(editId.value)
      form.title = detail.title
      form.categoryKey = detail.categoryKey
      form.adcode = detail.adcode
      form.tags = detail.tags.join('、')
      form.summary = detail.summary
      form.content = detail.content
      form.sourceDoc = detail.sourceDoc ?? ''
      form.agreement = true
      images.value = detail.mediaList.map((m) => ({
        localUrl: m.url,
        name: m.caption || '已上传素材',
        status: 'done' as const,
        media: {
          id: m.id,
          type: m.type,
          url: m.url,
          originalName: m.caption || '',
          mime: '',
          sizeBytes: 0,
          isLowQuality: m.isLowQuality ?? false,
        },
      }))
    }
  } catch {
    // 拦截器已提示；编辑载入失败时回落空表单
  } finally {
    formLoading.value = false
  }
})

function pickCategory(key: string) {
  form.categoryKey = key
  errors.categoryKey = ''
}

// ---------- 图片素材：选择即上传，投稿时只回传媒体 id ----------
interface PendingImage {
  localUrl: string
  name: string
  status: 'uploading' | 'done' | 'error'
  media: UploadedMedia | null
}

const images = ref<PendingImage[]>([])
const fileInput = ref<HTMLInputElement | null>(null)
const anyUploading = computed(() => images.value.some((i) => i.status === 'uploading'))

function pickImages() {
  fileInput.value?.click()
}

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
    const item: PendingImage = {
      localUrl: URL.createObjectURL(file),
      name: file.name,
      status: 'uploading',
      media: null,
    }
    images.value.push(item)
    // 必须经数组取出的响应式代理回写：裸 item 的变更不触发视图更新，
    // 末张图片会因再无后续 push 借不到重渲染而永久停在「上传中」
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
    if (isEdit.value && editId.value !== null) {
      const result = await updateEntry(editId.value, {
        title: form.title.trim(),
        categoryKey: form.categoryKey,
        adcode: form.adcode,
        regionName: region?.name ?? '',
        summary: form.summary.trim(),
        content: form.content.trim(),
        tags,
        mediaIds,
      })
      createdId.value = result.id
      submitted.value = true
      common.showToast(
        result.status === 'pending' ? '修改已提交，等待教师审核' : '修改已保存',
        'success',
      )
    } else {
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
      common.showToast('投稿已提交，等待教师审核', 'success')
    }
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
  submitted.value = false
}
</script>

<template>
  <div>
    <PageHero compact :title="isEdit ? '编辑投稿' : '条目投稿'" subtitle="把家乡的故事讲给更多人听 · 师生共建齐鲁文化档案" />

    <section class="container submit-page">
      <EmptyState v-if="!auth.isLoggedIn" text="登录后即可投稿与认领续写" hint="投稿内容经教师审核后将收入齐鲁拾遗条目库">
        <template #action>
          <InkButton @click="router.push({ path: '/login', query: { redirect: '/submit' } })">
            <InkIcon name="users" :size="16" /> 先去登录
          </InkButton>
        </template>
      </EmptyState>

      <!-- 提交成功态 -->
      <div v-else-if="submitted" class="card success-card">
        <span class="success-card__icon"><InkIcon name="check" :size="34" /></span>
        <h1 class="brush-title">{{ isEdit ? '修改已提交' : '投稿已提交' }}</h1>
        <p>工单编号 {{ createdId }}，教师审核通过后将自动发布并通知你。</p>
        <div class="success-card__actions">
          <InkButton @click="router.push('/entries')"><InkIcon name="book" :size="16" /> 浏览条目</InkButton>
          <InkButton variant="outline" @click="resetForm"><InkIcon name="edit" :size="16" /> 继续投稿</InkButton>
        </div>
      </div>

      <!-- 表单骨架：主表单字段行 + 媒体上传瓦片，与真实 submit-grid 两栏同构 -->
      <div v-else-if="formLoading" class="submit-grid submit-skel" aria-hidden="true">
        <div class="card form-card">
          <InkSkeleton height="26px" width="132px" class="submit-skel__title" />
          <div v-for="i in 5" :key="`f-skel-${i}`" class="submit-skel__field">
            <InkSkeleton height="20px" :width="i % 2 ? '22%' : '16%'" />
            <InkSkeleton height="44px" width="100%" radius="8px" />
          </div>
          <div class="submit-skel__chips">
            <InkSkeleton v-for="i in 7" :key="`c-skel-${i}`" width="72px" height="32px" radius="999px" />
          </div>
          <div class="submit-skel__field">
            <InkSkeleton height="20px" width="18%" />
            <InkSkeleton height="120px" width="100%" radius="8px" />
          </div>
        </div>
        <div class="card form-card">
          <InkSkeleton height="26px" width="112px" class="submit-skel__title" />
          <div class="submit-skel__tiles">
            <InkSkeleton v-for="i in 6" :key="`t-skel-${i}`" height="96px" radius="8px" />
          </div>
          <InkSkeleton height="44px" width="100%" radius="8px" class="submit-skel__submit" />
        </div>
      </div>

      <template v-else>
        <form class="submit-grid ink-fade-in" @submit.prevent="onSubmit">
          <!-- 主表单 -->
          <div class="card form-card">
            <h2 class="form-card__title"><InkIcon name="doc" :size="18" /> 条目信息</h2>

            <label class="field">
              <span class="field__label">条目标题 <em>*</em></span>
              <InkInput
                v-model="form.title"
                placeholder="例如：济南油旋的百年市井香气"
                :error="errors.title"
                @update:model-value="errors.title = ''"
              />
            </label>

            <div class="field">
              <span class="field__label">文化分类 <em>*</em></span>
              <div class="chip-row">
                <button
                  v-for="c in categories"
                  :key="c.key"
                  type="button"
                  class="cat-chip"
                  :class="{ 'is-active': form.categoryKey === c.key }"
                  @click="pickCategory(c.key)"
                >
                  {{ c.label }}
                </button>
              </div>
              <p v-if="errors.categoryKey" class="field__error">{{ errors.categoryKey }}</p>
            </div>

            <div class="field-row">
              <label class="field">
                <span class="field__label">所在地区 <em>*</em></span>
                <select v-model.number="form.adcode" class="ink-select" @change="errors.adcode = ''">
                  <option :value="0" disabled>请选择地市</option>
                  <option v-for="c in cities" :key="c.adcode" :value="c.adcode">{{ c.name }}</option>
                </select>
                <p v-if="errors.adcode" class="field__error">{{ errors.adcode }}</p>
              </label>
              <label class="field">
                <span class="field__label">标签</span>
                <InkInput v-model="form.tags" placeholder="逗号分隔，最多 5 个" />
              </label>
            </div>

            <label class="field">
              <span class="field__label">条目简介 <em>*</em></span>
              <InkInput
                v-model="form.summary"
                type="textarea"
                :rows="3"
                placeholder="一两句话概括这条文化记忆的核心内容"
                :error="errors.summary"
                @update:model-value="errors.summary = ''"
              />
            </label>

            <label class="field">
              <span class="field__label">田野记录 / 正文 <em>*</em></span>
              <InkInput
                v-model="form.content"
                type="textarea"
                :rows="8"
                placeholder="记录访谈、出处、观察过程与你的发现……"
                :error="errors.content"
                @update:model-value="errors.content = ''"
              />
            </label>

            <label class="field">
              <span class="field__label">资料来源</span>
              <InkInput v-model="form.sourceDoc" placeholder="口述人、文献名称或调研笔记编号（选填）" />
            </label>

            <div class="field">
              <span class="field__label">图片素材（选填，最多 {{ MAX_SUBMISSION_IMAGES }} 张）</span>
              <div class="media-row">
                <div
                  v-for="(img, i) in images"
                  :key="img.localUrl"
                  class="media-tile media-tile--filled"
                  :class="`is-${img.status}`"
                >
                  <img :src="img.localUrl" :alt="img.name" loading="lazy" />
                  <span v-if="img.status === 'uploading'" class="media-tile__mask">上传中…</span>
                  <span v-else-if="img.status === 'error'" class="media-tile__mask">上传失败</span>
                  <span v-else-if="img.media?.isLowQuality" class="media-tile__badge">低清</span>
                  <button
                    type="button"
                    class="media-tile__remove"
                    :aria-label="`移除图片 ${img.name}`"
                    @click="removeImage(i)"
                  >
                    <InkIcon name="close" :size="12" />
                  </button>
                </div>
                <button
                  v-if="images.length < MAX_SUBMISSION_IMAGES"
                  type="button"
                  class="media-tile"
                  @click="pickImages"
                >
                  <InkIcon name="image" :size="22" />
                  <span>上传素材 {{ images.length + 1 }}</span>
                </button>
              </div>
              <input
                ref="fileInput"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                class="media-row__input"
                @change="onFileSelect"
              />
              <p class="field__hint">支持 JPEG / PNG / WEBP / GIF，单张不超过 10MB</p>
            </div>

            <label class="agreement">
              <input v-model="form.agreement" type="checkbox" @change="errors.agreement = ''" />
              <span>我承诺投稿内容为原创或已注明出处，遵守平台共建公约与乡土伦理</span>
            </label>
            <p v-if="errors.agreement" class="field__error">{{ errors.agreement }}</p>

            <div class="form-card__actions">
              <InkButton type="submit" size="lg" :disabled="submitting">
                <InkIcon name="send" :size="16" /> {{ submitting ? '提交中…' : '提交审核' }}
              </InkButton>
              <InkButton type="button" variant="ghost" @click="resetForm">清空重写</InkButton>
            </div>
          </div>

          <!-- 侧栏 -->
          <aside class="submit-side">
            <section class="card side-card">
              <h2><InkIcon name="compass" :size="17" /> 投稿与审核流程</h2>
              <ol class="step-list">
                <li v-for="(s, i) in guideSteps" :key="s.title">
                  <span class="step-list__no">{{ i + 1 }}</span>
                  <span class="step-list__icon"><InkIcon :name="s.icon" :size="18" /></span>
                  <div>
                    <strong>{{ s.title }}</strong>
                    <p>{{ s.desc }}</p>
                  </div>
                </li>
              </ol>
            </section>

            <section class="card side-card">
              <h2><InkIcon name="quote" :size="17" /> 写作建议</h2>
              <ul class="tip-list">
                <li>优先记录身边正在消失的民俗、手艺与口述故事</li>
                <li>注明时间、地点、口述人，保留一手田野信息</li>
                <li>图片建议横向拍摄，单张不超过 10MB，首张非低清图自动作封面</li>
                <li>不确定分类时可选最接近的一项，教师会协助校正</li>
              </ul>
            </section>
          </aside>
        </form>
      </template>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.submit-page {
  padding-bottom: $sp-12;
}

.success-card {
  max-width: 560px;
  margin: $sp-10 auto;
  padding: $sp-10 $sp-6;
  text-align: center;

  &__icon {
    width: 72px;
    height: 72px;
    margin: 0 auto $sp-4;
    border-radius: 50%;
    @include flex-center;
    color: #fff;
    background: linear-gradient(145deg, $color-jade-400, $color-jade-600);
  }
  h1 {
    font-size: $fs-2xl;
    color: $color-primary-800;
  }
  p {
    margin-top: $sp-3;
    font-size: $fs-sm;
    color: $color-ink-500;
  }
  &__actions {
    margin-top: $sp-6;
    display: flex;
    justify-content: center;
    gap: $sp-4;
    flex-wrap: wrap;
  }
}

.submit-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: $sp-5;
  align-items: start;
}

// ---------- 表单首载骨架（字段行/标签行/上传瓦片，结构与真实表单一致） ----------
.submit-skel {
  &__title {
    display: block;
    margin-bottom: $sp-5;
  }
  &__field {
    display: flex;
    flex-direction: column;
    gap: 8px;

    + .submit-skel__field { margin-top: $sp-4; }
  }
  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin: $sp-3 0 $sp-4;
  }
  &__tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  &__submit {
    display: block;
    margin-top: $sp-5;
  }
}

.form-card {
  padding: $sp-6;

  &__title {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-lg;
    color: $color-ink-900;
    margin-bottom: $sp-5;
    padding-bottom: $sp-4;
    border-bottom: 1px solid $color-paper-300;
  }

  &__actions {
    display: flex;
    gap: $sp-3;
    margin-top: $sp-5;
  }
}

.field {
  display: block;
  margin-bottom: $sp-5;

  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
    em {
      font-style: normal;
      color: $color-cinnabar-500;
    }
  }

  &__error {
    margin-top: 4px;
    font-size: $fs-xs;
    color: $color-cinnabar-600;
  }
}

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-4;
}

.ink-select {
  width: 100%;
  padding: 10px $sp-4;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  background: $color-card;
  font-size: $fs-base;
  color: $color-ink-800;
  outline: none;
  cursor: pointer;

  &:focus {
    border-color: $color-primary-400;
    box-shadow: 0 0 0 3px rgba(77, 136, 174, 0.14);
  }
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-2;
}
.cat-chip {
  padding: 6px 16px;
  border-radius: $radius-pill;
  border: 1px solid $color-paper-300;
  font-size: $fs-sm;
  color: $color-ink-600;
  background: $color-card;
  transition: all $transition-base;

  &.is-active {
    color: #fff;
    border-color: transparent;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
  }
}

.media-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $sp-3;
}
.media-row__input {
  display: none;
}
.field__hint {
  margin-top: 4px;
  font-size: $fs-xs;
  color: $color-ink-400;
}
.media-tile {
  aspect-ratio: 1.4;
  border: 1.5px dashed $color-primary-200;
  border-radius: $radius-base;
  background: $color-primary-50;
  color: $color-primary-500;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: $fs-xs;
  transition: all $transition-base;

  &:hover {
    border-color: $color-primary-500;
    background: $color-primary-100;
  }

  // 已选素材：缩略图 + 状态遮罩 + 移除钮
  &--filled {
    position: relative;
    border-style: solid;
    border-color: rgba(31, 85, 122, 0.18);
    background: $color-primary-50;
    overflow: hidden;
    padding: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    &.is-error {
      border-color: $color-cinnabar-500;
    }
  }

  &__mask {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 42, 61, 0.55);
    color: #fff;
    font-size: $fs-xs;
  }

  &__badge {
    position: absolute;
    left: 6px;
    bottom: 6px;
    padding: 1px 8px;
    border-radius: $radius-pill;
    background: rgba(16, 42, 61, 0.72);
    color: #fff;
    font-size: 11px;
  }

  &__remove {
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
    cursor: pointer;
    transition: background $transition-base;

    &:hover {
      background: $color-cinnabar-600;
    }
  }
}

.agreement {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: $fs-sm;
  color: $color-ink-600;
  line-height: 1.7;
  input {
    margin-top: 4px;
    accent-color: $color-primary-500;
  }
}

.submit-side {
  display: flex;
  flex-direction: column;
  gap: $sp-5;
  position: sticky;
  top: calc(#{$header-height} + #{$sp-4});
}

.side-card {
  padding: $sp-5;

  h2 {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-md;
    color: $color-ink-900;
    margin-bottom: $sp-4;
  }
}

.step-list {
  li {
    display: flex;
    align-items: flex-start;
    gap: $sp-3;
    padding: $sp-3 0;
    position: relative;
  }
  &__no {
    position: absolute;
    left: 19px;
    top: 38px;
    font-size: 10px;
    color: $color-ink-400;
  }
  &__icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    @include flex-center;
    color: $color-primary-600;
    background: $color-primary-50;
  }
  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-800;
  }
  p {
    font-size: $fs-xs;
    color: $color-ink-500;
    margin-top: 2px;
  }
}

.tip-list {
  li {
    position: relative;
    padding-left: $sp-4;
    margin-bottom: $sp-3;
    font-size: $fs-sm;
    line-height: 1.7;
    color: $color-ink-600;
    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 9px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: $color-jade-500;
    }
  }
}

@include respond-to(lg) {
  .submit-grid {
    grid-template-columns: 1fr;
  }
  .submit-side {
    position: static;
  }
}

@include respond-to(md) {
  .field-row,
  .media-row {
    grid-template-columns: 1fr 1fr;
  }
  .form-card {
    padding: $sp-4;
  }
}
</style>
