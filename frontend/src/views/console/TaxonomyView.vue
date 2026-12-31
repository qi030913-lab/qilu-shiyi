<script setup lang="ts">
// 分类词表治理：分类（父子/启停/排序）、标签（仅改名）、专题（启停/排序），写操作均落审计
import { onMounted, reactive, ref } from 'vue'
import {
  createConsoleCategory,
  createConsoleTag,
  createConsoleTopic,
  getConsoleCategories,
  getConsoleTags,
  getConsoleTopics,
  updateConsoleCategory,
  updateConsoleTag,
  updateConsoleTopic,
} from '@/api/console'
import type { ConsoleCategory, ConsoleTag, ConsoleTopic } from '@/types'

const activeTab = ref<'categories' | 'tags' | 'topics'>('categories')

// ---------- 分类 ----------
const categories = ref<ConsoleCategory[]>([])
const categoryLoading = ref(false)

async function loadCategories() {
  categoryLoading.value = true
  try {
    categories.value = await getConsoleCategories()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '分类列表加载失败')
  } finally {
    categoryLoading.value = false
  }
}

const categoryDialogVisible = ref(false)
const categorySaving = ref(false)
const categoryEditingKey = ref<string | null>(null)
const categoryForm = reactive({
  key: '',
  label: '',
  subtitle: '',
  parentKey: null as string | null,
  sortOrder: 0,
  isActive: true,
})

function resetCategoryForm() {
  Object.assign(categoryForm, { key: '', label: '', subtitle: '', parentKey: null, sortOrder: 0, isActive: true })
}

function openCategoryCreate() {
  categoryEditingKey.value = null
  resetCategoryForm()
  categoryDialogVisible.value = true
}

function openCategoryEdit(row: ConsoleCategory) {
  categoryEditingKey.value = row.key
  Object.assign(categoryForm, {
    key: row.key,
    label: row.label,
    subtitle: row.subtitle,
    parentKey: row.parentKey,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  })
  categoryDialogVisible.value = true
}

async function submitCategory() {
  if (!categoryForm.label.trim()) {
    ElMessage.warning('分类名不能为空')
    return
  }
  if (categoryEditingKey.value === null && !categoryForm.key.trim()) {
    ElMessage.warning('分类键不能为空')
    return
  }
  categorySaving.value = true
  try {
    if (categoryEditingKey.value === null) {
      await createConsoleCategory({
        key: categoryForm.key.trim(),
        label: categoryForm.label.trim(),
        subtitle: categoryForm.subtitle.trim(),
        parentKey: categoryForm.parentKey,
        sortOrder: categoryForm.sortOrder,
      })
      ElMessage.success('分类已创建')
    } else {
      await updateConsoleCategory(categoryEditingKey.value, {
        label: categoryForm.label.trim(),
        subtitle: categoryForm.subtitle.trim(),
        parentKey: categoryForm.parentKey,
        sortOrder: categoryForm.sortOrder,
        isActive: categoryForm.isActive,
      })
      ElMessage.success('分类已更新')
    }
    categoryDialogVisible.value = false
    loadCategories()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '分类保存失败')
  } finally {
    categorySaving.value = false
  }
}

async function onCategoryActiveChange(row: ConsoleCategory, next: boolean) {
  const previous = row.isActive
  row.isActive = next
  try {
    await updateConsoleCategory(row.key, { isActive: next })
    ElMessage.success(next ? `分类「${row.label}」已启用` : `分类「${row.label}」已停用`)
  } catch (err) {
    row.isActive = previous
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

function parentLabel(key: string | null): string {
  if (!key) return '—'
  return categories.value.find((c) => c.key === key)?.label ?? key
}

// ---------- 标签 ----------
const tags = ref<ConsoleTag[]>([])
const tagLoading = ref(false)

async function loadTags() {
  tagLoading.value = true
  try {
    tags.value = await getConsoleTags()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '标签列表加载失败')
  } finally {
    tagLoading.value = false
  }
}

const tagDialogVisible = ref(false)
const tagSaving = ref(false)
const tagEditingId = ref<number | null>(null)
const tagForm = reactive({ name: '' })

function openTagCreate() {
  tagEditingId.value = null
  tagForm.name = ''
  tagDialogVisible.value = true
}

function openTagEdit(row: ConsoleTag) {
  tagEditingId.value = row.id
  tagForm.name = row.name
  tagDialogVisible.value = true
}

async function submitTag() {
  if (!tagForm.name.trim()) {
    ElMessage.warning('标签名不能为空')
    return
  }
  tagSaving.value = true
  try {
    if (tagEditingId.value === null) {
      await createConsoleTag({ name: tagForm.name.trim() })
      ElMessage.success('标签已创建')
    } else {
      await updateConsoleTag(tagEditingId.value, { name: tagForm.name.trim() })
      ElMessage.success('标签已改名')
    }
    tagDialogVisible.value = false
    loadTags()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '标签保存失败')
  } finally {
    tagSaving.value = false
  }
}

