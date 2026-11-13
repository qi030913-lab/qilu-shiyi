<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import { useAiStore } from '@/stores/ai'
import { useAuthStore } from '@/stores/auth'
import { getAiCapabilities, getSuggestedQuestions } from '@/api/ai'
import { listEntries } from '@/api/entry'
import type { AiCapability, EntrySummary, SuggestedQuestion } from '@/types'

const aiStore = useAiStore()
const authStore = useAuthStore()
const { messages, sending, conversations, conversationId } = storeToRefs(aiStore)

const groups = ref<SuggestedQuestion[]>([])
const capabilities = ref<AiCapability[]>([])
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
const exploreChips = ['黄河文化', '运河记忆', '红色沂蒙', '胶东海洋', '泰山信仰', '鲁菜源流']

const faqExamples = [
  { q: '泰山的封禅文化说明了什么？', author: '山东大学 · 李同学' },
  { q: '山东的海洋文化有哪些特色？', author: '青岛二中 · 王同学' },
  { q: '如何用短视频介绍家乡的非遗？', author: '临沂四中 · 张同学' },
]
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
  <div>
    <PageHero compact title="齐鲁拾遗 · AI 助手" subtitle="对话齐鲁，问见山河 · 用人工智能，激活齐鲁大地的文化记忆" />

    <section class="container ai-page">
      <!-- 能力卡 -->
      <div class="ai-caps">
        <div v-for="cap in capabilities" :key="cap.key" class="ai-caps__item card" :class="{ 'is-soon': cap.key === 'vision' }">
          <span class="ai-caps__icon"><InkIcon :name="cap.icon" :size="22" /></span>
          <div>
            <p class="ai-caps__title">{{ cap.title }}</p>
            <p class="ai-caps__desc">{{ cap.desc }}</p>
          </div>
        </div>
      </div>

      <div class="ai-board">
        <!-- 左：提问引导 -->
        <aside class="card ai-left">
          <div class="ai-left__head">
            <h2><InkIcon name="spark" :size="17" /> 你可以这样问我</h2>
            <button class="ai-left__swap" @click="shuffleGroup">换一换</button>
          </div>
          <div class="ai-left__groups">
            <button
              v-for="(g, i) in groups"
              :key="g.group"
              class="group-tab"
              :class="{ 'is-active': i === groupIndex }"
              @click="groupIndex = i"
            >
              {{ g.group }}
            </button>
          </div>
          <div class="ai-left__questions">
            <button v-for="q in currentGroup?.questions ?? []" :key="q" class="question-row" @click="ask(q)">
              <InkIcon name="chat" :size="15" />
              <span>{{ q }}</span>
              <InkIcon name="arrowRight" :size="14" class="question-row__arrow" />
            </button>
          </div>
          <div class="ai-left__hint">
            <p class="song-text">不确定问什么？</p>
            <p>试试用一句话聊聊你的兴趣～</p>
          </div>

          <div v-if="conversations.length" class="ai-left__history">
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

        <!-- 中：对话 -->
        <section class="card ai-thread">
          <div ref="threadRef" class="ai-thread__body">
            <!-- 欢迎语与匿名临时消息 id 均为 0，key 补 role+序号避免重复 -->
            <div v-for="(m, i) in messages" :key="`${m.role}-${m.id}-${i}`" class="msg" :class="`msg--${m.role}`">
              <span v-if="m.role === 'assistant'" class="msg__avatar msg__avatar--ai"><InkIcon name="spark" :size="18" /></span>
              <div class="msg__bubble">
                <p class="msg__text">{{ m.content }}</p>
                <div v-if="m.citations?.length" class="msg__cites">
                  <p class="msg__cites-title">参考条目：</p>
                  <RouterLink
                    v-for="c in m.citations"
                    :key="c.entryId"
                    :to="`/entries/${c.entryId}`"
                    class="msg__cite"
                  >
                    《{{ c.title }}》 · {{ c.regionName }}
                  </RouterLink>
                </div>
                <div v-if="m.role === 'assistant' && m.id !== 0" class="msg__tools">
                  <button><InkIcon name="heart" :size="14" /> 有用</button>
                  <button><InkIcon name="refresh" :size="14" /> 重新回答</button>
                  <button><InkIcon name="quote" :size="14" /> 引用</button>
                </div>
              </div>
              <span v-if="m.role === 'user'" class="msg__avatar msg__avatar--user">拾</span>
            </div>
            <div v-if="sending" class="msg msg--assistant">
              <span class="msg__avatar msg__avatar--ai"><InkIcon name="spark" :size="18" /></span>
              <div class="msg__bubble msg__bubble--typing">
                <i /><i /><i />
              </div>
            </div>
          </div>

          <div class="ai-thread__input">
            <div class="ai-thread__box">
              <!-- 透传的 keydown 落在根节点，textarea 的按键事件会冒泡上来 -->
              <InkInput
                v-model="input"
                type="textarea"
                :rows="2"
                placeholder="向齐鲁 AI 助手提问…（Enter 发送，Shift + Enter 换行）"
                @keydown.enter.exact.prevent="ask()"
              />
              <InkButton class="ai-thread__send" :disabled="sending || !input.trim()" @click="ask()">
                <InkIcon name="send" :size="16" /> 发送
              </InkButton>
            </div>
            <div class="ai-thread__modes">
              <span><InkIcon name="spark" :size="14" /> 深度思考</span>
              <span><InkIcon name="refresh" :size="14" /> 联网搜索</span>
              <span class="is-soon"><InkIcon name="image" :size="14" /> 上传图片（即将支持）</span>
              <button class="ai-thread__clear" @click="aiStore.clear()"><InkIcon name="close" :size="13" /> 清空对话</button>
            </div>
          </div>
        </section>

        <!-- 右：引用与推荐 -->
        <aside class="card ai-rail">
          <div class="ai-rail__tabs">
            <button
              v-for="t in railTabs"
              :key="t.key"
              class="rail-tab"
              :class="{ 'is-active': railTab === t.key }"
              @click="railTab = t.key"
            >
              {{ t.label }}
            </button>
          </div>

          <div v-if="railTab === 'citation'" class="ai-rail__panel">
            <p class="ai-rail__count">共 {{ lastCitations.length || 6 }} 条参考来源</p>
            <div v-if="lastCitations.length" class="cite-list">
              <RouterLink v-for="(c, i) in lastCitations" :key="c.entryId" :to="`/entries/${c.entryId}`" class="cite-item">
                <span class="cite-item__no">{{ i + 1 }}</span>
                <span class="cite-item__text">
                  <strong>《{{ c.title }}》</strong>
                  <em>齐鲁拾遗条目库 · {{ c.regionName }}</em>
                </span>
                <span class="cite-item__kind">{{ citationKinds[i % 3] }}</span>
              </RouterLink>
            </div>
            <p v-else class="empty-hint">开始提问后，这里会列出回答引用的资料来源</p>
          </div>

          <div v-else-if="railTab === 'related'" class="ai-rail__panel">
            <div class="related-grid">
              <RouterLink v-for="e in entries.slice(0, 5)" :key="e.id" :to="`/entries/${e.id}`" class="related-item">
                <CategoryCover :category-key="e.categoryKey" height="58px" :show-glyph="false">
                  <span class="related-item__glyph brush-title">{{ e.categoryLabel.charAt(0) }}</span>
                </CategoryCover>
                <strong>{{ e.title }}</strong>
              </RouterLink>
            </div>
          </div>

          <div v-else-if="railTab === 'route'" class="ai-rail__panel">
            <article class="route-card">
              <CategoryCover category-key="legend" height="120px" :show-glyph="false">
                <span class="route-card__glyph brush-title">研</span>
              </CategoryCover>
              <h3>泉涌济南 · 城市文化研学之旅</h3>
              <div class="route-card__tags">
                <span>历史文化</span><span>自然景观</span><span>非遗体验</span>
              </div>
              <p class="route-card__meta"><InkIcon name="clock" :size="13" /> 1 天 · 5 个打卡点 · 适合中小学</p>
              <RouterLink to="/map" class="route-card__link">在地图中查看路线 <InkIcon name="arrowRight" :size="13" /></RouterLink>
            </article>
          </div>

          <div v-else class="ai-rail__panel">
            <div class="explore-cloud">
              <RouterLink v-for="c in exploreChips" :key="c" :to="`/search?q=${encodeURIComponent(c)}`" class="explore-chip">
                # {{ c }}
              </RouterLink>
            </div>
          </div>
        </aside>
      </div>

      <!-- 底部三卡 -->
      <div class="ai-bottom">
        <section class="card ai-bottom__card">
          <h2><InkIcon name="chat" :size="17" /> 学生问答示例</h2>
          <div v-for="f in faqExamples" :key="f.q" class="faq-item">
            <InkIcon name="search" :size="15" />
            <div>
              <p>{{ f.q }}</p>
              <em>@ {{ f.author }}</em>
            </div>
          </div>
        </section>
        <section class="card ai-bottom__card">
          <h2><InkIcon name="layers" :size="17" /> 知识卡片推荐</h2>
          <RouterLink v-for="k in knowledgeCards" :key="k.title" :to="`/entries?categoryKey=${k.key}`" class="knowledge-item">
            <CategoryCover :category-key="k.key" height="66px" :show-glyph="false">
              <span class="knowledge-item__glyph brush-title">{{ k.title.charAt(2) }}</span>
            </CategoryCover>
            <span>
              <strong>{{ k.title }}</strong>
              <em>{{ k.count }}</em>
            </span>
          </RouterLink>
        </section>
        <section class="card ai-bottom__card">
          <h2><InkIcon name="bell" :size="17" /> AI 学习支持</h2>
          <div class="support-grid">
            <div v-for="s in learningSupports" :key="s.title" class="support-item">
              <InkIcon :name="s.icon" :size="20" />
              <strong>{{ s.title }}</strong>
              <em>{{ s.desc }}</em>
            </div>
          </div>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.ai-page {
  padding-bottom: $sp-12;
}

