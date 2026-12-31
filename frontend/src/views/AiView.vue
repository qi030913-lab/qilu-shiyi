<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import { useAiStore } from '@/stores/ai'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import { getAiCapabilities, getSuggestedQuestions } from '@/api/ai'
import { listEntries } from '@/api/entry'
import type { AiCapability, AiMessage, EntrySummary, SuggestedQuestion } from '@/types'
import robotMascot from '@/assets/images/ai/robot-mascot.jpeg'
import springBaotu from '@/assets/images/ai/spring-baotu.jpeg'

const aiStore = useAiStore()
const authStore = useAuthStore()
const common = useCommonStore()
const { messages, sending, conversations, conversationId } = storeToRefs(aiStore)

const groups = ref<SuggestedQuestion[]>([])
const capabilities = ref<AiCapability[]>([])
// 首屏数据（推荐问题/能力卡/热门条目）统一加载态，到达前渲染骨架
const pageLoading = ref(true)
const groupIndex = ref(0)
const input = ref('')
const railTab = ref('citation')
const entries = ref<EntrySummary[]>([])

const threadRef = ref<HTMLElement | null>(null)

const currentGroup = computed(() => groups.value[groupIndex.value] ?? groups.value[0])
const lastCitations = computed(() => {
  for (let i = messages.value.length - 1; i >= 0; i--) {
    const m = messages.value[i]
    if (m.role === 'assistant' && m.citations?.length) return m.citations
  }
  return []
})

const railTabs = [
  { key: 'citation', label: '来源引用' },
  { key: 'related', label: '相关条目' },
  { key: 'route', label: '推荐路线' },
  { key: 'explore', label: '延伸探索' },
]

const citationKinds = ['官方资料', '条目文献', '政府文件']
// 来源标签色调循环（对齐静态版 source-item__tag--primary/ochre/jade）
const kindTones = ['primary', 'ochre', 'jade']
const exploreChips = ['黄河文化', '运河记忆', '红色沂蒙', '胶东海洋', '泰山信仰', '鲁菜源流']

// 能力卡纯展示映射：色调 / 敬请期待态（vision 为跨模态以图搜图，尚未上线）
const capSoon = (cap: AiCapability) => cap.key === 'vision'
const capTone = (cap: AiCapability) =>
  cap.key === 'vision' ? 'muted' : cap.key === 'guide' ? 'jade' : 'primary'
// 后端 desc 自带「（敬请期待）」，展示层剥离后改用独立胶囊徽标，避免重复
const capDesc = (cap: AiCapability) => cap.desc.replace(/[（(]敬请期待[)）]/g, '').trim()

const faqExamples = [
  {
    q: '泰山的封禅文化说明了什么？',
    a: '封禅是古代帝王祭祀天地的礼仪，体现了“君权天授”的政治理念与古人对天地自然的敬畏……',
    author: '山东大学 · 李同学',
  },
  {
    q: '山东的海洋文化有哪些特色？',
    a: '山东依海而生，形成了独特的海洋文化，涵盖渔港民俗、海神信仰、渔家技艺与海上丝路记忆……',
    author: '青岛二中 · 王同学',
  },
  {
    q: '如何用短视频介绍家乡的非遗？',
    a: '可以从技艺展示、传承人访谈、生活场景三个角度切入，用一条主线串联起手艺的过去与现在……',
    author: '临沂四中 · 张同学',
  },
]
// 问答作者头像底色循环（墨青 / 青绿 / 赭石）
const faqTones = [
  'linear-gradient(145deg, #4d88ae, #1a4563)',
  'linear-gradient(145deg, #4aa694, #2a6f62)',
  'linear-gradient(145deg, #d9b177, #8f6733)',
]
const faqSurname = (author: string) => author.split('·').pop()?.trim().charAt(0) ?? ''

const knowledgeCards = [
  { title: '山东非物质文化遗产', count: '132 个条目', key: 'festival' },
  { title: '齐鲁建筑文化', count: '89 个条目', key: 'street' },
  { title: '山东民间艺术', count: '76 个条目', key: 'dialect' },
]
const learningSupports = [
  { icon: 'doc', title: '资料整理', desc: '自动生成学习笔记' },
  { icon: 'edit', title: '论文辅助', desc: '提供资料与引用建议' },
  { icon: 'share', title: '思维导图', desc: '梳理知识结构' },
  { icon: 'chat', title: '多语言解读', desc: '让齐鲁文化走向世界' },
]

onMounted(async () => {
  try {
    const [groupResp, capResp, entryPage] = await Promise.all([
      getSuggestedQuestions(),
      getAiCapabilities(),
      listEntries({ page: 1, pageSize: 8, order: 'hot' }),
    ])
    groups.value = groupResp
    capabilities.value = capResp
    entries.value = entryPage.items
    // 会话列表需登录；匿名访问后端 401，直接跳过
    if (authStore.isLoggedIn) {
      await aiStore.refreshConversations()
    }
  } finally {
    pageLoading.value = false
  }
})

async function ask(content?: string) {
  const text = (content ?? input.value).trim()
  if (!text) return
  input.value = ''
  await aiStore.ask(text)
  if (authStore.isLoggedIn) await aiStore.refreshConversations()
  await nextTick()
  threadRef.value?.scrollTo({ top: threadRef.value.scrollHeight, behavior: 'smooth' })
}

// 欢迎语之外的助手消息才显示操作按钮（匿名回复 id 为 0 但非首条，仍可重新回答/复制引用）
function canAct(m: AiMessage) {
  return m.role === 'assistant' && messages.value.indexOf(m) > 0
}

