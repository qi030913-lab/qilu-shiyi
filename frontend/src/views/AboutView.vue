<script setup lang="ts">
// 关于我们（原型 PC5 / M7）：平台介绍、定位、价值、技术方案、共建模式、三年规划
import InkIcon from '@/components/common/InkIcon.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'

interface PositionItem {
  icon: string
  title: string
  desc: string
  tone: 'primary' | 'jade' | 'ochre' | 'cinnabar'
}
const positionItems: PositionItem[] = [
  { icon: 'book', title: '文化资源库', desc: '汇聚齐鲁文化\n构建数字档案', tone: 'primary' },
  { icon: 'share', title: '文化连接器', desc: '连接人与土地\n连接传统与当下', tone: 'jade' },
  { icon: 'users', title: '青年实践平台', desc: '让大学生参与\n让社区和村落共建', tone: 'ochre' },
  { icon: 'spark', title: '文化创新引擎', desc: '用科技激活传统\n释放文化新价值', tone: 'cinnabar' },
]

interface Circle {
  icon: string
  title: string
  lines: string[]
  tone: 'primary' | 'jade' | 'ochre'
}
const approachCircles: Circle[] = [
  {
    icon: 'spark',
    title: '人工智能',
    lines: ['智能采集 智能整理', '智能生成 智能传播'],
    tone: 'primary',
  },
  {
    icon: 'location',
    title: '在地化',
    lines: ['扎根齐鲁大地', '关注真实的村落与生活', '促进在地表达'],
    tone: 'jade',
  },
  {
    icon: 'users',
    title: '共建式',
    lines: ['政府 · 高校 · 社区', '村民 · 学生 · 社会公众', '共同参与 · 共建共享'],
    tone: 'ochre',
  },
]

interface ValueItem {
  title: string
  desc: string
  categoryKey: string
}
const platformValues: ValueItem[] = [
  { title: '文化价值', desc: '系统性保存\n齐鲁乡土文化资源', categoryKey: 'festival' },
  { title: '教育价值', desc: '赋能高校育人\n提供实践与研究平台', categoryKey: 'innovation' },
  { title: '社会价值', desc: '助力乡村文化振兴\n增强文化自信', categoryKey: 'street' },
  { title: '经济价值', desc: '激发文旅文化融合\n培育新型文化产业', categoryKey: 'food' },
]

interface TechItem {
  icon: string
  label: string
  sub?: string
}
interface TechLayer {
  layer: string
  layerSub: string
  items: TechItem[]
}
const techLayers: TechLayer[] = [
  {
    layer: '应用层',
    layerSub: '文化服务与产品',
    items: [
      { icon: 'map', label: '文化地图' },
      { icon: 'spark', label: 'AI 助手' },
      { icon: 'cube', label: '数字展馆' },
      { icon: 'school', label: '教育课堂' },
      { icon: 'tag', label: '文旅文创' },
    ],
  },
  {
    layer: 'AI 能力层',
    layerSub: '智能处理与生成',
    items: [
      { icon: 'image', label: '多模态内容识别', sub: '图像/语音/文本' },
      { icon: 'share', label: '知识图谱', sub: '齐鲁文化图谱' },
      { icon: 'chat', label: '大模型应用', sub: '问答/生成/推荐' },
    ],
  },
  {
    layer: '数据层',
    layerSub: '多源数据整合',
    items: [
      { icon: 'doc', label: '文献资料' },
      { icon: 'mapPin', label: '实地采集' },
      { icon: 'users', label: '用户共建' },
      { icon: 'grid', label: '政府公开数据' },
    ],
  },
  {
    layer: '基础设施层',
    layerSub: '安全稳定支撑',
    items: [
      { icon: 'cloud', label: '云计算与存储' },
      { icon: 'shield', label: '数据安全' },
      { icon: 'cog', label: '系统运维' },
      { icon: 'code', label: '开放 API' },
    ],
  },
]

interface College {
  name: string
  tag: string
  bullets: string[]
  tone: 'primary' | 'cinnabar'
}
const colleges: College[] = [
  {
    name: '通识教育学院',
    tag: '文化与素养育人',
    bullets: ['文化课程与通识教育', '组织学生社会实践', '学术研究与内容指导', '文化传播与品牌建设'],
    tone: 'primary',
  },
  {
    name: '双体软件精英产业学院',
    tag: '技术与产业落地',
    bullets: ['技术研发与平台建设', 'AI 算法与数据处理', '产品开发与运营维护', '产业对接与成果转化'],
    tone: 'cinnabar',
  },
]