// 能力卡
.ai-caps {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: $sp-3;
  margin-bottom: $sp-5;

  &__item {
    display: flex;
    align-items: center;
    gap: $sp-3;
    padding: $sp-4;

    &.is-soon {
      opacity: 0.65;
    }
  }

  &__icon {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: $radius-base;
    @include flex-center;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-400, $color-primary-600);
  }

  &__title {
    font-size: $fs-base;
    font-weight: 600;
    color: $color-ink-900;
  }

  &__desc {
    font-size: $fs-xs;
    color: $color-ink-500;
    margin-top: 2px;
    line-height: 1.5;
  }
}

// 三栏
.ai-board {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr) 300px;
  gap: $sp-4;
  align-items: start;
}

.ai-left,
.ai-rail {
  padding: $sp-4;
  position: sticky;
  top: calc(#{$header-height} + #{$sp-4});
}

.ai-left__head {
  @include flex-between;
  margin-bottom: $sp-3;
  h2 {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-md;
    color: $color-ink-900;
  }
}
.ai-left__swap {
  font-size: $fs-xs;
  color: $color-primary-600;
}

.ai-left__groups {
  display: flex;
  gap: $sp-2;
  flex-wrap: wrap;
  margin-bottom: $sp-3;
}
.group-tab {
  padding: 4px 12px;
  border-radius: $radius-pill;
  font-size: $fs-xs;
  color: $color-ink-600;
  background: $color-paper-100;
  &.is-active {
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
  }
}

.ai-left__questions {
  display: flex;
  flex-direction: column;
  gap: $sp-2;
}
.question-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: $sp-3;
  border-radius: $radius-base;
  font-size: $fs-sm;
  color: $color-ink-700;
  text-align: left;
  transition: background $transition-base;

  &:hover {
    background: $color-primary-50;
  }
  span {
    flex: 1;
    line-height: 1.5;
  }
  &__arrow {
    color: $color-ink-400;
  }
}