async function onRegenerate() {
  await aiStore.regenerate()
  if (authStore.isLoggedIn) await aiStore.refreshConversations()
  await nextTick()
  threadRef.value?.scrollTo({ top: threadRef.value.scrollHeight, behavior: 'smooth' })
}

async function copyCitations(m: AiMessage) {
  if (!m.citations?.length) {
    common.showToast('该回答暂无引用条目', 'info')
    return
  }
  const text = m.citations.map((c) => `《${c.title}》（${c.regionName}）`).join('；')
  try {
    await navigator.clipboard.writeText(`参考条目：${text}`)
    common.showToast('引用已复制到剪贴板', 'success')
  } catch {
    common.showToast('复制失败，请手动选择引用文本', 'error')
  }
}

async function openConv(id: number) {
  if (id === conversationId.value) return
  await aiStore.openConversation(id)
  await nextTick()
  threadRef.value?.scrollTo({ top: threadRef.value.scrollHeight, behavior: 'smooth' })
}

async function removeConv(id: number) {
  await aiStore.removeConversation(id)
}

function formatConvTime(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function shuffleGroup() {
  groupIndex.value = (groupIndex.value + 1) % Math.max(groups.value.length, 1)
}
</script>

<template>
  <div class="ai-view">
    <PageHero
      title="齐鲁拾遗 · AI 助手"
      subtitle="对话齐鲁，问见山河"
      sub="用人工智能，激活齐鲁大地的文化记忆"
    />

    <section class="container ai-wrap">
      <!-- 五大能力卡 -->
      <div class="ai-caps" aria-label="AI 核心能力">
        <template v-if="pageLoading">
          <div v-for="i in 5" :key="`cap-skel-${i}`" class="ai-cap ai-cap--skeleton">
            <InkSkeleton width="46px" height="46px" radius="14px" />
            <span class="ai-cap__text">
              <InkSkeleton width="64%" height="15px" />
              <InkSkeleton width="88%" height="13px" />
            </span>
          </div>
        </template>
        <p v-else-if="!capabilities.length" class="ai-empty-line ai-empty-line--caps">暂无数据</p>
        <div
          v-for="cap in capabilities"
          :key="cap.key"
          class="ai-cap ink-fade-in"
          :class="{ 'ai-cap--soon': capSoon(cap) }"
        >
          <span class="ai-cap__icon" :class="`ai-cap__icon--${capTone(cap)}`">
            <InkIcon :name="cap.icon" :size="23" />
          </span>
          <span class="ai-cap__text">
            <span class="ai-cap__name">
              {{ cap.title }}<em v-if="capSoon(cap)" class="ai-cap__soon">敬请期待</em>
            </span>
            <span class="ai-cap__desc">{{ capDesc(cap) }}</span>
          </span>
        </div>
      </div>

      <div class="ai-shell">
        <!-- 左：提问建议 -->
        <aside class="panel ai-side">
          <div class="panel__head ai-side__head">
            <span class="panel__icon"><InkIcon name="spark" :size="18" /></span>
            <h2>你可以这样问我</h2>
            <button class="ai-side__swap" type="button" @click="shuffleGroup">
              <InkIcon name="refresh" :size="14" />换一换
            </button>
          </div>
          <div class="seg-tabs seg-tabs--sm ai-side__tabs">
            <template v-if="pageLoading">
              <InkSkeleton v-for="i in 4" :key="`tab-skel-${i}`" width="72px" height="30px" radius="999px" />
            </template>
            <button
              v-for="(g, i) in groups"
              :key="g.group"
              type="button"
              :class="{ 'is-active': i === groupIndex }"
              @click="groupIndex = i"
            >
              {{ g.group }}
            </button>
          </div>
          <ul class="suggest-list">
            <template v-if="pageLoading">
              <li v-for="i in 5" :key="`q-skel-${i}`" class="suggest-list--skeleton">
                <InkSkeleton width="32px" height="32px" radius="10px" />
                <InkSkeleton height="14px" :width="i % 2 ? '78%' : '62%'" />
              </li>
            </template>
            <li v-for="q in currentGroup?.questions ?? []" :key="q" class="ink-fade-in">
              <button type="button" @click="ask(q)">
                <span class="s-icon"><InkIcon name="chat" :size="16" /></span>
                <span class="s-text">{{ q }}</span>
                <span class="s-arrow"><InkIcon name="arrowRight" :size="14" /></span>
              </button>
            </li>
            <li v-if="!pageLoading && !(currentGroup?.questions ?? []).length" class="ai-empty-line ai-empty-line--questions">暂无推荐问题</li>
          </ul>
          <div class="suggest-tip">
            <p>不确定问什么？</p>
            <p>试试用一句话聊聊你的兴趣～</p>
          </div>

          <div v-if="conversations.length" class="ai-side__history">
            <h2><InkIcon name="layers" :size="15" /> 历史会话</h2>
            <button
              v-for="c in conversations"
              :key="c.id"
              class="history-row"
              :class="{ 'is-active': c.id === conversationId }"
              @click="openConv(c.id)"
            >
              <span class="history-row__title">{{ c.title || '未命名会话' }}</span>
              <span class="history-row__meta">{{ formatConvTime(c.updatedAt) }} · {{ c.messageCount }} 条</span>
              <span
                class="history-row__del"
                role="button"
                aria-label="删除会话"
                @click.stop="removeConv(c.id)"
              ><InkIcon name="close" :size="12" /></span>
            </button>
          </div>
        </aside>

        <!-- 中：对话区 -->
        <section class="panel ai-chat">
          <div ref="threadRef" class="chat-thread" aria-live="polite">
            <!-- 欢迎语与匿名临时消息 id 均为 0，key 补 role+序号避免重复 -->
            <div v-for="(m, i) in messages" :key="`${m.role}-${m.id}-${i}`" class="msg" :class="`msg--${m.role}`">
              <span v-if="m.role === 'assistant'" class="msg__avatar msg__avatar--ai">
                <img :src="robotMascot" alt="AI 助手" loading="lazy" />
              </span>
              <div class="msg__bubble">
                <div v-if="m.role === 'assistant'" class="ai-bubble">
                  <p class="ai-bubble__text">{{ m.content }}</p>
                  <div v-if="m.citations?.length" class="chat-refs">
                    <span class="chat-refs__label">参考条目：</span>
                    <RouterLink
                      v-for="c in m.citations"
                      :key="c.entryId"
                      :to="`/entries/${c.entryId}`"
                    >
                      《{{ c.title }}》 · {{ c.regionName }}
                    </RouterLink>
                  </div>
                  <div v-if="canAct(m)" class="chat-actions">
                    <button
                      class="chat-act"
                      :class="{ 'is-on': m.feedback === 'up' }"
                      type="button"
                      title="有用"
                      aria-label="有用"
                      @click="aiStore.setFeedback(m, 'up')"
                    >
                      <InkIcon name="heart" :size="17" />
                    </button>
                    <button
                      class="chat-act"
                      type="button"
                      title="重新回答"
                      aria-label="重新回答"
                      :disabled="sending"
                      @click="onRegenerate"
                    >
                      <InkIcon name="refresh" :size="17" />
                    </button>
                    <button
                      class="chat-act"
                      type="button"
                      title="复制引用"
                      aria-label="复制引用"
                      @click="copyCitations(m)"
                    >
                      <InkIcon name="quote" :size="17" />
                    </button>
                  </div>
                </div>
                <p v-else class="msg__text">{{ m.content }}</p>
              </div>
              <span v-if="m.role === 'user'" class="msg__avatar msg__avatar--user">拾</span>
            </div>
            <div v-if="sending" class="msg msg--assistant msg--typing">
              <span class="msg__avatar msg__avatar--ai"><img :src="robotMascot" alt="AI 助手" /></span>
              <div class="msg__bubble">
                <div class="ai-bubble">
                  <span class="typing-dot" /><span class="typing-dot" /><span class="typing-dot" />
                </div>
              </div>
            </div>
          </div>

          <div class="chat-input">
            <!-- 透传的 keydown 落在根节点，textarea 的按键事件会冒泡上来 -->
            <InkInput
              v-model="input"
              type="textarea"
              :rows="2"
              placeholder="向齐鲁 AI 助手提问…（Enter 发送，Shift + Enter 换行）"
              @keydown.enter.exact.prevent="ask()"
            />
            <div class="chat-input__bar">
              <InkButton class="chat-send" :disabled="sending || !input.trim()" @click="ask()">
                <InkIcon name="send" :size="16" /> 发送
              </InkButton>
            </div>
          </div>
          <div class="chat-modes">
            <span class="mode-chip mode-chip--muted"><InkIcon name="image" :size="15" />以图搜图（二期上线）</span>
            <button class="mode-chip mode-chip--clear" type="button" @click="aiStore.clear()">
              <InkIcon name="close" :size="13" />清空对话
            </button>
          </div>
        </section>

        <!-- 右：来源 / 相关 / 路线 / 探索 -->
        <aside class="ai-right">
          <section class="panel">
            <div class="seg-tabs seg-tabs--sm ai-right__tabs">
              <button
                v-for="t in railTabs"
                :key="t.key"
                type="button"
                :class="{ 'is-active': railTab === t.key }"
                @click="railTab = t.key"
              >
                {{ t.label }}
              </button>
            </div>

            <div v-if="railTab === 'citation'">
              <div class="source-head">
                <span>共 {{ lastCitations.length || 6 }} 条参考来源</span>
              </div>
              <div v-if="lastCitations.length" class="source-list">
                <RouterLink
                  v-for="(c, i) in lastCitations"
                  :key="c.entryId"
                  :to="`/entries/${c.entryId}`"
                  class="source-item"
                >
                  <span class="source-item__no">{{ i + 1 }}</span>
                  <span class="source-item__main">
                    <span class="source-item__title">《{{ c.title }}》</span>
                    <span class="source-item__meta">齐鲁拾遗条目库 · {{ c.regionName }}</span>
                  </span>
                  <span class="source-item__tag" :class="`source-item__tag--${kindTones[i % 3]}`">
                    {{ citationKinds[i % 3] }}
                  </span>
                </RouterLink>
              </div>
              <p v-else class="empty-hint">开始提问后，这里会列出回答引用的资料来源</p>
            </div>

            <div v-else-if="railTab === 'related'" class="side-simple-list">
              <RouterLink v-for="e in entries.slice(0, 5)" :key="e.id" :to="`/entries/${e.id}`">
                <InkIcon name="layers" :size="16" />
                <span><b>{{ e.title }}</b><span class="muted">{{ e.categoryLabel }} · {{ e.regionName }}</span></span>
              </RouterLink>
            </div>

            <div v-else-if="railTab === 'route'" class="side-simple-list">
              <RouterLink to="/map">
                <InkIcon name="map" :size="16" />
                <span><b>泉涌济南 · 城市文化研学之旅</b><span class="muted">1天 · 5个打卡点 · 适合中小学</span></span>
              </RouterLink>
            </div>

            <div v-else class="side-simple-list">
              <RouterLink v-for="c in exploreChips" :key="c" :to="`/search?q=${encodeURIComponent(c)}`">
                <InkIcon name="compass" :size="16" />
                <span><b>{{ c }}</b><span class="muted">延伸探索 · 点击进入搜索</span></span>
              </RouterLink>
            </div>
          </section>

          <section class="panel">
            <div class="panel__head">
              <span class="panel__icon panel__icon--jade"><InkIcon name="layers" :size="18" /></span>
              <h2>相关文化条目</h2>
              <RouterLink class="panel__more" to="/entries">查看更多 <InkIcon name="arrowRight" :size="15" /></RouterLink>
            </div>
            <div class="related-grid">
              <RouterLink v-for="e in entries.slice(0, 5)" :key="e.id" :to="`/entries/${e.id}`" :title="e.title">
                <div class="related-grid__media">
                  <CategoryCover :category-key="e.categoryKey" :show-glyph="false" />
                </div>
                <b>{{ e.title }}</b>
              </RouterLink>
            </div>
          </section>

          <section class="panel">
            <div class="panel__head">
              <span class="panel__icon panel__icon--ochre"><InkIcon name="map" :size="18" /></span>
              <h2>推荐研学路线</h2>
              <RouterLink class="panel__more" to="/map">查看更多 <InkIcon name="arrowRight" :size="15" /></RouterLink>
            </div>
            <article class="route-card">
              <div class="route-card__media">
                <img :src="springBaotu" alt="泉涌济南 · 城市文化研学之旅" loading="lazy" />
              </div>
              <div class="route-card__body">
                <h3>泉涌济南 · 城市文化研学之旅</h3>
                <div class="route-card__tags">
                  <span>历史文化</span><span>自然景观</span><span>非遗体验</span>
                </div>
                <div class="route-card__meta">
                  <span><InkIcon name="clock" :size="13" />1天</span>
                  <span><InkIcon name="mapPin" :size="13" />5个打卡点</span>
                  <span><InkIcon name="users" :size="13" />适合中小学</span>
                </div>
                <RouterLink to="/map" class="route-card__link">
                  在地图中查看路线 <InkIcon name="arrowRight" :size="13" />
                </RouterLink>
              </div>
            </article>
          </section>
        </aside>
      </div>

      <!-- 底部三栏 -->
      <div class="ai-bottom">
        <section class="panel">
          <div class="panel__head">
            <span class="panel__icon"><InkIcon name="chat" :size="18" /></span>
            <h2>学生问答示例</h2>
          </div>
          <div class="qa-grid">
            <article v-for="(f, i) in faqExamples" :key="f.q" class="qa-card">
              <p class="qa-card__q"><InkIcon name="search" :size="16" /><span>{{ f.q }}</span></p>
              <p class="qa-card__a">{{ f.a }}</p>
              <p class="qa-card__author">
                <span class="qa-card__avatar" :style="{ background: faqTones[i % faqTones.length] }">
                  {{ faqSurname(f.author) }}
                </span>
                @{{ f.author }}
              </p>
            </article>
          </div>
        </section>

        <section class="panel">
          <div class="panel__head">
            <span class="panel__icon panel__icon--jade"><InkIcon name="layers" :size="18" /></span>
            <h2>知识卡片推荐</h2>
            <RouterLink class="panel__more" to="/entries">更多 <InkIcon name="arrowRight" :size="15" /></RouterLink>
          </div>
          <div class="know-grid">
            <RouterLink
              v-for="k in knowledgeCards"
              :key="k.title"
              :to="`/entries?categoryKey=${k.key}`"
              class="know-card"
            >
              <div class="know-card__media">
                <CategoryCover :category-key="k.key" :show-glyph="false" />
              </div>
              <span class="know-card__body">
                <span class="know-card__title">{{ k.title }}</span>
                <span class="know-card__count">{{ k.count }}</span>
              </span>
            </RouterLink>
          </div>
        </section>

        <section class="panel">
          <div class="panel__head">
            <span class="panel__icon panel__icon--ochre"><InkIcon name="bell" :size="18" /></span>
            <h2>AI学习支持</h2>
          </div>
          <div class="support-grid">
            <div v-for="s in learningSupports" :key="s.title" class="support-tile">
              <span class="support-tile__icon"><InkIcon :name="s.icon" :size="21" /></span>
              <b>{{ s.title }}</b>
              <small>{{ s.desc }}</small>
            </div>
          </div>
        </section>
      </div>
    </section>

    <!-- 右侧竖排装饰文案（≥1536px 可见，移动端隐藏） -->
    <p class="ai-vertical" aria-hidden="true">
      让文化被更多人看见<br />让齐鲁的故事<br />走向未来
      <span class="ai-vertical__seal">拾遗</span>
    </p>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 对齐静态高保真版 ai.css + components.css（panel / seg-tabs--sm）
.ai-view {
  position: relative;
}
.ai-wrap {
  padding-bottom: 64px;
}

// ---------- 内容面板（components.css .panel） ----------
.panel {
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 22px 24px;
  min-width: 0;
}
.panel__head {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;

  h2 {
    font-size: 18px;
    font-weight: 800;
    color: $color-ink-900;
  }
}
.panel__icon {
  width: 32px;
  height: 32px;
  border-radius: $radius-base;
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
  flex: none;

  &--jade {
    background: linear-gradient(145deg, $color-jade-400, $color-jade-600);
  }
  &--ochre {
    background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700);
  }
}
.panel__more {
  margin-left: auto;
  font-size: 13px;
  color: $color-primary-600;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  &:hover {
    text-decoration: underline;
  }
}