// ---------- 专题 ----------
const topics = ref<ConsoleTopic[]>([])
const topicLoading = ref(false)

async function loadTopics() {
  topicLoading.value = true
  try {
    topics.value = await getConsoleTopics()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '专题列表加载失败')
  } finally {
    topicLoading.value = false
  }
}

const topicDialogVisible = ref(false)
const topicSaving = ref(false)
const topicEditingKey = ref<string | null>(null)
const topicForm = reactive({ key: '', label: '', sortOrder: 0, isActive: true })

function resetTopicForm() {
  Object.assign(topicForm, { key: '', label: '', sortOrder: 0, isActive: true })
}

function openTopicCreate() {
  topicEditingKey.value = null
  resetTopicForm()
  topicDialogVisible.value = true
}

function openTopicEdit(row: ConsoleTopic) {
  topicEditingKey.value = row.key
  Object.assign(topicForm, {
    key: row.key,
    label: row.label,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  })
  topicDialogVisible.value = true
}

async function submitTopic() {
  if (!topicForm.label.trim()) {
    ElMessage.warning('专题名不能为空')
    return
  }
  if (topicEditingKey.value === null && !topicForm.key.trim()) {
    ElMessage.warning('专题键不能为空')
    return
  }
  topicSaving.value = true
  try {
    if (topicEditingKey.value === null) {
      await createConsoleTopic({
        key: topicForm.key.trim(),
        label: topicForm.label.trim(),
        sortOrder: topicForm.sortOrder,
      })
      ElMessage.success('专题已创建')
    } else {
      await updateConsoleTopic(topicEditingKey.value, {
        label: topicForm.label.trim(),
        sortOrder: topicForm.sortOrder,
        isActive: topicForm.isActive,
      })
      ElMessage.success('专题已更新')
    }
    topicDialogVisible.value = false
    loadTopics()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '专题保存失败')
  } finally {
    topicSaving.value = false
  }
}

