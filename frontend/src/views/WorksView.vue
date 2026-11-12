<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import GrowthLineChart from '@/components/charts/GrowthLineChart.vue'
import SourceDonut from '@/components/charts/SourceDonut.vue'
import RelationNetworkChart from '@/components/charts/RelationNetworkChart.vue'
import { getWorksStats, listWorks, type WorkTypeFilter } from '@/api/work'
import { getCourseSource, getGrowthCurve, getRelationNetwork } from '@/api/stats'
import { getRegionStats, type RegionStat } from '@/api/region'
import { listEntries } from '@/api/entry'
import { useCommonStore } from '@/stores/common'
import { useAuthStore } from '@/stores/auth'
import type { ChartSlice, GrowthCurve, PlatformStat, RelationNetwork, Work } from '@/types'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'

const router = useRouter()
const common = useCommonStore()
const auth = useAuthStore()

const loading = ref(true)
const stats = ref<PlatformStat[]>([])
const works = ref<Work[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 6
const typeFilter = ref<WorkTypeFilter>('all')
const loadingMore = ref(false)

const curve = ref<GrowthCurve | null>(null)
const source = ref<ChartSlice[]>([])
const network = ref<RelationNetwork | null>(null)
const regionStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])

const filterChips: { key: WorkTypeFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'image_text', label: '图文' },
  { key: 'video', label: '视频' },
  { key: 'audio', label: '音频' },
  { key: 'interactive', label: '交互作品' },
]

const statIcons: Record<string, string> = {
  students: 'users',
  works: 'doc',
  views: 'eye',
  favorites: 'star',
  citations: 'quote',
  coop: 'share',
}

const hasMore = computed(() => works.value.length < total.value)
const sourceTotal = computed(() => source.value.reduce((sum, s) => sum + s.value, 0))

onMounted(async () => {
  try {
    const [statResp, workPage, curveResp, sourceResp, networkResp, statsResp, entryPage] =
      await Promise.all([
        getWorksStats(),
        listWorks({ page: 1, pageSize }),
        getGrowthCurve(),
        getCourseSource(),
        getRelationNetwork(),
        getRegionStats(),
        listEntries({ page: 1, pageSize: 100 }),
      ])
    stats.value = statResp
    works.value = workPage.items
    total.value = workPage.total
    curve.value = curveResp
    source.value = sourceResp
    network.value = networkResp
    regionStats.value = statsResp
    markers.value = entryPage.items.map((e) => ({
      id: e.id,
      adcode: e.adcode,
      name: e.title,
      value: e.location,
      featured: e.status === 'featured',
      regionName: e.regionName,
    }))
  } finally {
    loading.value = false
  }
})

async function pickType(key: WorkTypeFilter) {
  typeFilter.value = key
  page.value = 1
  loading.value = true
  try {
    const resp = await listWorks({
      page: 1,
      pageSize,
      ...(key === 'all' ? {} : { workType: key }),
    })
    works.value = resp.items
    total.value = resp.total
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  page.value += 1
  try {
    const resp = await listWorks({
      page: page.value,
      pageSize,
      ...(typeFilter.value === 'all' ? {} : { workType: typeFilter.value }),
    })
    works.value.push(...resp.items)
  } finally {
    loadingMore.value = false
  }
}

function publish() {
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再发布作品', 'info')
    router.push({ path: '/login', query: { redirect: '/works' } })
    return
  }
  router.push('/submit')
}
</script>