interface YearPlan {
  no: number
  badge: string
  title: string
  date: string
  checks: string[]
  stats: { value: string; label: string }[]
  tone: 'primary' | 'jade' | 'ochre'
}
const roadmap: YearPlan[] = [
  {
    no: 1,
    badge: '库',
    title: '夯实基础 · 建成文化资源库',
    date: '2024.09 – 2025.08',
    checks: ['完成核心区域文化数据采集与整理', '建设齐鲁文化地图与基础数据库', '上线平台 1.0 版本，形成示范内容', '合作村落/社区不少于 50 个'],
    stats: [
      { value: '50+', label: '合作村落' },
      { value: '5000+', label: '文化条目' },
      { value: '10万+', label: '访问量' },
    ],
    tone: 'primary',
  },
  {
    no: 2,
    badge: '链',
    title: '拓展连接 · 构建共建生态链',
    date: '2025.09 – 2026.08',
    checks: ['扩容至全省 16 地市，完善内容体系', '打造 AI 助手与特色数字展馆', '建立高校、地方、社会共建机制', '开展文旅合作与社会服务项目'],
    stats: [
      { value: '16', label: '地市覆盖' },
      { value: '200+', label: '共建单位' },
      { value: '50万+', label: '用户访问' },
    ],
    tone: 'jade',
  },
  {
    no: 3,
    badge: '产出',
    title: '深化建设 · 形成品牌与社会产出',
    date: '2026.09 – 2027.08',
    checks: ['产出系列数字文化产品与课程', '打造可持续的商业与公益模式', '形成可复制的“齐鲁经验”', '成为全国有影响力的乡土文化平台'],
    stats: [
      { value: '500+', label: '优质内容' },
      { value: '100万+', label: '用户访问' },
      { value: '10+', label: '标杆案例' },
    ],
    tone: 'ochre',
  },
]
</script>