// ---------- 分段 Tab 小号胶囊（ai.css .seg-tabs--sm） ----------
.seg-tabs--sm {
  display: flex;
  gap: 2px;

  button {
    padding: 6px 12px;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    border-radius: $radius-pill;
    color: $color-ink-500;
    transition: color $transition-base, background-color $transition-base;

    &.is-active {
      background: $color-primary-50;
      color: $color-primary-700;
      font-weight: 800;
    }
  }
}

// ---------- 五大能力卡 ----------
.ai-caps {
  position: relative;
  z-index: 3;
  margin-top: -38px;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
}

// 接口无数据时的轻量空态行（能力卡网格 / 建议问题列表共用）
// min-height 对齐有数据时的高度：能力卡 = 46px 图标 + 18px×2 内边距 ≈ 82px；建议列表 = 5×(32+9×2) + 4×4 ≈ 266px
.ai-empty-line {
  padding: 14px 0;
  text-align: center;
  font-size: 13px;
  color: $color-ink-400;
  letter-spacing: 0.06em;

  .suggest-list & { list-style: none; }

  &--caps {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 82px;
  }

  &--questions {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 266px;
  }
}
.ai-cap--skeleton {
  cursor: default;
  pointer-events: none;

  &:hover {
    transform: none;
    box-shadow: $shadow-sm;
  }

  .ai-cap__text {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
  }
}