<template>
  <div>
    <PageHero compact title="学生成果" subtitle="从课堂走向乡土，从学习走向创造" />

    <section class="container works-page">
      <!-- 标题区 -->
      <div class="works-head">
        <div>
          <h1 class="works-head__title brush-title">学生成果</h1>
          <p class="works-head__sub">
            在这里，学生不只是知识的接收者，更是齐鲁文化的记录者、传播者与续写者
          </p>
        </div>
        <div class="works-head__quote">
          <p class="song-text">“青春的笔，也能书写家乡的故事。”</p>
          <span>—— 齐鲁拾遗</span>
        </div>
        <InkButton @click="publish"><InkIcon name="send" :size="16" /> 我要发布作品</InkButton>
      </div>

      <LoadingBlock v-if="loading && !stats.length" text="正在展开学生成果长卷…" />

      <template v-else>
        <!-- 六指标 -->
        <div class="works-stats">
          <div v-for="s in stats" :key="s.key" class="works-stats__item card">
            <span class="works-stats__icon"><InkIcon :name="statIcons[s.key] ?? 'doc'" :size="22" /></span>
            <div>
              <p class="works-stats__value">{{ s.value }}</p>
              <p class="works-stats__label">{{ s.label }}</p>
              <p class="works-stats__sub">{{ s.sub }}</p>
            </div>
          </div>
        </div>

        <!-- 三栏看板 -->
        <div class="works-board">
          <!-- 左：作品展 -->
          <section class="card board-card board-card--works">
            <header class="board-card__head">
              <h2><InkIcon name="star" :size="18" /> 优秀作品展</h2>
              <RouterLink to="/works" class="board-card__more">查看更多 <InkIcon name="arrowRight" :size="13" /></RouterLink>
            </header>
            <p class="board-card__desc">来自齐鲁大地的青春视角，记录·发现·创作属于我们的文化故事。</p>
            <div class="works-filters">
              <button
                v-for="chip in filterChips"
                :key="chip.key"
                class="filter-chip"
                :class="{ 'is-active': typeFilter === chip.key }"
                @click="pickType(chip.key)"
              >
                {{ chip.label }}
              </button>
            </div>

            <LoadingBlock v-if="loading" text="作品加载中…" />
            <EmptyState v-else-if="!works.length" text="该类型暂无作品" hint="换个分类看看，或成为第一个投稿者" />
            <div v-else class="works-grid">
              <WorkCard v-for="work in works" :key="work.id" :work="work" />
            </div>
            <div v-if="hasMore" class="works-more">
              <InkButton variant="outline" block :disabled="loadingMore" @click="loadMore">
                <InkIcon name="refresh" :size="15" /> {{ loadingMore ? '加载中…' : '加载更多作品' }}
              </InkButton>
            </div>
          </section>

          <!-- 中：地图 + 环图 -->
          <div class="board-middle">
            <section class="card board-card">
              <header class="board-card__head">
                <h2><InkIcon name="map" :size="18" /> 作品覆盖地市地图</h2>
              </header>
              <p class="board-card__desc">学生的足迹遍布齐鲁大地，用作品点亮每一座城市。</p>
              <InkMap :markers="markers" :region-stats="regionStats" :height="380" :show-decor="false" />
            </section>

            <section class="card board-card">
              <header class="board-card__head">
                <h2><InkIcon name="layers" :size="18" /> 课程来源分布</h2>
              </header>
              <p class="board-card__desc">学生作品来自多元课程，覆盖通识、专业与实践。</p>
              <SourceDonut :data="source" :total="sourceTotal" />
            </section>
          </div>

          <!-- 右：折线 + 关系网 -->
          <div class="board-right">
            <section class="card board-card">
              <header class="board-card__head">
                <h2><InkIcon name="grid" :size="18" /> 学生成长曲线</h2>
              </header>
              <p class="board-card__desc">从学习到创作，看见每一位学生的成长轨迹。</p>
              <GrowthLineChart v-if="curve" :data="curve" />
            </section>

            <section class="card board-card">
              <header class="board-card__head">
                <h2><InkIcon name="share" :size="18" /> 续写关系网</h2>
              </header>
              <p class="board-card__desc">因一个故事相遇，在续写中产生更多连接。</p>
              <RelationNetworkChart v-if="network" :data="network" />
            </section>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.works-page {
  padding-bottom: $sp-12;
}

.works-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: $sp-6;
  align-items: center;
  margin-bottom: $sp-6;

  &__title {
    font-size: $fs-3xl;
    color: $color-ink-900;
    margin-bottom: $sp-2;
  }

  &__sub {
    font-size: $fs-sm;
    color: $color-ink-500;
  }

  &__quote {
    text-align: right;
    p {
      font-size: $fs-md;
      color: $color-primary-700;
    }
    span {
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }
}

.works-stats {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: $sp-3;
  margin-bottom: $sp-5;

  &__item {
    display: flex;
    align-items: center;
    gap: $sp-3;
    padding: $sp-4;
  }

  &__icon {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: $radius-base;
    @include flex-center;
    color: $color-primary-600;
    background: rgba(47, 109, 150, 0.1);
  }

  &__value {
    font-size: $fs-xl;
    font-weight: 700;
    color: $color-primary-700;
    font-family: $font-song;
    line-height: 1.2;
  }

  &__label {
    font-size: $fs-sm;
    color: $color-ink-700;
  }

  &__sub {
    font-size: 11px;
    color: $color-ink-400;
    @include ellipsis;
    max-width: 130px;
  }
}

.works-board {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: $sp-5;
  align-items: start;
}

.board-middle,
.board-right {
  display: flex;
  flex-direction: column;
  gap: $sp-5;
  min-width: 0;
}

.board-card {
  padding: $sp-5;

  &__head {
    @include flex-between;
    gap: $sp-3;
    margin-bottom: $sp-2;

    h2 {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: $fs-md;
      font-weight: 600;
      color: $color-ink-900;
    }
  }

  &__more {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    font-size: $fs-xs;
    color: $color-primary-600;
  }

  &__desc {
    font-size: $fs-xs;
    color: $color-ink-500;
    margin-bottom: $sp-4;
  }
}

.works-filters {
  display: flex;
  gap: $sp-2;
  flex-wrap: wrap;
  margin-bottom: $sp-4;
}

.filter-chip {
  padding: 6px 16px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  color: $color-ink-600;
  background: $color-paper-100;
  transition: all $transition-base;

  &.is-active {
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
  }
}

.works-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-4;
}

.works-more {
  margin-top: $sp-5;
}

@include respond-to(lg) {
  .works-head {
    grid-template-columns: 1fr;
  }
  .works-head__quote {
    text-align: left;
  }
  .works-stats {
    grid-template-columns: repeat(3, 1fr);
  }
  .works-board {
    grid-template-columns: 1fr;
  }
  .works-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@include respond-to(md) {
  .works-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .works-grid {
    grid-template-columns: 1fr;
  }
}
</style>