<template>
  <div class="about-page">
    <!-- 水墨题头 -->
    <header class="about-hero">
      <div class="about-hero__veil" />
      <div class="about-hero__inner">
        <h1 class="about-hero__title brush-title">
          关于我们
          <span class="about-hero__seal">齐鲁</span>
        </h1>
        <p class="about-hero__slogan song-text">让齐鲁的故事，被更多人看见</p>
        <p class="about-hero__line">—— 用数字技术守护乡土记忆　用青年力量传承文化基因 ——</p>
      </div>
    </header>

    <main class="container about-body">
      <!-- 第一排：介绍 / 定位 / 方法论 -->
      <div class="about-grid">
        <!-- 平台介绍 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--primary"><InkIcon name="mountain" :size="22" /></span>
            平台介绍
          </h2>
          <p class="about-card__sub">收集 · 整理 · 连接 · 传承 · 创造</p>
          <p class="about-card__text">
            齐鲁拾遗是面向齐鲁大地的乡土活态文化数字中枢，通过人工智能、在地化采集与共建式协作，收集、整理、展示和传播山东各地的历史文化、民俗风情、非遗技艺、乡土记忆与当代生活，让民间的声音被看见，让齐鲁的故事被续写。
          </p>
          <div class="intro-visual">
            <CategoryCover category-key="legend" height="150px" :show-glyph="false">
              <p class="intro-visual__text brush-title">拾遗见山河<br />数字续文脉</p>
            </CategoryCover>
          </div>
        </section>

        <!-- 平台定位 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--jade"><InkIcon name="target" :size="22" /></span>
            平台定位
          </h2>
          <p class="about-card__sub">山东乡土文化的数字化传承与创新平台</p>
          <div class="position-grid">
            <div v-for="p in positionItems" :key="p.title" class="position-item">
              <span class="position-item__icon" :class="`is-${p.tone}`"><InkIcon :name="p.icon" :size="24" /></span>
              <h3>{{ p.title }}</h3>
              <p class="song-text">{{ p.desc }}</p>
            </div>
          </div>
          <div class="ink-banner">
            <p class="brush-title">根植齐鲁 <span class="ink-banner__dot" aria-hidden="true">·</span> 面向未来</p>
            <span>做有温度、有深度、有生命力的中国乡土文化数字平台</span>
          </div>
        </section>

        <!-- 人工智能 + 在地化 + 共建式 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--ochre"><InkIcon name="share" :size="22" /></span>
            人工智能 + 在地化 + 共建式
          </h2>
          <p class="about-card__sub">以新技术激活在地文化 · 以共建模式汇聚社会力量</p>
          <div class="circle-row">
            <div v-for="c in approachCircles" :key="c.title" class="approach-circle" :class="`is-${c.tone}`">
              <InkIcon :name="c.icon" :size="26" />
              <h3>{{ c.title }}</h3>
              <p v-for="(line, i) in c.lines" :key="i" class="song-text">{{ line }}</p>
            </div>
          </div>
          <p class="circle-foot">技术服务文化 · 青年连接乡土 · 众人共建未来</p>
        </section>
      </div>

      <!-- 第二排：价值 / 技术方案 / 共建模式 -->
      <div class="about-grid about-grid--second">
        <!-- 平台价值 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--primary"><InkIcon name="gem" :size="22" /></span>
            平台价值
          </h2>
          <p class="about-card__sub">让文化被看见，让乡土更有力量</p>
          <div class="value-grid">
            <div v-for="v in platformValues" :key="v.title" class="value-item">
              <CategoryCover :category-key="v.categoryKey" height="78px" :show-glyph="false">
                <span class="value-item__glyph brush-title">{{ v.title.charAt(0) }}</span>
              </CategoryCover>
              <div>
                <h3>{{ v.title }}</h3>
                <p class="song-text">{{ v.desc }}</p>
              </div>
            </div>
          </div>
          <blockquote class="value-quote song-text">
            “让传统在当代生活中生长，<br />让乡土文化成为未来的生态。”
          </blockquote>
        </section>

        <!-- 技术方案 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--jade"><InkIcon name="cog" :size="22" /></span>
            技术方案
          </h2>
          <p class="about-card__sub">构建安全、开放、智能、可持续的技术体系</p>
          <div class="tech-stack">
            <div v-for="layer in techLayers" :key="layer.layer" class="tech-layer">
              <div class="tech-layer__head">
                <strong>{{ layer.layer }}</strong>
                <span>{{ layer.layerSub }}</span>
              </div>
              <div class="tech-layer__items">
                <div v-for="item in layer.items" :key="item.label" class="tech-item">
                  <InkIcon :name="item.icon" :size="20" />
                  <strong>{{ item.label }}</strong>
                  <em v-if="item.sub">{{ item.sub }}</em>
                </div>
              </div>
            </div>
          </div>
          <p class="tech-foot">用数字技术，筑牢文化传承的底座</p>
        </section>

        <!-- 共建模式 -->
        <section class="card about-card">
          <h2 class="about-card__title">
            <span class="about-card__icon about-card__icon--ochre"><InkIcon name="school" :size="22" /></span>
            共建模式
          </h2>
          <p class="about-card__sub">校地协同 · 产教融合 · 共建共享</p>
          <div class="college-row">
            <article v-for="(c, i) in colleges" :key="c.name" class="college-card" :class="`is-${c.tone}`">
              <span class="college-card__badge"><InkIcon name="school" :size="26" /></span>
              <h3>{{ c.name }}</h3>
              <p class="college-card__tag">（{{ c.tag }}）</p>
              <ul>
                <li v-for="b in c.bullets" :key="b">{{ b }}</li>
              </ul>
              <span v-if="i === 0" class="college-card__cross"><InkIcon name="close" :size="18" /></span>
            </article>
          </div>
          <p class="college-foot">文理融合 · 知行合一 · 共建齐鲁文化新生态</p>
        </section>
      </div>

      <!-- 三年发展规划 -->
      <section class="card roadmap-card">
        <header class="roadmap-card__head">
          <h2>
            <span class="about-card__icon about-card__icon--primary"><InkIcon name="grid" :size="22" /></span>
            三年发展规划
          </h2>
          <p>分阶段 · 可落地 · 能持续 · 见成效</p>
        </header>
        <div class="roadmap">
          <template v-for="(y, i) in roadmap" :key="y.no">
            <article class="roadmap__year" :class="`is-${y.tone}`">
              <div class="roadmap__year-head">
                <span class="roadmap__no">{{ y.no }}</span>
                <span class="roadmap__badge brush-title">{{ y.badge }}</span>
                <div>
                  <h3>第{{ ['一', '二', '三'][i] }}年 · {{ y.title }}</h3>
                  <p>{{ y.date }}</p>
                </div>
              </div>
              <ul class="roadmap__checks">
                <li v-for="c in y.checks" :key="c"><InkIcon name="check" :size="14" /> {{ c }}</li>
              </ul>
              <div class="roadmap__stats">
                <div v-for="s in y.stats" :key="s.label">
                  <strong>{{ s.value }}</strong>
                  <span>{{ s.label }}</span>
                </div>
              </div>
            </article>
            <InkIcon v-if="i < roadmap.length - 1" name="arrowRight" :size="26" class="roadmap__arrow" />
          </template>
        </div>
        <p class="roadmap-card__closing brush-title">三年深耕，让齐鲁文化走向更远的未来</p>
      </section>

      <!-- 帮助 / 规范 / 联系（页脚锚点落点） -->
      <section class="anchor-band">
        <article id="help" class="card anchor-card">
          <span class="anchor-card__icon"><InkIcon name="chat" :size="22" /></span>
          <h2>使用帮助</h2>
          <ul>
            <li>在文化条目页浏览田野记录、地图位置与讨论区</li>
            <li>登录后可投稿条目、认领开放续写任务</li>
            <li>AI 助手支持文化问答，回答附条目出处</li>
            <li>文化地图支持省 → 市 → 区县三级下钻</li>
          </ul>
        </article>
        <article id="rules" class="card anchor-card">
          <span class="anchor-card__icon anchor-card__icon--jade"><InkIcon name="seal" :size="22" /></span>
          <h2>内容规范</h2>
          <ul>
            <li>投稿须为原创或已注明出处，尊重口述人与村落意愿</li>
            <li>田野记录需注明时间、地点与资料来源</li>
            <li>教师策展团队审核通过后方可公开发布</li>
            <li>禁止发布涉密、不实或伤害乡土情感的内容</li>
          </ul>
        </article>
        <article id="contact" class="card anchor-card">
          <span class="anchor-card__icon anchor-card__icon--ochre"><InkIcon name="mail" :size="22" /></span>
          <h2>联系我们</h2>
          <ul>
            <li><InkIcon name="mail" :size="14" /> hello@qilusyi.cn（演示口径）</li>
            <li><InkIcon name="phone" :size="14" /> 0531-0000-0000（演示口径）</li>
            <li><InkIcon name="school" :size="14" /> 齐鲁拾遗校地共建项目组</li>
            <li><InkIcon name="location" :size="14" /> 山东省济南市历下区</li>
          </ul>
        </article>
      </section>
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.about-page {
  padding-bottom: $sp-12;
}