.ai-cap {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 15px;
  background: rgba(255, 254, 251, 0.96);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  cursor: pointer;
  transition: transform $transition-base, box-shadow $transition-base;

  &:hover {
    transform: translateY(-3px);
    box-shadow: $shadow-base;
  }

  // 文本容器块化 + 可收缩，避免标题与描述同排叠压
  &__text {
    display: block;
    min-width: 0;
    flex: 1;
  }
  &__icon {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    color: #fff;
    flex: none;

    &--primary {
      background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
    }
    &--jade {
      background: linear-gradient(145deg, $color-jade-400, $color-jade-600);
    }
    &--muted {
      background: linear-gradient(145deg, #9aa9b2, #6d7f88);
    }
  }
  &__name {
    display: block;
    font-size: 15.5px;
    font-weight: 800;
    color: $color-ink-900;
    line-height: 1.35;
  }
  &__desc {
    display: block;
    margin-top: 4px;
    font-size: 12.5px;
    color: $color-ink-500;
    line-height: 1.55;
  }
  &__soon {
    display: inline-block;
    margin-top: 5px;
    padding: 1px 8px;
    border-radius: $radius-pill;
    font-size: 11px;
    font-weight: 700;
    font-style: normal;
    color: $color-ink-500;
    background: rgba(122, 137, 145, 0.14);
  }
  &--soon {
    background: rgba(255, 254, 251, 0.78);
  }
}

// ---------- 三栏外壳 ----------
.ai-shell {
  display: grid;
  grid-template-columns: 292px minmax(0, 1fr) 312px;
  gap: 18px;
  // 三栏等高拉伸：左栏与右栏底边对齐，多余空间由各栏内部吸收
  align-items: stretch;
  margin-top: 20px;

  > * {
    min-width: 0;
  }
}

// ---------- 左栏：提问建议 ----------
.ai-side {
  padding: 18px 16px;
  // 等高拉伸后转为纵向 flex，让建议列表吸收多余高度
  display: flex;
  flex-direction: column;
}
.ai-side__head {
  margin-bottom: 12px;

  .panel__icon {
    width: 30px;
    height: 30px;
    background: linear-gradient(145deg, $color-ochre-500, $color-ochre-700);
  }
  h2 {
    font-size: 16.5px;
  }
}
.ai-side__swap {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12.5px;
  color: $color-primary-600;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
  }
}
.ai-side__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 12px;
}