.ai-left__hint {
  margin-top: $sp-4;
  padding: $sp-4;
  border-radius: $radius-base;
  background:
    radial-gradient(180px 90px at 90% 10%, rgba(125, 170, 200, 0.18), transparent),
    $color-paper-100;
  p {
    font-size: $fs-sm;
    color: $color-ink-700;
    line-height: 1.8;
  }
}

.ai-left__history {
  margin-top: $sp-4;
  border-top: 1px dashed $color-paper-300;
  padding-top: $sp-3;

  h2 {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-sm;
    color: $color-ink-900;
    margin-bottom: $sp-2;
  }
}

.history-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px $sp-2;
  width: 100%;
  padding: $sp-2 $sp-3;
  border-radius: $radius-base;
  text-align: left;
  transition: background $transition-base;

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
    font-size: $fs-sm;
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
      background: $color-paper-200;
    }
  }
}

// 对话
.ai-thread {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  min-height: 560px;

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: $sp-5;
    @include slim-scroll;
    max-height: 620px;
  }

  &__input {
    border-top: 1px solid $color-paper-300;
    padding: $sp-4;
    background: rgba(249, 244, 232, 0.5);
  }

  &__box {
    display: flex;
    gap: $sp-3;
    align-items: flex-end;
  }

  &__send {
    flex-shrink: 0;
  }

  &__modes {
    display: flex;
    gap: $sp-4;
    margin-top: $sp-3;
    font-size: $fs-xs;
    color: $color-ink-500;
    span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .is-soon {
      color: $color-ink-400;
    }
  }

  &__clear {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: $color-ink-400;
    &:hover {
      color: $color-cinnabar-600;
    }
  }
}