// ---- 题头 ----
.about-hero {
  position: relative;
  min-height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background:
    radial-gradient(900px 320px at 18% 12%, rgba(125, 170, 200, 0.28), transparent 60%),
    radial-gradient(760px 300px at 85% 18%, rgba(74, 166, 148, 0.2), transparent 60%),
    linear-gradient(180deg, $color-primary-50 0%, $color-paper-100 100%);

  &__veil {
    position: absolute;
    inset: 0;
    background-image:
      radial-gradient(2px 2px at 22% 30%, rgba(31, 85, 122, 0.25), transparent),
      radial-gradient(2px 2px at 70% 22%, rgba(31, 85, 122, 0.2), transparent),
      radial-gradient(1.5px 1.5px at 44% 18%, rgba(31, 85, 122, 0.18), transparent);
  }

  // 宣纸颗粒：与全站 Hero/CategoryCover 同源纹理
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    @include paper-grain(0.1);
  }

  &__inner {
    position: relative;
    text-align: center;
    padding: $sp-12 $sp-4 $sp-10;
  }

  &__title {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: $sp-3;
    font-size: 56px;
    color: $color-primary-800;
    letter-spacing: 0.08em;
  }

  &__seal {
    align-self: flex-start;
    margin-top: 8px;
    padding: 4px 6px;
    border-radius: 4px;
    font-family: $font-song;
    font-size: $fs-sm;
    line-height: 1.25;
    color: #fff;
    background: linear-gradient(160deg, $color-cinnabar-400, $color-cinnabar-600);
    writing-mode: vertical-rl;
    letter-spacing: 0.2em;
  }

  &__slogan {
    margin-top: $sp-4;
    font-size: $fs-xl;
    color: $color-ink-800;
    letter-spacing: 0.12em;
  }

  &__line {
    margin-top: $sp-3;
    font-size: $fs-sm;
    color: $color-ink-500;
    letter-spacing: 0.08em;
  }
}