.suggest-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;

  li.suggest-list--skeleton {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 10px;
    cursor: default;
  }

  li button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 10px;
    border-radius: $radius-base;
    font-size: 13px;
    color: $color-ink-700;
    text-align: left;
    line-height: 1.45;
    transition: background-color $transition-base;

    &:hover {
      background: $color-primary-50;
      color: $color-primary-700;
    }
  }
  .s-icon {
    flex: none;
    color: $color-primary-500;
    display: inline-flex;
  }
  .s-text {
    flex: 1;
    min-width: 0;
    @include ellipsis-multi(2);
  }
  .s-arrow {
    flex: none;
    color: $color-ink-400;
    display: inline-flex;
  }
}
.suggest-tip {
  margin-top: 14px;
  padding: 15px 14px 17px;
  border-radius: $radius-lg;
  color: $color-primary-800;
  font-family: $font-brush;
  font-size: 15px;
  line-height: 1.85;
  letter-spacing: 0.04em;
  background:
    linear-gradient(160deg, rgba(214, 229, 239, 0.85), rgba(237, 247, 244, 0.7)),
    radial-gradient(120px 60px at 85% 15%, rgba(125, 170, 200, 0.35), transparent 70%);
}

// 历史会话（Vue 独有功能，沿用左栏列表语言）
.ai-side__history {
  margin-top: 14px;
  border-top: 1px dashed rgba(28, 43, 51, 0.14);
  padding-top: 12px;

  h2 {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 800;
    color: $color-ink-900;
    margin-bottom: 8px;
  }
}
.history-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 8px;
  width: 100%;
  padding: 8px 10px;
  border-radius: $radius-base;
  text-align: left;
  transition: background-color $transition-base;

  &:hover {
    background: $color-primary-50;
    .history-row__del {
      opacity: 1;
    }
  }
  &.is-active {
    background: $color-primary-50;
    .history-row__title {
      color: $color-primary-700;
    }
  }
  &__title {
    grid-column: 1;
    font-size: 13px;
    color: $color-ink-800;
    @include ellipsis;
  }
  &__meta {
    grid-column: 1;
    font-size: 11px;
    color: $color-ink-400;
  }
  &__del {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: center;
    display: inline-flex;
    padding: 4px;
    border-radius: 50%;
    color: $color-ink-400;
    opacity: 0;
    transition: opacity $transition-base, color $transition-base;
    &:hover {
      color: $color-cinnabar-600;
      background: $color-primary-100;
    }
  }
}

