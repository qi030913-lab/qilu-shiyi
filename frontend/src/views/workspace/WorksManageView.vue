<script setup lang="ts">
// 作品管理：全量作品列表 + 类型/精选筛选 + 精选开关 + 沉淀机制（"添加到条目"）
// 流程：学生提交 → 教师审核通过（published，仅展示在学生成果页）→ 教师认为有价值可收录为文化条目
import { computed, onMounted, reactive, ref } from 'vue'
import { listWorks, type WorkTypeFilter } from '@/api/work'
import { convertWorkToEntry, featureWork, publishWorkEntry } from '@/api/workspace'
import { getCategories } from '@/api/taxonomy'
import { getRegions } from '@/api/region'
import { formatCount } from '@/utils/format'
import { usePagedList } from '@/composables/usePagedList'
import { workTypeMap } from './status-maps'
import type { Category, Region, Work } from '@/types'

const workType = ref<WorkTypeFilter>('all')
const featuredOnly = ref(false)
const keyword = ref('')

const { items: works, total, page, pageSize, loading, load, resetAndLoad } = usePagedList<Work>(
  ({ page, pageSize }) =>
    listWorks({
      page,
      pageSize,
      workType: workType.value === 'all' ? undefined : workType.value,
      featured: featuredOnly.value || undefined,
    }),
)

// ---------- 沉淀：添加到条目 ----------
const convertDialogVisible = ref(false)
const convertTarget = ref<Work | null>(null)
const convertSubmitting = ref(false)
const categories = ref<Category[]>([])
const cities = ref<Region[]>([])
const convertForm = reactive({ categoryKey: '', adcode: 0 })

// 可沉淀口径：审核通过（已发布/精选）且尚未沉淀
function canConvert(row: Work) {
  return (row.status === 'published' || row.status === 'featured') && !row.entryId
}

async function openConvert(row: Work) {
  convertTarget.value = row
  convertForm.categoryKey = ''
  convertForm.adcode = 0
  convertDialogVisible.value = true
  if (!categories.value.length || !cities.value.length) {
    const [cats, regions] = await Promise.all([getCategories(), getRegions(370000)])
    categories.value = cats
    cities.value = regions.filter((r) => r.level === 'city')
  }
}

async function submitConvert() {
  if (!convertTarget.value) return
  if (!convertForm.categoryKey) {
    ElMessage.warning('请选择文化分类')
    return
  }
  if (!convertForm.adcode) {
    ElMessage.warning('请选择所属地区')
    return
  }
  convertSubmitting.value = true
  try {
    const resp = await convertWorkToEntry(convertTarget.value.id, convertForm.categoryKey, convertForm.adcode)
    ElMessage.success(`《${resp.entryTitle}》已生成并直接发布，可在文化条目中查看`)
    convertDialogVisible.value = false
    await load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '添加到条目失败')
  } finally {
    convertSubmitting.value = false
  }
}

// 收录为条目（学生投稿条目同步作品）：approved → published 正式上线条目库，
// 分类/地区学生投稿时已选定，无需教师补选
async function submitPublishEntry(row: Work) {
  convertSubmitting.value = true
  try {
    const resp = await publishWorkEntry(row.id)
    ElMessage.success(`《${resp.entryTitle}》已正式收录进条目库`)
    await load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '收录失败')
  } finally {
    convertSubmitting.value = false
  }
}

function openPublishEntry(row: Work) {
  ElMessageBox.confirm(
    `将把《${row.title}》正式收录进条目库（学生投稿时已选定分类与地区）。收录后学生将收到通知。`,
    '收录为文化条目',
    { confirmButtonText: '确认收录', cancelButtonText: '取消', type: 'info' },
  )
    .then(() => submitPublishEntry(row))
    .catch(() => undefined)
}

// 关键词仅做当前页客户端过滤（/works 端点暂无服务端 keyword 参数）；
// computed 保证翻页拉到新 works 后过滤集自动同步
const filteredWorks = computed<Work[]>(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return works.value
  return works.value.filter(
    (w) =>
      w.title.toLowerCase().includes(kw) ||
      w.authorName.toLowerCase().includes(kw) ||
      w.school.toLowerCase().includes(kw),
  )
})