.about-body {
  margin-top: -$sp-8;
  position: relative;
}

// ---- 卡片通用 ----
.about-card {
  padding: $sp-5;
  display: flex;
  flex-direction: column;

  &__title {
    display: flex;
    align-items: center;
    gap: $sp-3;
    font-size: $fs-xl;
    color: $color-ink-900;
  }

  &__icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: $radius-base;
    @include flex-center;
    color: #fff;

    &--primary {
      background: linear-gradient(135deg, $color-primary-400, $color-primary-600);
    }
    &--jade {
      background: linear-gradient(135deg, $color-jade-400, $color-jade-600);
    }
    &--ochre {
      background: linear-gradient(135deg, $color-ochre-300, $color-ochre-700);
    }
  }

  &__sub {
    margin: $sp-2 0 $sp-4;
    font-size: $fs-sm;
    color: $color-ink-500;
  }

  &__text {
    font-size: $fs-sm;
    line-height: 1.95;
    color: $color-ink-700;
    text-indent: 2em;
  }
}

.about-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $sp-5;

  &--second {
    margin-top: $sp-5;
  }
}

// 平台介绍视觉块
.intro-visual {
  margin-top: auto;
  padding-top: $sp-4;
  border-radius: $radius-base;
  overflow: hidden;

  &__text {
    position: relative;
    font-size: $fs-xl;
    line-height: 1.7;
    color: rgba(255, 254, 251, 0.92);
    text-shadow: 0 2px 10px rgba(16, 42, 61, 0.35);
    text-align: center;
  }
}

// 平台定位
.position-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-4;
}
.position-item {
  text-align: center;

  &__icon {
    width: 52px;
    height: 52px;
    margin: 0 auto $sp-2;
    border-radius: 50%;
    @include flex-center;

    &.is-primary {
      color: $color-primary-600;
      background: $color-primary-50;
    }
    &.is-jade {
      color: $color-jade-600;
      background: $color-jade-50;
    }
    &.is-ochre {
      color: $color-ochre-700;
      background: $color-ochre-50;
    }
    &.is-cinnabar {
      color: $color-cinnabar-600;
      background: $color-cinnabar-50;
    }
  }

  h3 {
    font-size: $fs-base;
    color: $color-ink-900;
    margin-bottom: 4px;
  }
  p {
    font-size: $fs-xs;
    color: $color-ink-500;
    line-height: 1.7;
    white-space: pre-line;
  }
}

.ink-banner {
  margin-top: $sp-5;
  padding: $sp-4;
  border-radius: $radius-base;
  text-align: center;
  background:
    radial-gradient(240px 70px at 80% 0%, rgba(53, 138, 122, 0.16), transparent),
    $color-primary-50;

  p {
    font-size: $fs-xl;
    color: $color-primary-700;
    letter-spacing: 0.1em;
  }
  span {
    display: block;
    margin-top: 6px;
    font-size: $fs-xs;
    color: $color-ink-500;
  }
  // 间隔号单独走 sans：毛笔字体缺 U+00B7 会渲染成满 em 黑盒。
  // 选择器带上 p 提升特异性，盖过上面的通用 .ink-banner span
  p &__dot {
    display: inline;
    margin: 0 0.15em;
    font-family: $font-sans;
    font-size: 0.5em;
    font-weight: 400;
    color: inherit;
    vertical-align: middle;
  }
}