// ---------- 中栏：对话区 ----------
.ai-chat {
  padding: 22px 24px 18px;
  // 等高拉伸后转为纵向 flex，对话流占满剩余高度、输入区贴底
  display: flex;
  flex-direction: column;
}
.chat-thread {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
  // 保留 Vue 既有滚动行为：ask/openConv 后 scrollTo 底部
  max-height: 620px;
  overflow-y: auto;
  @include slim-scroll;
}
.msg {
  display: flex;
  gap: 10px;

  &--user {
    flex-direction: row-reverse;
  }
}
.msg__avatar {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #fff;
  flex: none;

  &--ai {
    background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
    img {
      width: 100%;
      height: 100%;
      border-radius: inherit;
      object-fit: cover;
      display: block;
    }
  }
  &--user {
    background: linear-gradient(145deg, $color-jade-400, $color-jade-600);
    font-size: 15px;
    font-weight: 700;
  }
}
.msg__bubble {
  min-width: 0;
  flex: 1;
}
.msg--user .msg__bubble {
  flex: 0 1 auto;
  max-width: 80%;
}
.msg--user .msg__text {
  background: linear-gradient(145deg, $color-primary-100, #dceaf4);
  border: 1px solid rgba(47, 109, 150, 0.16);
  color: $color-ink-800;
  border-radius: 14px 14px 4px 14px;
  padding: 11px 15px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.65;
  white-space: pre-line;
}
.ai-bubble {
  background: $color-card;
  border: $border-light;
  border-radius: 4px 14px 14px 14px;
  padding: 16px 18px;
  box-shadow: $shadow-xs;

  &__text {
    font-size: 14px;
    color: $color-ink-700;
    line-height: 1.85;
    white-space: pre-line;
  }
}

// 引用来源
.chat-refs {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed rgba(28, 43, 51, 0.14);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  &__label {
    font-size: 12.5px;
    color: $color-ink-500;
    flex: none;
  }
  a {
    padding: 4px 11px;
    border-radius: $radius-pill;
    font-size: 12.5px;
    color: $color-primary-700;
    background: $color-primary-50;
    border: 1px solid rgba(31, 85, 122, 0.18);
    &:hover {
      background: $color-primary-100;
    }
  }
}
.chat-actions {
  margin-top: 10px;
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}
.chat-act {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: $color-ink-500;
  transition: background-color $transition-base, color $transition-base;
  &:hover {
    background: $color-primary-50;
    color: $color-primary-700;
  }
  &.is-on {
    background: $color-primary-50;
    color: $color-primary-700;
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

// 打字指示
.msg--typing .ai-bubble {
  display: flex;
  gap: 5px;
  padding: 16px 18px;
}
.typing-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: $color-primary-300;
  animation: ql-blink 1.2s infinite ease-in-out;
  &:nth-child(2) {
    animation-delay: 0.2s;
  }
  &:nth-child(3) {
    animation-delay: 0.4s;
  }
}
@keyframes ql-blink {
  0%, 80%, 100% { opacity: 0.25; }
  40% { opacity: 1; }
}

// 输入区
.chat-input {
  margin-top: 18px;
  border: 1.5px solid rgba(31, 85, 122, 0.22);
  border-radius: $radius-lg;
  background: #fff;
  transition: border-color $transition-base, box-shadow $transition-base;
  &:focus-within {
    border-color: $color-primary-400;
    box-shadow: $shadow-ink;
  }

  // InkInput 去壳：只保留 textarea，外观交给 chat-input
  :deep(.ink-input) {
    display: block;
    background: transparent;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  :deep(.ink-input__textarea) {
    display: block;
    width: 100%;
    padding: 13px 16px 6px;
    min-height: 0;
    resize: none;
    font-size: 14px;
    line-height: 1.6;
    color: $color-ink-800;
  }
}
.chat-input__bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px 10px;
}
.chat-tool {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: $color-ink-500;
  transition: background-color $transition-base, color $transition-base;
  &:hover {
    background: $color-primary-50;
    color: $color-primary-700;
  }
}
// chat-send 类透传落在 InkButton 根节点（与 ink-btn 同元素），须用复合选择器覆盖内边距
.chat-send {
  margin-left: auto;
}
:deep(.ink-btn.chat-send) {
  padding: 8px 24px;
}
.chat-modes {
  margin-top: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.mode-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: $radius-pill;
  border: 1px solid rgba(31, 85, 122, 0.2);
  background: #fff;
  font-size: 12.5px;
  color: $color-ink-500;
  transition: all $transition-base;

  &.is-on {
    color: $color-primary-700;
    background: $color-primary-50;
    border-color: rgba(31, 85, 122, 0.3);
    font-weight: 700;
  }
  &--muted {
    color: $color-ink-400;
    border-style: dashed;
  }
  &--clear {
    margin-left: auto;
    color: $color-ink-400;
    border-style: dashed;
    &:hover {
      color: $color-cinnabar-600;
      border-color: rgba(200, 64, 47, 0.35);
      background: $color-cinnabar-50;
    }
  }
}

// ---------- 右栏 ----------
.ai-right {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.ai-right__tabs {
  display: flex;
  gap: 2px;
  margin-bottom: 14px;
  overflow-x: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
  &.seg-tabs--sm button {
    padding: 5px 8px;
    font-size: 12.5px;
  }
}

// 来源引用
.source-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  font-size: 13px;
  color: $color-ink-500;
}
.source-list {
  display: flex;
  flex-direction: column;
}
.source-item {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 11px 4px;
  border-bottom: 1px dashed rgba(28, 43, 51, 0.1);
  &:last-child {
    border-bottom: 0;
  }

  &__no {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    flex: none;
    background: $color-primary-50;
    color: $color-primary-700;
    font-size: 12.5px;
    font-weight: 800;
  }
  &__main {
    flex: 1;
    min-width: 0;
  }
  &__title {
    display: block;
    font-size: 13.5px;
    font-weight: 800;
    color: $color-ink-900;
    line-height: 1.4;
  }
  &__meta {
    display: block;
    margin-top: 3px;
    font-size: 12px;
    color: $color-ink-500;
  }
  &__tag {
    flex: none;
    align-self: center;
    padding: 3px 9px;
    border-radius: $radius-pill;
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;

    &--primary {
      color: $color-primary-700;
      background: $color-primary-50;
    }
    &--ochre {
      color: $color-ochre-700;
      background: $color-ochre-50;
    }
    &--jade {
      color: $color-jade-700;
      background: $color-jade-50;
    }
  }
}

// 右栏 Tab 通用列表
.side-simple-list {
  display: flex;
  flex-direction: column;
  gap: 10px;

  a {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 9px 10px;
    border-radius: $radius-base;
    background: $color-primary-50;
    font-size: 13px;
    color: $color-ink-800;
    transition: background-color $transition-base;
    &:hover {
      background: $color-primary-100;
    }
  }
  b {
    display: block;
  }
  .muted {
    display: block;
    margin-top: 2px;
    font-size: 11.5px;
    color: $color-ink-500;
  }
  svg {
    width: 16px;
    height: 16px;
    flex: none;
    color: $color-primary-600;
  }
}

// 相关文化条目
.related-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;

  a {
    display: block;
    min-width: 0;
  }
  &__media {
    display: block;
    aspect-ratio: 1 / 1;
    border-radius: $radius-base;
    border: $border-light;
    overflow: hidden;

    :deep(.cat-cover) {
      height: 100%;
    }
  }
  b {
    display: block;
    margin-top: 5px;
    font-size: 11.5px;
    font-weight: 600;
    color: $color-ink-700;
    text-align: center;
    @include ellipsis;
  }
}

// 研学路线卡
.route-card {
  display: flex;
  gap: 12px;
  border: $border-light;
  border-radius: $radius-base;
  overflow: hidden;
  background: #fff;
  transition: box-shadow $transition-base, transform $transition-base;
  &:hover {
    box-shadow: $shadow-sm;
    transform: translateY(-2px);
  }

  &__media {
    flex: none;
    width: 112px;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }
  &__body {
    padding: 10px 10px 10px 0;
    min-width: 0;

    h3 {
      font-size: 14px;
      font-weight: 800;
      color: $color-ink-900;
      line-height: 1.4;
      @include ellipsis-multi(2);
    }
  }
  &__tags {
    margin-top: 7px;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    span {
      padding: 2px 8px;
      border-radius: $radius-pill;
      font-size: 11px;
      font-weight: 600;
      color: $color-jade-700;
      background: $color-jade-50;
    }
  }
  &__meta {
    margin-top: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      color: $color-ink-500;
      white-space: nowrap;
    }
  }
  &__link {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-top: 8px;
    font-size: 12px;
    color: $color-primary-600;
    &:hover {
      text-decoration: underline;
    }
  }
}

