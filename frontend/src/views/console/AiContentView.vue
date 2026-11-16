<script setup lang="ts">
// 站点运营·AI 内容：推荐提问分组与能力卡的结构化整存（PUT 全量替换），与后端 validate_ai_payload 同构
import { onMounted, ref } from 'vue'
import { getAiContent, updateAiContent } from '@/api/console'
import { formatDateTime } from '@/utils/format'
import type { AiCapability, AiContentKey, SuggestedQuestion } from '@/types'

const KEY_OPTIONS: Array<{ key: AiContentKey; label: string; hint: string }> = [
  { key: 'suggested_questions', label: '推荐提问', hint: 'AI 助手首页的分组提问，每组含分组名与若干问题' },
  { key: 'capabilities', label: '能力卡片', hint: 'AI 助手能力清单，每张卡含 key/标题/描述/图标名' },
]

const activeKey = ref<AiContentKey>('suggested_questions')
const loading = ref(false)
const saving = ref(false)
const updatedByName = ref<string | null>(null)
const updatedAt = ref<string | null>(null)
// 异构载荷按 key 收窄编辑；unknown[] 与后端 list 契约对齐
const questionsDraft = ref<SuggestedQuestion[]>([])
const capabilitiesDraft = ref<AiCapability[]>([])

const activeHint = () => KEY_OPTIONS.find((o) => o.key === activeKey.value)?.hint ?? ''

async function load() {
  loading.value = true
  try {
    const setting = await getAiContent(activeKey.value)
    if (activeKey.value === 'suggested_questions') {
      questionsDraft.value = structuredClone(setting.payload) as SuggestedQuestion[]
    } else {
      capabilitiesDraft.value = structuredClone(setting.payload) as AiCapability[]
    }
    updatedByName.value = setting.updatedByName
    updatedAt.value = setting.updatedAt
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? 'AI 内容加载失败')
  } finally {
    loading.value = false
  }
}

function switchKey(key: AiContentKey) {
  activeKey.value = key
  load()
}

// ---------- 推荐提问编排 ----------
function addGroup() {
  questionsDraft.value.push({ group: '新分组', questions: ['新问题'] })
}

function removeGroup(index: number) {
  questionsDraft.value.splice(index, 1)
}

function addQuestion(groupIndex: number) {
  questionsDraft.value[groupIndex].questions.push('')
}

function removeQuestion(groupIndex: number, questionIndex: number) {
  questionsDraft.value[groupIndex].questions.splice(questionIndex, 1)
}

// ---------- 能力卡编排 ----------
function addCapability() {
  capabilitiesDraft.value.push({ key: '', title: '', desc: '', icon: 'spark' })
}

function removeCapability(index: number) {
  capabilitiesDraft.value.splice(index, 1)
}

async function save() {
  const payload =
    activeKey.value === 'suggested_questions'
      ? (questionsDraft.value as unknown[])
      : (capabilitiesDraft.value as unknown[])
  saving.value = true
  try {
    const saved = await updateAiContent(activeKey.value, { payload })
    updatedByName.value = saved.updatedByName
    updatedAt.value = saved.updatedAt
    ElMessage.success('AI 运营内容已整存，公开端点即时读到新内容')
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '保存失败，请检查结构是否完整')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <div v-loading="loading">
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">AI 运营内容</h2>
        <p class="cs-page-head__desc">
          整存整取控制 AI 助手前台展示内容；保存后公开 /ai/suggestions 与 /ai/capabilities 立即按库内内容返回。
        </p>
      </div>
      <el-button type="primary" :loading="saving" @click="save">保存当前内容</el-button>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-radio-group :model-value="activeKey" @change="(val) => switchKey(val as AiContentKey)">
          <el-radio-button v-for="opt in KEY_OPTIONS" :key="opt.key" :value="opt.key">
            {{ opt.label }}
          </el-radio-button>
        </el-radio-group>
        <span class="hint">{{ activeHint() }}</span>
        <span class="cs-toolbar__spacer" />
        <span class="meta">
          最后修改：{{ updatedByName || '迁移播种（无修改人）' }}
          <template v-if="updatedAt"> · {{ formatDateTime(updatedAt) }}</template>
        </span>
        <el-button size="small" @click="load">重载</el-button>
      </div>

      <!-- 推荐提问：分组 + 问题两级编排 -->
      <div v-if="activeKey === 'suggested_questions'" class="editor">
        <div v-for="(group, gi) in questionsDraft" :key="gi" class="group-card">
          <div class="group-card__head">
            <el-input v-model="group.group" placeholder="分组名" size="small" class="group-card__name" />
            <el-button link type="danger" size="small" @click="removeGroup(gi)">删除分组</el-button>
          </div>
          <div v-for="(question, qi) in group.questions" :key="qi" class="question-row">
            <el-input v-model="group.questions[qi]" placeholder="提问文案" size="small" />
            <el-button link type="danger" size="small" @click="removeQuestion(gi, qi)">移除</el-button>
          </div>
          <el-button link type="primary" size="small" @click="addQuestion(gi)">+ 添加问题</el-button>
        </div>
        <el-button class="add-btn" @click="addGroup">+ 添加分组</el-button>
      </div>

      <!-- 能力卡：四字段行表编排 -->
      <el-table v-else :data="capabilitiesDraft" row-key="key" size="small">
        <el-table-column label="key（英文标识）" min-width="140">
          <template #default="{ row, $index }">
            <el-input v-model="capabilitiesDraft[$index].key" size="small" placeholder="如 search" />
          </template>
        </el-table-column>
        <el-table-column label="标题" min-width="140">
          <template #default="{ row, $index }">
            <el-input v-model="capabilitiesDraft[$index].title" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="描述" min-width="220">
          <template #default="{ row, $index }">
            <el-input v-model="capabilitiesDraft[$index].desc" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="图标名" width="130">
          <template #default="{ row, $index }">
            <el-input v-model="capabilitiesDraft[$index].icon" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="removeCapability($index)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无能力卡</template>
      </el-table>
      <el-button v-if="activeKey === 'capabilities'" class="add-btn" @click="addCapability">
        + 添加能力卡
      </el-button>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.hint {
  font-size: $fs-sm;
  color: $color-ink-500;
}

.meta {
  font-size: $fs-sm;
  color: $color-ink-500;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
}

.group-card {
  border: 1px solid $color-paper-300;
  border-radius: $radius-lg;
  padding: $sp-4;
  background: $color-paper-50;

  &__head {
    display: flex;
    align-items: center;
    gap: $sp-3;
    margin-bottom: $sp-3;
  }

  &__name {
    max-width: 260px;
  }
}

.question-row {
  display: flex;
  align-items: center;
  gap: $sp-3;
  margin-bottom: $sp-2;
}

.add-btn {
  align-self: flex-start;
}
</style>