// 方法论三圆
.circle-row {
  display: flex;
  justify-content: center;
  gap: $sp-2;
}
.approach-circle {
  flex: 1;
  aspect-ratio: 1;
  max-width: 148px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: $sp-3;

  &.is-primary {
    background: radial-gradient(circle at 35% 30%, $color-primary-100, $color-primary-200);
    color: $color-primary-700;
  }
  &.is-jade {
    background: radial-gradient(circle at 35% 30%, $color-jade-100, $color-jade-200);
    color: $color-jade-700;
  }
  &.is-ochre {
    background: radial-gradient(circle at 35% 30%, $color-ochre-50, $color-ochre-100);
    color: $color-ochre-700;
  }

  h3 {
    font-size: $fs-md;
    margin: 6px 0 4px;
  }
  p {
    font-size: 11px;
    line-height: 1.7;
    color: $color-ink-600;
  }
}
.circle-foot {
  margin-top: $sp-5;
  text-align: center;
  font-size: $fs-sm;
  color: $color-primary-700;
  letter-spacing: 0.06em;
}

// 平台价值
.value-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: $sp-4;
}
.value-item {
  display: flex;
  gap: $sp-3;
  align-items: center;

  :deep(.cat-cover) {
    width: 84px;
    min-width: 84px;
    border-radius: $radius-base;
  }

  &__glyph {
    font-size: $fs-2xl;
    color: rgba(255, 254, 251, 0.92);
  }
  h3 {
    font-size: $fs-base;
    color: $color-ink-900;
    margin-bottom: 4px;
  }
  p {
    font-size: $fs-xs;
    color: $color-ink-500;
    line-height: 1.7;
    white-space: pre-line;
  }
}
.value-quote {
  margin-top: $sp-5;
  padding: $sp-4;
  border-top: 1px dashed $color-paper-300;
  text-align: center;
  font-size: $fs-md;
  line-height: 1.9;
  color: $color-primary-700;
}

// 技术方案
.tech-stack {
  display: flex;
  flex-direction: column;
  gap: $sp-3;
}
.tech-layer {
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    gap: $sp-3;
    padding: $sp-2 $sp-4;
    background: $color-primary-50;
    strong {
      font-size: $fs-sm;
      color: $color-primary-700;
    }
    span {
      font-size: 11px;
      color: $color-ink-400;
    }
  }

  &__items {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
    gap: $sp-2;
    padding: $sp-3;
  }
}
.tech-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  color: $color-primary-500;

  strong {
    font-size: $fs-xs;
    color: $color-ink-800;
  }
  em {
    font-style: normal;
    font-size: 10px;
    color: $color-ink-400;
    line-height: 1.4;
  }
}
.tech-foot {
  margin-top: $sp-4;
  text-align: center;
  font-size: $fs-sm;
  color: $color-jade-700;
}

// 共建模式
.college-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: $sp-3;
  align-items: stretch;
}
.college-card {
  position: relative;
  padding: $sp-4;
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;

  &.is-primary {
    background: $color-primary-50;
    .college-card__badge {
      color: $color-primary-600;
      background: #fff;
    }
  }
  &.is-cinnabar {
    background: $color-cinnabar-50;
    .college-card__badge {
      color: $color-cinnabar-600;
      background: #fff;
    }
  }

  &__badge {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    @include flex-center;
    margin-bottom: $sp-2;
  }
  h3 {
    font-size: $fs-base;
    color: $color-ink-900;
  }
  &__tag {
    font-size: 11px;
    color: $color-ink-400;
    margin: 2px 0 $sp-3;
  }
  li {
    position: relative;
    padding-left: $sp-4;
    margin-bottom: 8px;
    font-size: $fs-xs;
    color: $color-ink-700;
    line-height: 1.6;
    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 7px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: $color-primary-400;
    }
  }
  &__cross {
    position: absolute;
    top: 50%;
    right: -20px;
    transform: translateY(-50%);
    z-index: 1;
    color: $color-primary-600;
  }
}
.college-foot {
  margin-top: $sp-5;
  text-align: center;
  font-size: $fs-sm;
  color: $color-primary-700;
}

// 三年规划
.roadmap-card {
  margin-top: $sp-5;
  padding: $sp-6;

  &__head {
    @include flex-between;
    margin-bottom: $sp-6;
    h2 {
      display: flex;
      align-items: center;
      gap: $sp-3;
      font-size: $fs-xl;
      color: $color-ink-900;
    }
    p {
      font-size: $fs-sm;
      color: $color-ink-500;
    }
  }

  &__closing {
    margin-top: $sp-6;
    text-align: right;
    font-size: $fs-xl;
    color: $color-primary-700;
  }
}