// ---------- 底部三栏 ----------
.ai-bottom {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-top: 20px;

  > .panel {
    min-width: 0;
  }
}

// 学生问答示例
.qa-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.qa-card {
  display: block;
  padding: 12px 13px;
  border-radius: $radius-base;
  background: $color-primary-50;
  transition: background-color $transition-base;
  &:hover {
    background: $color-primary-100;
  }

  &__q {
    display: flex;
    gap: 7px;
    font-size: 13.5px;
    font-weight: 800;
    color: $color-ink-900;
    line-height: 1.5;
    svg {
      flex: none;
      margin-top: 2px;
      color: $color-primary-600;
    }
  }
  &__a {
    margin-top: 6px;
    padding-left: 23px;
    font-size: 12.5px;
    color: $color-ink-600;
    line-height: 1.65;
    @include ellipsis-multi(2);
  }
  &__author {
    margin-top: 8px;
    padding-left: 23px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: $color-ink-500;
  }
  &__avatar {
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    color: #fff;
    flex: none;
  }
}

// 知识卡片
.know-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.know-card {
  display: block;
  border: $border-light;
  border-radius: $radius-base;
  overflow: hidden;
  background: #fff;
  transition: transform $transition-base, box-shadow $transition-base;
  &:hover {
    transform: translateY(-2px);
    box-shadow: $shadow-sm;
  }

  &__media {
    display: block;
    aspect-ratio: 4 / 3;
    overflow: hidden;

    :deep(.cat-cover) {
      height: 100%;
    }
  }
  &__body {
    display: block;
    padding: 8px 9px 10px;
  }
  &__title {
    display: -webkit-box;
    font-size: 12.5px;
    font-weight: 800;
    color: $color-ink-900;
    line-height: 1.4;
    min-height: 2.8em;
    @include ellipsis-multi(2);
  }
  &__count {
    display: block;
    margin-top: 4px;
    font-size: 11.5px;
    color: $color-primary-600;
    font-weight: 700;
  }
}