async function onFeatureChange(row: Work, next: boolean) {
  const previous = row.featured
  row.featured = next // 乐观更新
  try {
    await featureWork(row.id, next)
    ElMessage.success(next ? `《${row.title}》已设为精选` : `《${row.title}》已取消精选`)
  } catch (err) {
    row.featured = previous // 回滚
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

onMounted(load)
</script>

<template>
  <div>
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">作品管理</h2>
        <p class="ws-page-head__desc">管理学生成果的精选状态，精选作品会在前台学生成果页优先展示。</p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="ws-toolbar">
        <el-radio-group v-model="workType" size="small" @change="resetAndLoad">
          <el-radio-button label="all">全部类型</el-radio-button>
          <el-radio-button v-for="(label, key) in workTypeMap" :key="key" :label="key">
            {{ label }}
          </el-radio-button>
        </el-radio-group>
        <el-checkbox v-model="featuredOnly" @change="resetAndLoad">仅看精选</el-checkbox>
        <el-input
          v-model="keyword"
          size="small"
          placeholder="筛选标题/作者/学校"
          clearable
          style="width: 220px"
        />
        <span class="ws-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="keyword.trim() ? filteredWorks : works" row-key="id">
        <el-table-column label="作品" min-width="260">
          <template #default="{ row }">
            <div class="work-cell">
              <el-image v-if="row.cover" :src="row.cover" class="work-cell__cover" fit="cover" />
              <span v-else class="work-cell__placeholder">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                  <path d="m8.5 10 2.5 3 3-4 3.5 5H6.5l2-4Z" />
                </svg>
              </span>
              <div>
                <p class="cell-title">{{ row.title }}</p>
                <el-tag size="small" type="info">{{ workTypeMap[row.workType] ?? row.workType }}</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="authorName" label="作者" width="100" />
        <el-table-column prop="school" label="学校" min-width="180" show-overflow-tooltip />
        <el-table-column label="点赞" width="90" align="center">
          <template #default="{ row }">{{ formatCount(row.likeCount) }}</template>
        </el-table-column>
        <el-table-column label="精选" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.featured"
              inline-prompt
              active-text="精"
              inactive-text="—"
              @change="(val) => onFeatureChange(row as Work, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="收录为条目" width="140" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.entryId && (row.entryStatus === 'published' || row.entryStatus === 'featured')" size="small" type="success">已收录</el-tag>
            <el-button
              v-else-if="row.entryId && row.entryStatus === 'approved'"
              size="small"
              type="primary"
              :loading="convertSubmitting"
              @click="openPublishEntry(row as Work)"
            >
              收录为条目
            </el-button>
            <el-button v-else-if="canConvert(row as Work)" size="small" type="primary" plain @click="openConvert(row as Work)">
              添加到条目
            </el-button>
            <span v-else class="convert-muted">待审核</span>
          </template>
        </el-table-column>
        <template #empty>暂无符合条件的作品</template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          background
          small
          @current-change="load"
          @size-change="resetAndLoad"
        />
      </div>
    </el-card>

    <!-- 沉淀弹窗：教师补选分类与地区后，作品转化为文化条目并直接发布 -->
    <el-dialog v-model="convertDialogVisible" title="添加到文化条目" width="460px">
      <p v-if="convertTarget" class="convert-hint">
        将把学生作品《{{ convertTarget.title }}》收录为文化条目：条目以<b>已发布</b>状态直接上线，
        并保留原作品的作者/学校信息与图片资料。作品本身仍展示在学生成果页，并标记"已沉淀"。
      </p>
      <el-form label-width="76px" label-position="left">
        <el-form-item label="文化分类" required>
          <el-select v-model="convertForm.categoryKey" placeholder="请选择文化分类" style="width: 100%">
            <el-option v-for="c in categories" :key="c.key" :label="c.label" :value="c.key" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属地区" required>
          <el-select v-model="convertForm.adcode" placeholder="请选择地市" style="width: 100%">
            <el-option v-for="r in cities" :key="r.adcode" :label="r.name" :value="r.adcode" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="convertDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="convertSubmitting" @click="submitConvert">确认收录</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use './workspace-shared' as *;

.work-cell {
  display: flex;
  align-items: center;
  gap: 10px;

  &__cover,
  &__placeholder {
    width: 40px;
    height: 40px;
    border-radius: $radius-sm;
    flex-shrink: 0;
    object-fit: cover;
  }

  &__placeholder {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: $color-paper-200;
    color: $color-ink-400;
  }
}

.cell-title {
  font-size: 12.5px;
  font-weight: 700;
  color: $color-ink-900;
  margin-bottom: 4px;
  max-width: 320px;
  @include ellipsis;
}

.convert-hint {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.7;
  color: $color-ink-600;
}

.convert-muted {
  font-size: 12px;
  color: $color-ink-400;
}
</style>