.roadmap {
  display: flex;
  align-items: stretch;
  gap: $sp-3;

  &__year {
    flex: 1;
    min-width: 0;
    padding: $sp-5;
    border-radius: $radius-lg;
    background: $color-paper-100;
    border-top: 4px solid $color-primary-400;

    &.is-jade {
      border-top-color: $color-jade-500;
    }
    &.is-ochre {
      border-top-color: $color-ochre-500;
    }
  }

  &__year-head {
    display: flex;
    gap: $sp-3;
    align-items: center;
    margin-bottom: $sp-4;
    h3 {
      font-size: $fs-base;
      color: $color-ink-900;
      line-height: 1.5;
    }
    p {
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }

  &__no {
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-sm;
    font-weight: 700;
    color: #fff;
    background: $color-primary-500;
  }
  &__badge {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-xl;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
  }
  .is-jade &__badge {
    background: linear-gradient(145deg, $color-jade-400, $color-jade-700);
  }
  .is-ochre &__badge {
    background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700);
  }

  &__checks {
    li {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      margin-bottom: 10px;
      font-size: $fs-xs;
      line-height: 1.6;
      color: $color-ink-700;
      svg {
        flex-shrink: 0;
        margin-top: 2px;
        color: $color-jade-600;
      }
    }
  }

  &__stats {
    display: flex;
    justify-content: space-between;
    gap: $sp-2;
    margin-top: $sp-4;
    padding-top: $sp-4;
    border-top: 1px dashed $color-paper-300;
    strong {
      display: block;
      font-size: $fs-lg;
      color: $color-primary-700;
      font-family: $font-song;
    }
    span {
      font-size: 11px;
      color: $color-ink-400;
    }
  }

  &__arrow {
    align-self: center;
    flex-shrink: 0;
    color: $color-primary-300;
  }
}

// 锚点三卡（页脚 使用帮助/内容规范/联系我们 落点）
.anchor-band {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-5;
  margin-top: $sp-5;
  scroll-margin-top: calc(#{$header-height} + #{$sp-4});
}
.anchor-card {
  padding: $sp-5;

  &__icon {
    width: 44px;
    height: 44px;
    border-radius: $radius-base;
    @include flex-center;
    color: #fff;
    margin-bottom: $sp-3;
    background: linear-gradient(135deg, $color-primary-400, $color-primary-600);

    &--jade {
      background: linear-gradient(135deg, $color-jade-400, $color-jade-600);
    }
    &--ochre {
      background: linear-gradient(135deg, $color-ochre-300, $color-ochre-700);
    }
  }

  h2 {
    font-size: $fs-md;
    color: $color-ink-900;
    margin-bottom: $sp-3;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: $sp-2;
    li {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      font-size: $fs-sm;
      line-height: 1.7;
      color: $color-ink-600;
      svg {
        flex-shrink: 0;
        margin-top: 4px;
        color: $color-primary-500;
      }
    }
  }
}

@include respond-to(lg) {
  .about-grid,
  .anchor-band {
    grid-template-columns: 1fr;
  }
  .roadmap {
    flex-direction: column;
  }
  .roadmap__arrow {
    transform: rotate(90deg);
  }
  .roadmap-card__closing {
    text-align: center;
  }
}

@include respond-to(md) {
  .about-hero {
    min-height: 220px;
  }
  .about-hero__title {
    font-size: 40px;
  }
  .about-hero__slogan {
    font-size: $fs-md;
  }
  .position-grid,
  .value-grid {
    grid-template-columns: 1fr 1fr;
  }
  .circle-row {
    flex-direction: column;
    align-items: center;
  }
  .approach-circle {
    max-width: 220px;
    width: 100%;
  }
  .college-row {
    grid-template-columns: 1fr;
    .college-card__cross {
      top: auto;
      bottom: -18px;
      right: 50%;
      transform: translateX(50%) rotate(90deg);
    }
  }
  .roadmap-card {
    padding: $sp-4;
  }
  .roadmap-card__head {
    flex-direction: column;
    align-items: flex-start;
    gap: $sp-2;
  }
}
</style>