// AI 学习支持
.support-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.support-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 7px;
  padding: 16px 10px;
  border-radius: $radius-base;
  background: $color-primary-50;
  transition: background-color $transition-base;
  &:hover {
    background: $color-primary-100;
  }

  &__icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
  }
  b {
    font-size: 13.5px;
    color: $color-ink-900;
  }
  small {
    font-size: 11.5px;
    color: $color-ink-500;
    line-height: 1.4;
  }
}

.empty-hint {
  padding: 32px 0;
  font-size: 13px;
  color: $color-ink-400;
  text-align: center;
  line-height: 1.8;
}

// ---------- 右侧竖排装饰（≥1536px 落入容器外侧留白带） ----------
.ai-vertical {
  display: none;
}
.ai-vertical__seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #d4503f, $color-cinnabar-600);
  color: #fff7f0;
  font-family: $font-brush;
  border-radius: 5px;
  box-shadow: inset 0 0 0 1.5px rgba(255, 240, 235, 0.55), 0 2px 6px rgba(169, 50, 38, 0.35);
  line-height: 1.05;
  text-align: center;
  writing-mode: vertical-rl;
  width: 22px;
  height: 32px;
  margin-top: 8px;
  font-size: 12px;
}
@media (min-width: 1536px) {
  .ai-vertical {
    display: block;
    position: absolute;
    right: 12px;
    top: 56%;
    z-index: 2;
    writing-mode: vertical-rl;
    font-family: $font-brush;
    font-size: 17px;
    line-height: 1.85;
    letter-spacing: 0.14em;
    color: rgba(44, 62, 72, 0.72);
    pointer-events: none;

    br {
      display: none;
    }
  }
}
@media (min-width: 1720px) {
  .ai-vertical {
    right: 26px;
    top: 58%;
    font-size: 20px;
    line-height: 1.9;
    letter-spacing: 0.18em;

    br {
      display: inline;
    }
  }
  .ai-vertical__seal {
    width: 24px;
    height: 34px;
    font-size: 13px;
  }
}

// ================================================================
// 响应式（断点对齐 ai.css：1280 / 1180 / 860）
// ================================================================
@media (max-width: 1280px) {
  .ai-shell {
    grid-template-columns: 240px minmax(0, 1fr);
  }
  .ai-right {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 18px;
  }
}

@include respond-to(laptop) {
  .ai-caps {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .ai-bottom {
    grid-template-columns: 1fr;
  }
}

@include respond-to(tablet) {
  // 命名 Hero 移动端收窄（ai.css .hero--titled；PageHero 为共享组件，此处深层覆盖）
  .ai-view {
    :deep(.page-hero__title) {
      font-size: 28px;
      gap: 7px;
      flex-wrap: wrap;
    }
    :deep(.page-hero__seal) {
      width: 24px;
      height: 24px;
      font-size: 13px;
      margin-top: 3px;
    }
    :deep(.page-hero__sep) {
      font-size: 0.42em;
    }
  }

  // 能力卡横滑
  .ai-caps {
    margin-top: -26px;
    display: flex;
    gap: 12px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    padding-bottom: 6px;
  }
  .ai-cap {
    flex: 0 0 74%;
    min-width: 0;
    scroll-snap-align: start;
  }

  // 三栏纵排：强制 100% 收束，防 min-content 顶开
  .ai-shell {
    display: flex;
    flex-direction: column;
    gap: 16px;

    > * {
      min-width: 0;
      width: 100%;
      max-width: 100%;
    }
  }
  .ai-side {
    order: 1;
  }
  .ai-chat {
    order: 2;
    padding: 16px;
  }
  .ai-right {
    order: 3;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .ai-right .panel,
  .ai-bottom .panel {
    padding: 16px;
  }

  // 对话流内部 min-width 全链归零
  .chat-thread,
  .msg,
  .msg__bubble,
  .ai-bubble {
    min-width: 0;
  }
  .msg--user .msg__bubble {
    max-width: 88%;
  }

  .suggest-list {
    flex-direction: row;
    overflow-x: auto;
    gap: 8px;
    padding-bottom: 4px;
    min-width: 0;
    max-width: 100%;

    li {
      flex: 0 0 78%;
      min-width: 0;
    }
    li button {
      border: 1px solid rgba(31, 85, 122, 0.16);
      background: #fff;
    }
  }
  .ai-side__tabs {
    flex-wrap: nowrap;
    gap: 4px;
    &.seg-tabs--sm button {
      flex: 1;
      padding: 6px 4px;
      font-size: 12px;
      text-align: center;
    }
  }
  .suggest-tip {
    margin-top: 12px;
  }

  .chat-modes {
    gap: 8px;
  }
  .mode-chip--muted {
    flex-basis: 100%;
    justify-content: center;
  }

  // 右栏路线卡媒体自适应
  .route-card__media {
    width: 104px;
  }

  // 底部
  .qa-grid {
    gap: 10px;
  }
  .know-grid {
    display: flex;
    overflow-x: auto;
    gap: 10px;
    padding-bottom: 4px;
    min-width: 0;
    max-width: 100%;
  }
  .know-card {
    flex: 0 0 46%;
    min-width: 0;
  }
  .know-card__title {
    min-height: 0;
  }
  .support-grid {
    gap: 10px;
  }
}
</style>