async function onTopicActiveChange(row: ConsoleTopic, next: boolean) {
  const previous = row.isActive
  row.isActive = next
  try {
    await updateConsoleTopic(row.key, { isActive: next })
    ElMessage.success(next ? `专题「${row.label}」已启用` : `专题「${row.label}」已停用`)
  } catch (err) {
    row.isActive = previous
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

onMounted(() => {
  loadCategories()
  loadTags()
  loadTopics()
})
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">分类词表</h2>
        <p class="cs-page-head__desc">
          分类与专题支持启停、排序与父子挂接；标签仅支持改名（M2M 关联随主键保持）。停用词在前台筛选区隐藏。
        </p>
      </div>
    </header>

    <el-card shadow="never">
      <el-tabs v-model="activeTab">
        <!-- 分类 -->
        <el-tab-pane label="分类" name="categories">
          <div class="tab-toolbar">
            <el-button size="small" type="primary" @click="openCategoryCreate">新建分类</el-button>
            <el-button size="small" @click="loadCategories">刷新</el-button>
          </div>
          <el-table v-ink-loading="categoryLoading" :data="categories" row-key="key" size="small">
            <el-table-column prop="key" label="键" width="130" />
            <el-table-column prop="label" label="分类名" width="140" />
            <el-table-column prop="subtitle" label="副标" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.subtitle || '—' }}</template>
            </el-table-column>
            <el-table-column label="父分类" width="130">
              <template #default="{ row }">{{ parentLabel(row.parentKey) }}</template>
            </el-table-column>
            <el-table-column prop="sortOrder" label="排序" width="80" align="center" />
            <el-table-column label="可见条目" width="100" align="center">
              <template #default="{ row }">{{ row.entryCount }}</template>
            </el-table-column>
            <el-table-column label="启用" width="90" align="center">
              <template #default="{ row }">
                <el-switch
                  :model-value="row.isActive"
                  inline-prompt
                  active-text="启"
                  inactive-text="停"
                  @change="(val) => onCategoryActiveChange(row as ConsoleCategory, Boolean(val))"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openCategoryEdit(row as ConsoleCategory)">
                  编辑
                </el-button>
              </template>
            </el-table-column>
            <template #empty>暂无分类</template>
          </el-table>
        </el-tab-pane>

        <!-- 标签 -->
        <el-tab-pane label="标签" name="tags">
          <div class="tab-toolbar">
            <el-button size="small" type="primary" @click="openTagCreate">新建标签</el-button>
            <el-button size="small" @click="loadTags">刷新</el-button>
          </div>
          <el-table v-ink-loading="tagLoading" :data="tags" row-key="id" size="small">
            <el-table-column prop="id" label="ID" width="90" />
            <el-table-column prop="name" label="标签名" min-width="200" />
            <el-table-column prop="usageCount" label="使用条目数（未软删）" width="180" align="center" />
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openTagEdit(row as ConsoleTag)">改名</el-button>
              </template>
            </el-table-column>
            <template #empty>暂无标签</template>
          </el-table>
        </el-tab-pane>

        <!-- 专题 -->
        <el-tab-pane label="专题" name="topics">
          <div class="tab-toolbar">
            <el-button size="small" type="primary" @click="openTopicCreate">新建专题</el-button>
            <el-button size="small" @click="loadTopics">刷新</el-button>
          </div>
          <el-table v-ink-loading="topicLoading" :data="topics" row-key="key" size="small">
            <el-table-column prop="key" label="键" width="160" />
            <el-table-column prop="label" label="专题名" min-width="180" />
            <el-table-column prop="sortOrder" label="排序" width="90" align="center" />
            <el-table-column prop="entryCount" label="可见条目" width="110" align="center" />
            <el-table-column label="启用" width="90" align="center">
              <template #default="{ row }">
                <el-switch
                  :model-value="row.isActive"
                  inline-prompt
                  active-text="启"
                  inactive-text="停"
                  @change="(val) => onTopicActiveChange(row as ConsoleTopic, Boolean(val))"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openTopicEdit(row as ConsoleTopic)">编辑</el-button>
              </template>
            </el-table-column>
            <template #empty>暂无专题</template>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 分类弹窗 -->
    <el-dialog
      v-model="categoryDialogVisible"
      :title="categoryEditingKey === null ? '新建分类' : '编辑分类'"
      width="520px"
    >
      <el-form label-position="top">
        <el-form-item label="分类键（创建后不可改）" required>
          <el-input v-model="categoryForm.key" :disabled="categoryEditingKey !== null" placeholder="如 folk_craft" />
        </el-form-item>
        <el-form-item label="分类名" required>
          <el-input v-model="categoryForm.label" />
        </el-form-item>
        <el-form-item label="副标">
          <el-input v-model="categoryForm.subtitle" />
        </el-form-item>
        <el-form-item label="父分类">
          <el-select
            v-model="categoryForm.parentKey"
            clearable
            placeholder="无（一级分类）"
            style="width: 100%"
            :disabled="categoryEditingKey !== null && categoryForm.parentKey === categoryEditingKey"
          >
            <el-option
              v-for="c in categories.filter((c) => c.key !== categoryEditingKey)"
              :key="c.key"
              :label="c.label"
              :value="c.key"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="排序（升序）">
          <el-input-number v-model="categoryForm.sortOrder" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item v-if="categoryEditingKey !== null" label="启用状态">
          <el-switch v-model="categoryForm.isActive" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="categoryDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="categorySaving" @click="submitCategory">保存</el-button>
      </template>
    </el-dialog>

    <!-- 标签弹窗 -->
    <el-dialog v-model="tagDialogVisible" :title="tagEditingId === null ? '新建标签' : '标签改名'" width="440px">
      <el-form label-position="top">
        <el-form-item label="标签名" required>
          <el-input v-model="tagForm.name" placeholder="全站同名标签唯一" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="tagDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="tagSaving" @click="submitTag">保存</el-button>
      </template>
    </el-dialog>

    <!-- 专题弹窗 -->
    <el-dialog
      v-model="topicDialogVisible"
      :title="topicEditingKey === null ? '新建专题' : '编辑专题'"
      width="480px"
    >
      <el-form label-position="top">
        <el-form-item label="专题键（创建后不可改）" required>
          <el-input v-model="topicForm.key" :disabled="topicEditingKey !== null" placeholder="如 canal_trade" />
        </el-form-item>
        <el-form-item label="专题名" required>
          <el-input v-model="topicForm.label" />
        </el-form-item>
        <el-form-item label="排序（升序）">
          <el-input-number v-model="topicForm.sortOrder" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item v-if="topicEditingKey !== null" label="启用状态">
          <el-switch v-model="topicForm.isActive" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="topicDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="topicSaving" @click="submitTopic">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.tab-toolbar {
  display: flex;
  gap: $sp-3;
  margin-bottom: $sp-4;
}
</style>