.msg {
  display: flex;
  gap: $sp-3;
  margin-bottom: $sp-5;

  &--user {
    flex-direction: row-reverse;
  }

  &__avatar {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    @include flex-center;

    &--ai {
      color: #fff;
      background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    }
    &--user {
      font-size: $fs-sm;
      color: $color-primary-800;
      background: $color-paper-200;
    }
  }

  &__bubble {
    max-width: 78%;
    padding: $sp-4;
    border-radius: $radius-lg;
    background: $color-paper-100;
    border: 1px solid $color-paper-300;

    &--typing {
      display: flex;
      gap: 6px;
      i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: $color-primary-300;
        animation: typing 1.2s infinite ease-in-out;
        &:nth-child(2) { animation-delay: 0.2s; }
        &:nth-child(3) { animation-delay: 0.4s; }
      }
    }
  }

  &--user .msg__bubble {
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    color: #fff;
    border-color: transparent;
  }

  &__text {
    font-size: $fs-sm;
    line-height: 1.9;
    white-space: pre-line;
  }

  &__cites {
    margin-top: $sp-3;
    padding-top: $sp-3;
    border-top: 1px dashed $color-paper-300;
  }
  &__cites-title {
    font-size: $fs-xs;
    color: $color-ink-500;
    margin-bottom: 6px;
  }
  &__cite {
    display: inline-block;
    margin: 0 6px 6px 0;
    padding: 4px 10px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    color: $color-primary-700;
    background: $color-primary-50;
    &:hover {
      background: $color-primary-100;
    }
  }

  &__tools {
    display: flex;
    gap: $sp-4;
    margin-top: $sp-2;
    font-size: $fs-xs;
    color: $color-ink-400;
    button {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      &:hover {
        color: $color-primary-600;
      }
    }
  }
}

@keyframes typing {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
  30% { transform: translateY(-5px); opacity: 1; }
}

// 右栏
.ai-rail__tabs {
  display: flex;
  gap: $sp-3;
  border-bottom: 1px solid $color-paper-300;
  margin-bottom: $sp-4;
  overflow-x: auto;
  @include slim-scroll;
}
.rail-tab {
  flex-shrink: 0;
  padding: $sp-2 0;
  font-size: $fs-sm;
  color: $color-ink-500;
  position: relative;
  &.is-active {
    color: $color-primary-700;
    font-weight: 600;
    &::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: -1px;
      height: 3px;
      border-radius: $radius-pill;
      background: linear-gradient(90deg, $color-primary-500, $color-jade-500);
    }
  }
}

.ai-rail__count {
  font-size: $fs-xs;
  color: $color-ink-400;
  margin-bottom: $sp-3;
}

.cite-item {
  display: flex;
  gap: $sp-2;
  padding: $sp-3 0;
  border-bottom: 1px dashed $color-paper-300;

  &__no {
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-xs;
    color: #fff;
    background: $color-primary-500;
  }
  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-900;
  }
  em {
    display: block;
    font-style: normal;
    font-size: 11px;
    color: $color-ink-400;
    margin-top: 2px;
  }
  &__kind {
    flex-shrink: 0;
    align-self: flex-start;
    padding: 2px 8px;
    border-radius: $radius-sm;
    font-size: 11px;
    color: $color-ochre-700;
    background: $color-ochre-50;
    white-space: nowrap;
  }
}

.related-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-3;
  strong {
    display: block;
    margin-top: 6px;
    font-size: $fs-xs;
    color: $color-ink-800;
    @include ellipsis;
  }
}
.related-item__glyph,
.knowledge-item__glyph,
.route-card__glyph {
  font-size: 24px;
  color: rgba(255, 254, 251, 0.9);
}

.route-card {
  h3 {
    font-size: $fs-base;
    color: $color-ink-900;
    margin: $sp-3 0 $sp-2;
  }
  &__tags {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    span {
      padding: 2px 8px;
      border-radius: $radius-pill;
      font-size: 11px;
      color: $color-jade-700;
      background: $color-jade-50;
    }
  }
  &__meta {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: $sp-3 0;
    font-size: $fs-xs;
    color: $color-ink-500;
  }
  &__link {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: $fs-sm;
    color: $color-primary-600;
  }
}

.explore-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-2;
}
.explore-chip {
  padding: 6px 14px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  color: $color-primary-700;
  background: $color-primary-50;
  &:hover {
    background: $color-primary-100;
  }
}

.empty-hint {
  padding: $sp-8 0;
  font-size: $fs-sm;
  color: $color-ink-400;
  text-align: center;
  line-height: 1.8;
}

// 底部三卡
.ai-bottom {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-4;
  margin-top: $sp-5;

  &__card {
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
}

.faq-item {
  display: flex;
  gap: $sp-2;
  padding: $sp-3 0;
  border-bottom: 1px dashed $color-paper-300;
  color: $color-primary-500;
  p {
    font-size: $fs-sm;
    color: $color-ink-800;
    line-height: 1.6;
  }
  em {
    font-style: normal;
    font-size: 11px;
    color: $color-ink-400;
  }
}

.knowledge-item {
  display: flex;
  gap: $sp-3;
  align-items: center;
  padding: $sp-2 0;
  .CategoryCover {
    width: 76px;
    min-width: 76px;
    border-radius: $radius-base;
    overflow: hidden;
  }
  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-800;
  }
  em {
    font-style: normal;
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.support-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-4;
}
.support-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: $color-primary-600;
  strong {
    font-size: $fs-sm;
    color: $color-ink-800;
  }
  em {
    font-style: normal;
    font-size: 11px;
    color: $color-ink-400;
    line-height: 1.5;
  }
}

@include respond-to(lg) {
  .ai-caps {
    grid-template-columns: repeat(3, 1fr);
  }
  .ai-board {
    grid-template-columns: 1fr;
  }
  .ai-left,
  .ai-rail {
    position: static;
  }
  .ai-bottom {
    grid-template-columns: 1fr;
  }
}

@include respond-to(md) {
  .ai-caps {
    display: flex;
    overflow-x: auto;
    @include slim-scroll;
    .ai-caps__item {
      flex: 0 0 240px;
    }
  }
  .msg__bubble {
    max-width: 88%;
  }
  .support-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
