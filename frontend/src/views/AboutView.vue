<script setup lang="ts">
// 关于我们（原型 PC5 / M7）：平台介绍、定位、价值、技术方案、共建模式、三年规划
// 视觉对齐静态高保真参考 高度还原前端界面/about.html + assets/css/about.css
import { computed } from 'vue'
import PageHero from '@/components/ink/PageHero.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import valueCulture from '@/assets/images/about/landmark-red-pavilion.jpeg'
import valueEducation from '@/assets/images/about/value-graduation.jpeg'
import valueSociety from '@/assets/images/about/entry-yimeng-village.jpeg'
import valueEconomy from '@/assets/images/about/value-pottery.jpeg'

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

// 价值卡配图：对齐参考 ABOUT_VALUES 的 extras 实拍图（按分类键映射，纯展示）
const valueImages: Record<string, string> = {
  festival: valueCulture,
  innovation: valueEducation,
  street: valueSociety,
  food: valueEconomy,
}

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

// 手机版7 原型技术卡仅保留 6 格（对齐参考 about.js TECH_MOBILE_KEEP 及其排序）
const techMobileKeep = ['云计算与存储', '多模态内容识别', '知识图谱', '用户共建', '数据安全', '开放API']
function techKeepClass(label: string): string {
  const idx = techMobileKeep.indexOf(label.replace(/\s+/g, ''))
  return idx > -1 ? `js-tech-keep js-tech-keep--${idx + 1}` : ''
}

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

// 移动版短文案（对齐参考 data.js ABOUT_ROADMAP 的 mtitle/mchecks，纯展示派生）
const roadmapMobileChecks: string[][] = [
  ['完成核心区域文化数据采集与整理', '建设齐鲁文化地图与基础数据库', '上线平台1.0版本'],
  ['推广至全省16地市，完善内容体系', '打造AI助手与特色数字展馆', '建立高校、地方、社会共建机制'],
  ['产出系列数字文化产品与课程', '打造可持续的商业与公益模式', '成为全国有影响力的乡土文化平台'],
]
const roadmapView = computed(() =>
  roadmap.map((y, i) => ({
    ...y,
    mtitle: `第${y.no}年 · ${y.title.split(' · ')[0]}`,
    mchecks: roadmapMobileChecks[i] ?? y.checks.slice(0, 3),
  })),
)
</script>

<template>
  <div class="about-page">
    <!-- 命名大 Hero（对齐 about.html data-hero：关于我们 / 齐鲁章 / slogan / sub） -->
    <PageHero
      title="关于我们"
      seal="齐鲁"
      subtitle="让齐鲁的故事，被更多人看见"
      sub="用数字技术守护乡土记忆　用青年力量传承文化基因"
    />

    <main class="container about-wrap">
      <!-- 第一行：平台介绍 / 平台定位 / 三理念 -->
      <div class="about-grid about-grid--3">
        <section class="card panel about-card about-card--intro">
          <div class="panel__head">
            <span class="panel__icon panel__icon--mountain"><InkIcon name="mountain" :size="18" /></span>
            <div>
              <h2>平台介绍</h2>
              <p class="about-card__sub intro-tags">收集 · 整理 · 连接 · 传承 · 创造</p>
            </div>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <p class="about-intro__text">
            齐鲁拾遗是面向齐鲁大地的乡土活态文化数字中枢，通过人工智能、在地化采集与共建式协作，收集、整理、展示和传播山东各地的历史文化、民俗风情、非遗技艺、乡土记忆与当代生活，让民间的声音被看见，让齐鲁的故事被续写。
          </p>
          <div class="about-ink">
            <p class="brush-title">拾遗见山河<br />数字续文脉</p>
          </div>
        </section>

        <section class="card panel about-card about-card--position">
          <div class="panel__head panel__head--side">
            <span class="panel__icon panel__icon--target"><InkIcon name="target" :size="18" /></span>
            <div>
              <h2>平台定位</h2>
              <p class="about-card__sub sub-desk">山东乡土文化的数字化传承与创新平台</p>
            </div>
            <p class="panel__sub-m">山东乡土文化的数字化传承与创新平台</p>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <div class="position-grid">
            <div v-for="p in positionItems" :key="p.title" class="position-item">
              <span class="position-item__icon" :class="`position-item__icon--${p.tone}`"><InkIcon :name="p.icon" :size="27" /></span>
              <b>{{ p.title }}</b>
              <small v-for="line in p.desc.split('\n')" :key="line">{{ line }}</small>
            </div>
          </div>
          <div class="about-banner">
            <b class="brush-title">根植齐鲁<i class="brush-sep" aria-hidden="true">·</i>面向未来</b>
            <span>做有温度、有深度、有生命力的中国乡土文化数字平台</span>
          </div>
        </section>

        <section class="card panel about-card about-card--mode">
          <div class="panel__head panel__head--side">
            <span class="panel__icon panel__icon--jade"><InkIcon name="share" :size="18" /></span>
            <div>
              <h2>人工智能 + 在地化 + 共建式</h2>
              <p class="about-card__sub sub-desk">以新技术激活在地文化 · 以共建模式汇聚社会力量</p>
            </div>
            <p class="panel__sub-m">以新技术激活在地文化 · 以共建模式汇聚社会力量</p>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <div class="mode-circles">
            <div v-for="c in approachCircles" :key="c.title" class="mode-circle" :class="`mode-circle--${c.tone}`">
              <span class="mode-circle__icon"><InkIcon :name="c.icon" :size="20" /></span>
              <b>{{ c.title }}</b>
              <small v-for="(line, i) in c.lines" :key="i">{{ line }}</small>
            </div>
          </div>
          <div class="about-ink about-ink--mode" aria-hidden="true">
            <p class="mode-foot brush-title">技术服务文化<i class="brush-sep">·</i>青年连接乡土<i class="brush-sep">·</i>众人共建未来</p>
          </div>
        </section>
      </div>

      <!-- 第二行：平台价值 / 技术方案 / 共建模式 -->
      <div class="about-grid about-grid--3">
        <section class="card panel about-card about-card--value">
          <div class="panel__head">
            <span class="panel__icon panel__icon--diamond"><InkIcon name="gem" :size="18" /></span>
            <div>
              <h2>平台价值</h2>
              <p class="about-card__sub">让文化被看见，让乡土更有力量</p>
            </div>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <div class="value-grid">
            <div v-for="v in platformValues" :key="v.title" class="value-item">
              <img :src="valueImages[v.categoryKey]" :alt="v.title" loading="lazy" />
              <div>
                <b>{{ v.title }}</b>
                <small v-for="line in v.desc.split('\n')" :key="line">{{ line }}</small>
              </div>
            </div>
          </div>
          <p class="value-quote brush-title">“让传统在当代生活中生长，让乡土文化成为未来的生态。”</p>
        </section>

        <section class="card panel about-card about-card--tech">
          <div class="panel__head">
            <span class="panel__icon panel__icon--gear"><InkIcon name="cog" :size="18" /></span>
            <div>
              <h2>技术方案</h2>
              <p class="about-card__sub">构建安全、开放、智能、可持续的技术体系</p>
            </div>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <div class="tech-layers">
            <div v-for="layer in techLayers" :key="layer.layer" class="tech-layer">
              <div class="tech-layer__label">
                <b>{{ layer.layer }}</b>
                <small>{{ layer.layerSub }}</small>
              </div>
              <div class="tech-layer__cells" :style="{ gridTemplateColumns: `repeat(${layer.items.length}, 1fr)` }">
                <div v-for="item in layer.items" :key="item.label" class="tech-cell" :class="techKeepClass(item.label)">
                  <InkIcon :name="item.icon" :size="20" />
                  <b>{{ item.label }}</b>
                  <small v-if="item.sub">{{ item.sub }}</small>
                </div>
              </div>
            </div>
          </div>
          <p class="tech-foot brush-title">用数字技术，筑牢文化传承的底座</p>
        </section>

        <section class="card panel about-card about-card--partner">
          <div class="panel__head panel__head--side">
            <span class="panel__icon panel__icon--ochre"><InkIcon name="school" :size="18" /></span>
            <div>
              <h2>共建模式</h2>
              <p class="about-card__sub sub-desk">校地协同 · 产教融合 · 共建共享</p>
            </div>
            <p class="panel__sub-m">校地协同 · 产教融合 · 共建共享</p>
            <span class="panel__chev" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </span>
          </div>
          <div class="partner-box">
            <template v-for="(c, i) in colleges" :key="c.name">
              <span v-if="i === 1" class="partner-cross" aria-hidden="true">✕</span>
              <div class="partner-card" :class="i === 0 ? 'partner-card--a' : 'partner-card--b'">
                <div class="partner-card__head">
                  <span class="partner-emblem brush-title">{{ c.name.charAt(0) }}</span>
                  <div class="partner-card__name">
                    <b>{{ c.name }}</b>
                    <small>（{{ c.tag }}）</small>
                  </div>
                </div>
                <ul>
                  <li v-for="b in c.bullets" :key="b">{{ b }}</li>
                </ul>
              </div>
            </template>
          </div>
          <div class="about-ink about-ink--campus">
            <p class="brush-title">文理融合<i class="brush-sep" aria-hidden="true">·</i>知行合一<i class="brush-sep" aria-hidden="true">·</i>共建齐鲁文化新生态</p>
          </div>
        </section>
      </div>

      <!-- 三年发展规划 -->
      <section class="card panel about-roadmap">
        <div class="panel__head about-roadmap__head panel__head--side">
          <span class="panel__icon"><InkIcon name="grid" :size="18" /></span>
          <div>
            <h2>三年发展规划</h2>
            <p class="about-card__sub sub-desk">分阶段 · 可落地 · 能持续 · 见成效</p>
          </div>
          <p class="panel__sub-m">让齐鲁文化走向更远的未来</p>
          <span class="panel__chev" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
          </span>
        </div>
        <div class="roadmap-flow">
          <template v-for="(y, i) in roadmapView" :key="y.no">
            <div v-if="i > 0" class="road-arrow" aria-hidden="true"><InkIcon name="arrowRight" :size="24" /></div>
            <div class="road-year">
              <div class="road-year__head">
                <span
                  class="road-glyph"
                  :class="[`road-glyph--${y.tone}`, { 'road-glyph--wide': y.badge.length > 1 }]"
                  :data-num="y.no"
                >
                  <small>第{{ y.no }}年</small><b class="brush-title">{{ y.badge }}</b>
                </span>
                <div>
                  <p class="road-year__title road-year__title--d">{{ y.title }}</p>
                  <p class="road-year__title road-year__title--m">{{ y.mtitle }}</p>
                  <p class="road-year__date">{{ y.date }}</p>
                </div>
              </div>
              <ul class="road-year__checks road-year__checks--d">
                <li v-for="c in y.checks" :key="c">{{ c }}</li>
              </ul>
              <ul class="road-year__checks road-year__checks--m">
                <li v-for="c in y.mchecks" :key="c">{{ c }}</li>
              </ul>
              <div class="road-year__stats">
                <div v-for="s in y.stats" :key="s.label" class="road-stat">
                  <b>{{ s.value }}</b>
                  <small>{{ s.label }}</small>
                </div>
              </div>
            </div>
          </template>
        </div>
        <p class="roadmap-aside brush-title" aria-hidden="true">三年深耕<br />让齐鲁文化走向更远的未来</p>
      </section>

      <!-- 帮助 / 规范 / 联系（页脚锚点落点，Vue 现有功能块，参考页无此区块） -->
      <section class="anchor-band">
        <article id="help" class="card anchor-card">
          <span class="anchor-card__icon"><InkIcon name="chat" :size="18" /></span>
          <h2>使用帮助</h2>
          <ul>
            <li>在文化条目页浏览田野记录、地图位置与讨论区</li>
            <li>登录后可投稿条目、认领开放续写任务</li>
            <li>AI 助手支持文化问答，回答附条目出处</li>
            <li>文化地图支持省 → 市 → 区县三级下钻</li>
          </ul>
        </article>
        <article id="rules" class="card anchor-card">
          <span class="anchor-card__icon anchor-card__icon--jade"><InkIcon name="seal" :size="18" /></span>
          <h2>内容规范</h2>
          <ul>
            <li>投稿须为原创或已注明出处，尊重口述人与村落意愿</li>
            <li>田野记录需注明时间、地点与资料来源</li>
            <li>教师策展团队审核通过后方可公开发布</li>
            <li>禁止发布涉密、不实或伤害乡土情感的内容</li>
          </ul>
        </article>
        <article id="contact" class="card anchor-card">
          <span class="anchor-card__icon anchor-card__icon--ochre"><InkIcon name="mail" :size="18" /></span>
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

// 选择器与 高度还原前端界面/assets/css/about.css + components.css(panel) 逐条对应；
// 断点原生 @media 1280 / 1180 / 860，与参考一致。

.about-page {
  padding-bottom: $sp-12;
}

// 毛笔字体缺 U+00B7：间隔号降字号走 sans（同 PageHero / 旧 ink-banner 口径）
.brush-sep {
  font-family: $font-sans;
  font-style: normal;
  font-size: 0.5em;
  font-weight: 400;
  margin: 0 0.15em;
  vertical-align: middle;
  color: inherit;
}

/* ---------- 面板头（components.css .panel__head） ---------- */
// 手机版7 专属元素：桌面原型无 chevron、无侧置副标题、无移动短文案。
// 双类名提特异性，避免被 .road-year__checks 的 display:flex 同特异性反超
.panel__chev { display: none; }
.panel__sub-m { display: none; }
.road-year__title.road-year__title--m,
.road-year__checks.road-year__checks--m { display: none; }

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

  .panel__icon {
    width: 32px;
    height: 32px;
    border-radius: $radius-base;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
    flex: none;

    svg { width: 18px; height: 18px; }
  }
}

/* 头部图标配色变体（与参考同特异性关系：.panel__head .panel__icon 基准优先） */
.panel__icon--mountain { background: linear-gradient(145deg, $color-primary-400, $color-primary-700); }
.panel__icon--target { background: linear-gradient(145deg, $color-primary-400, $color-primary-700); }
.panel__icon--diamond { background: linear-gradient(145deg, #4d88ae, $color-primary-700); }
.panel__icon--gear { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }

/* ---------- 三列网格 ---------- */
.about-wrap {
  margin-top: 22px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.about-grid {
  display: grid;
  gap: 18px;
  align-items: stretch;

  > * { min-width: 0; }
}
.about-grid--3 { grid-template-columns: 1fr 1.16fr 1.16fr; }
.about-card {
  display: flex;
  flex-direction: column;
  padding: 22px 22px 20px;

  > .panel__head { align-items: flex-start; }
}
.about-card__sub {
  margin-top: 3px;
  font-size: 12.5px;
  color: $color-ink-500;
  line-height: 1.5;
}

/* ---------- 平台介绍 ---------- */
.about-intro__text {
  margin-top: 14px;
  font-size: 13.5px;
  line-height: 2;
  color: $color-ink-700;
  text-align: justify;
}
.about-ink {
  position: relative;
  margin-top: auto;
  padding-top: 16px;

  // 石像望亭水墨横幅（参考 about-banner-1.jpeg）
  &::before {
    content: '';
    display: block;
    height: 118px;
    border-radius: $radius-lg;
    background: url('@/assets/images/about/about-banner-1.jpeg') center/cover no-repeat;
    border: 1px solid rgba(31, 85, 122, 0.1);
  }

  p {
    position: absolute;
    right: 20px;
    top: 26px;
    margin: 0;
    text-align: right;
    font-size: 21px;
    letter-spacing: 0.12em;
    color: $color-primary-800;
    line-height: 1.7;
    text-shadow: 0 1px 8px rgba(255, 255, 255, 0.85);
  }
}
// 三理念卡底部纯山水横幅：桌面 column-reverse（原型5），移动端改绝对叠放（手机版7）
.about-ink--mode {
  display: flex;
  flex-direction: column-reverse;
  padding-top: 12px;

  &::before {
    height: 96px;
    background-image: url('@/assets/images/about/about-banner-2.jpeg');
  }
}

/* ---------- 平台定位 ---------- */
.position-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}
.position-item {
  text-align: center;
  min-width: 0;

  b {
    display: block;
    font-size: 13.5px;
    color: $color-ink-900;
    white-space: nowrap;
  }
  small {
    display: block;
    margin-top: 3px;
    font-size: 11.5px;
    line-height: 1.5;
    color: $color-ink-500;
  }
}
.position-item__icon {
  width: 60px;
  height: 60px;
  margin: 0 auto 9px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;

  svg { width: 27px; height: 27px; }
}
.position-item__icon--primary { background: linear-gradient(145deg, $color-primary-400, $color-primary-700); }
.position-item__icon--jade { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }
.position-item__icon--ochre { background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700); }
// Vue 现有数据第四项为朱砂调（参考数据为 ochre），按同规格补变体
.position-item__icon--cinnabar { background: linear-gradient(145deg, $color-cinnabar-400, $color-cinnabar-600); }

.about-banner {
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: $radius-lg;
  text-align: center;
  background:
    radial-gradient(220px 60px at 50% 0%, rgba(125, 170, 200, 0.25), transparent 75%),
    linear-gradient(160deg, rgba(214, 229, 239, 0.8), rgba(237, 247, 244, 0.6));
  border: 1px solid rgba(31, 85, 122, 0.1);

  b {
    display: block;
    font-family: $font-brush;
    font-size: 22px;
    font-weight: 400;
    letter-spacing: 0.1em;
    color: $color-primary-800;
  }
  span {
    display: block;
    margin-top: 4px;
    font-size: 12.5px;
    color: $color-ink-600;
  }
}

/* ---------- 三理念水彩圆 ---------- */
.mode-circles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 10px;
}
.mode-circle {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 12px 8px;
  min-width: 0;

  + .mode-circle { margin-left: -12%; }

  b {
    margin-top: 6px;
    font-size: 15px;
    color: $color-ink-900;
    white-space: nowrap;
  }
  small {
    font-size: 11px;
    line-height: 1.6;
    color: $color-ink-600;
    margin-top: 3px;
  }
}
.mode-circle--primary {
  background: radial-gradient(circle at 42% 38%, rgba(125, 170, 200, 0.55), rgba(214, 229, 239, 0.82) 72%);
}
.mode-circle--jade {
  background: radial-gradient(circle at 45% 38%, rgba(116, 192, 176, 0.5), rgba(210, 236, 229, 0.82) 72%);
}
.mode-circle--ochre {
  background: radial-gradient(circle at 45% 38%, rgba(217, 177, 119, 0.52), rgba(250, 243, 232, 0.9) 72%);
}
.mode-circle__icon {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #fff;

  svg { width: 20px; height: 20px; }
}
.mode-circle--primary .mode-circle__icon { background: linear-gradient(145deg, $color-primary-400, $color-primary-700); }
.mode-circle--jade .mode-circle__icon { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }
.mode-circle--ochre .mode-circle__icon { background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700); }
.mode-foot {
  margin-top: 14px;
  text-align: center;
  font-family: $font-brush;
  font-size: 17px;
  letter-spacing: 0.08em;
  color: $color-primary-800;
}

/* ---------- 平台价值 ---------- */
.value-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 14px;
}
.value-item {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;

  img {
    width: 62px;
    height: 62px;
    border-radius: $radius-base;
    object-fit: cover;
    flex: none;
    border: $border-light;
  }
  b {
    display: block;
    font-size: 13.5px;
    color: $color-ink-900;
  }
  small {
    display: block;
    margin-top: 3px;
    font-size: 11.5px;
    line-height: 1.5;
    color: $color-ink-500;
  }
}
.value-quote {
  margin: auto 0 0;
  padding-top: 16px;
  text-align: center;
  font-family: $font-brush;
  font-size: 17px;
  line-height: 1.8;
  letter-spacing: 0.05em;
  color: $color-primary-800;
}

/* ---------- 技术方案分层 ---------- */
.tech-layers {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.tech-layer {
  display: flex;
  gap: 10px;
  align-items: stretch;
  padding: 10px;
  border-radius: $radius-base;
  background: $color-primary-50;
  border: 1px solid rgba(31, 85, 122, 0.1);
}
.tech-layer__label {
  flex: none;
  width: 78px;
  border-right: 2px solid $color-primary-200;
  padding-right: 8px;
  display: flex;
  flex-direction: column;
  justify-content: center;

  b {
    font-size: 13.5px;
    color: $color-primary-800;
    white-space: nowrap;
  }
  small {
    font-size: 11px;
    color: $color-ink-500;
    margin-top: 2px;
    line-height: 1.4;
  }
}
.tech-layer__cells {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 8px;
}
.tech-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 3px;
  padding: 8px 4px;
  border-radius: $radius-sm;
  background: rgba(255, 254, 251, 0.9);
  border: $border-light;
  min-width: 0;

  svg { width: 20px; height: 20px; color: $color-primary-600; }
  b { font-size: 12px; color: $color-ink-800; line-height: 1.35; }
  small { font-size: 10.5px; color: $color-ink-500; line-height: 1.35; }
}
.tech-foot {
  margin-top: 14px;
  text-align: center;
  font-family: $font-brush;
  font-size: 17px;
  color: $color-primary-800;
  letter-spacing: 0.08em;
}

/* ---------- 共建模式 ---------- */
.partner-box {
  display: grid;
  grid-template-columns: 1fr 26px 1fr;
  gap: 8px;
  align-items: center;
  margin-top: 14px;
}
.partner-cross {
  font-size: 22px;
  font-weight: 800;
  color: $color-primary-600;
  text-align: center;
}
.partner-card {
  padding: 14px 12px;
  border-radius: $radius-lg;
  min-width: 0;
}
.partner-card--a { background: $color-primary-50; border: 1px solid rgba(31, 85, 122, 0.14); }
.partner-card--b { background: $color-jade-50; border: 1px solid rgba(53, 138, 122, 0.16); }
.partner-card__head { display: flex; align-items: center; gap: 9px; }
.partner-emblem {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex: none;
  font-family: $font-brush;
  font-size: 19px;
  color: #fff;
  background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
}
.partner-card--b .partner-emblem { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }
.partner-card__name {
  b { display: block; font-size: 13px; color: $color-ink-900; line-height: 1.4; }
  small { font-size: 11px; color: $color-ink-500; }
}
.partner-card ul { margin-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.partner-card li {
  position: relative;
  padding-left: 13px;
  font-size: 12px;
  line-height: 1.5;
  color: $color-ink-700;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 7px;
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: $color-primary-500;
  }
}
.partner-card--b li::before { background: $color-jade-500; }
// 校园实景横幅，金句在图上方独立成行（参考右下卡）
.about-ink--campus {
  margin-top: 14px;
  padding-top: 0;

  &::before {
    height: 92px;
    background: url('@/assets/images/about/about-banner-campus.jpeg') center/cover no-repeat;
  }
  p {
    position: static;
    margin: 0 0 10px;
    text-align: center;
    font-size: 16px;
    text-shadow: none;
  }
}

/* ---------- 三年规划 ---------- */
.about-roadmap { position: relative; padding: 24px 26px; }
.about-roadmap__head { margin-bottom: 18px; }
.roadmap-flow {
  display: grid;
  grid-template-columns: 1fr 30px 1fr 30px 1fr;
  align-items: start;
}
.road-year { min-width: 0; }
.road-year__head { display: flex; align-items: center; gap: 12px; }
.road-glyph {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: none;
  color: #fff;
  box-shadow: 0 8px 18px rgba(28, 43, 51, 0.14);

  small {
    font-family: $font-sans;
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.2;
    opacity: 0.92;
  }
  b {
    font-family: $font-brush;
    font-size: 25px;
    font-weight: 400;
    line-height: 1.25;
    color: #fff;
  }
}
.road-glyph--wide b { font-size: 18px; }
.road-glyph--primary { background: linear-gradient(145deg, $color-primary-400, $color-primary-700); }
.road-glyph--jade { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }
.road-glyph--ochre { background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700); }
.road-year__title { font-size: 14.5px; font-weight: 800; color: $color-ink-900; line-height: 1.4; }
.road-year__date { margin-top: 2px; font-size: 12px; color: $color-primary-600; font-weight: 700; }
.road-year__checks {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;

  li {
    position: relative;
    padding-left: 20px;
    font-size: 12.5px;
    line-height: 1.55;
    color: $color-ink-700;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 2px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: $color-jade-500 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 12.5 4.5 4.5L19 7'/%3E%3C/svg%3E") center/9px no-repeat;
    }
  }
}
.road-year__stats {
  margin-top: 14px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.road-stat {
  padding: 8px 4px;
  text-align: center;
  border-radius: $radius-sm;
  background: $color-primary-50;

  b { display: block; font-size: 16px; color: $color-primary-700; }
  small { font-size: 11px; color: $color-ink-500; }
}
.road-arrow {
  display: grid;
  place-items: center;
  padding-top: 18px;
  color: $color-jade-500;

  svg { width: 24px; height: 24px; }
}
.roadmap-aside {
  position: absolute;
  right: 30px;
  bottom: 26px;
  writing-mode: vertical-rl;
  font-family: $font-brush;
  font-size: 18px;
  line-height: 1.9;
  letter-spacing: 0.14em;
  color: rgba(44, 62, 72, 0.72);
}
// 为绝对定位的竖排文案预留右侧留白，避免压住第 3 年统计卡
@include respond-from(laptop) {
  .roadmap-flow { margin-right: 118px; }
}

/* ---------- 锚点三卡（页脚 使用帮助/内容规范/联系我们 落点，Vue 现有功能块） ---------- */
.anchor-band {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.anchor-card {
  padding: 22px 22px 20px;
  scroll-margin-top: calc(#{$header-height} + #{$sp-4});

  &__icon {
    width: 32px;
    height: 32px;
    border-radius: $radius-base;
    display: grid;
    place-items: center;
    color: #fff;
    margin-bottom: 10px;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);

    &--jade { background: linear-gradient(145deg, $color-jade-400, $color-jade-600); }
    &--ochre { background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700); }
  }

  h2 {
    font-size: 18px;
    font-weight: 800;
    color: $color-ink-900;
    margin-bottom: 12px;
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 7px;

    li {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      font-size: 12.5px;
      line-height: 1.55;
      color: $color-ink-700;

      svg {
        flex-shrink: 0;
        margin-top: 3px;
        color: $color-primary-500;
      }
    }
  }
}

/* ================================================================
 * 响应式（对齐 about.css 断点）
 * ================================================================ */
@media (max-width: 1280px) {
  .about-grid--3 {
    grid-template-columns: 1fr 1fr;

    .about-card:first-child { grid-column: 1 / -1; }
  }
}

@include respond-to(laptop) {
  .about-grid--3 {
    grid-template-columns: 1fr;

    .about-card:first-child { grid-column: auto; }
  }
  .roadmap-aside { display: none; }
  .anchor-band { grid-template-columns: 1fr; }
}

@include respond-to(tablet) {
  // 手机版7：关于页 Hero 标题降到 38px（about.css .page-about 页级覆盖）
  :deep(.page-hero .page-hero__title) {
    font-size: 38px;
    gap: 8px;
  }

  /* ---- 外壳：两列网格，grid 容器去盒让卡片直接参与排布 ---- */
  .about-wrap {
    margin-top: 14px;
    gap: 10px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    overflow-x: clip;
  }
  .about-grid { display: contents; }
  .about-card { width: auto; padding: 13px 11px; }
  .about-wrap .about-grid--3 .about-card--intro,
  .about-wrap .about-grid--3 .about-card--position,
  .about-wrap .about-grid--3 .about-card--mode,
  .about-wrap .about-grid--3 .about-card--partner { grid-column: 1 / -1; }
  .about-wrap .about-roadmap { grid-column: 1 / -1; }
  // 手机版7：平台价值（左）与技术方案（右）同排半宽两栏
  .about-wrap .about-grid--3 .about-card--value { grid-column: 1; grid-row: auto; }
  .about-wrap .about-grid--3 .about-card--tech { grid-column: 2; grid-row: auto; }
  .about-roadmap { padding: 14px 11px; }
  .anchor-band { grid-column: 1 / -1; grid-template-columns: 1fr; gap: 10px; }

  /* ---- 卡头：去渐变方块改线性蓝图标，右侧 chevron ---- */
  .about-wrap .panel__icon {
    width: 28px;
    height: 28px;
    background: none;
    color: $color-primary-700;

    svg { width: 25px; height: 25px; }
  }
  .panel__head {
    gap: 7px;
    margin-bottom: 10px;

    h2 { font-size: 16px; line-height: 1.3; }
  }
  .about-card__sub { margin-top: 2px; font-size: 11px; }
  .panel__chev {
    display: inline-grid;
    place-items: center;
    margin-left: auto;
    align-self: center;
    color: $color-primary-500;

    svg { width: 18px; height: 18px; }
  }
  // 侧置副标题：桌面堆叠副标题隐藏，移动版右贴 chevron
  .panel__head--side .sub-desk { display: none; }
  .panel__sub-m {
    display: block;
    margin-left: auto;
    max-width: 46%;
    font-size: 10.5px;
    line-height: 1.45;
    color: $color-ink-500;
    text-align: right;
  }
  .panel__head--side .panel__chev { margin-left: 5px; }
  // 定位/共建/规划副标题单行容得下，禁止换行
  .about-card--position .panel__sub-m,
  .about-card--partner .panel__sub-m,
  .about-roadmap .panel__sub-m { max-width: none; white-space: nowrap; font-size: 9.5px; }
  // 三理念标题与副标题都长：标题不换行，副标题限宽两行
  .about-card--mode .panel__head h2 { font-size: 13px; white-space: nowrap; }
  .about-card--mode .panel__sub-m { max-width: 132px; font-size: 9px; line-height: 1.4; }

  /* ---- 平台介绍：无标签行，横幅淡化为远山水墨，笔触右叠 ---- */
  .intro-tags { display: none; }
  .about-intro__text { margin-top: 4px; font-size: 12.5px; line-height: 1.95; }
  .about-ink {
    margin-top: 10px;
    padding-top: 0;

    &::before { height: 82px; opacity: 0.32; }
    p {
      top: 16px;
      right: 12px;
      font-size: 15px;
      line-height: 1.7;
    }
  }

  /* ---- 平台定位：四圆一行，隐藏桌面“根植齐鲁”横幅 ---- */
  .about-banner { display: none; }
  .position-grid { gap: 4px; margin-top: 12px; }
  .position-item__icon {
    width: 44px;
    height: 44px;

    svg { width: 20px; height: 20px; }
  }
  .position-item b { font-size: 11.5px; }
  .position-item small { font-size: 9.5px; line-height: 1.45; }

  /* ---- 三理念水彩圆：缩小减重叠，笔触叠在山水横幅右上 ---- */
  .mode-circles { margin-top: 6px; }
  .mode-circle + .mode-circle { margin-left: -8%; }
  .mode-circle__icon { width: 30px; height: 30px; }
  .mode-circle b { font-size: 12.5px; }
  .mode-circle small { font-size: 9.5px; }
  .about-ink--mode {
    display: block;
    position: relative;
    margin-top: 12px;
    padding-top: 0;

    &::before { height: 86px; }
    .mode-foot {
      position: absolute;
      top: 8px;
      right: 12px;
      margin: 0;
      text-align: right;
      font-size: 12px;
      line-height: 1.65;
      letter-spacing: 0.05em;
      text-shadow: 0 1px 8px rgba(255, 255, 255, 0.88);
    }
  }

  /* ---- 平台价值（左半栏）：4 项单列图左文右，引语沉底淡山水底 ---- */
  .about-card--value {
    padding: 12px 9px;

    .panel__head h2 { font-size: 14.5px; }
  }
  .value-grid { grid-template-columns: 1fr; gap: 10px; margin-top: 10px; }
  .value-item {
    gap: 8px;
    align-items: center;

    img { width: 46px; height: 46px; }
    b { font-size: 11.5px; }
    small { font-size: 9.5px; line-height: 1.4; }
  }
  .value-quote {
    margin-top: 10px;
    padding: 9px 8px;
    border-radius: $radius-base;
    background:
      radial-gradient(180px 56px at 85% 0%, rgba(125, 170, 200, 0.2), transparent 75%),
      $color-primary-50;
    font-size: 11px;
    line-height: 1.7;
  }

  /* ---- 技术方案（右半栏）：四层去盒，仅留原型 6 格，3 列×2 行 ---- */
  .about-card--tech {
    padding: 12px 9px;

    .panel__head h2 { font-size: 14.5px; }
  }
  .tech-layers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 10px; }
  .tech-layer,
  .tech-layer__cells { display: contents; }
  .tech-layer__label { display: none; }
  .tech-cell { display: none; }
  .tech-cell.js-tech-keep {
    display: flex;
    padding: 8px 2px;
    gap: 3px;
    border-radius: 8px;
  }
  .js-tech-keep--1 { order: 1; }
  .js-tech-keep--2 { order: 2; }
  .js-tech-keep--3 { order: 3; }
  .js-tech-keep--4 { order: 4; }
  .js-tech-keep--5 { order: 5; }
  .js-tech-keep--6 { order: 6; }
  .tech-cell svg { width: 17px; height: 17px; }
  .tech-cell b { font-size: 10px; }
  .tech-cell small { font-size: 8.5px; }
  // 原型移动版技术卡无底部金句
  .tech-foot { display: none; }

  /* ---- 共建模式：去清单去校园横幅，双学院 logo 横排 + 叉号 ---- */
  .partner-box { grid-template-columns: 1fr 20px 1fr; gap: 4px; margin-top: 8px; }
  .partner-cross { padding: 0; font-size: 16px; }
  .partner-card { padding: 8px 4px; background: none; border: 0; }
  .partner-emblem { width: 40px; height: 40px; font-size: 16px; }
  .partner-card__head { gap: 7px; }
  .partner-card__name b { font-size: 10.5px; white-space: nowrap; }
  .partner-card__name small { font-size: 9px; white-space: nowrap; }
  .partner-card ul { display: none; }
  .about-ink--campus { display: none; }

  /* ---- 三年规划：纯数字圆点、移动短标题、各 3 条 check、无统计块 ---- */
  .roadmap-flow {
    grid-template-columns: 1fr 14px 1fr 14px 1fr;
    margin-right: 0;
    gap: 0;
  }
  .road-arrow {
    transform: none;
    padding-top: 13px;

    svg { width: 15px; height: 15px; }
  }
  .road-year__head { flex-direction: column; gap: 7px; text-align: center; }
  .road-glyph {
    width: 42px;
    height: 42px;

    small,
    b { display: none; }
    &::before {
      content: attr(data-num);
      font-family: $font-sans;
      font-size: 17px;
      font-weight: 800;
      color: #fff;
    }
  }
  .road-year__title.road-year__title--d { display: none; }
  .road-year__title.road-year__title--m {
    display: block;
    font-size: 11px;
    font-weight: 800;
    line-height: 1.4;
  }
  .road-glyph--primary ~ div .road-year__title--m,
  .road-glyph--primary ~ div .road-year__date { color: $color-primary-700; }
  .road-glyph--jade ~ div .road-year__title--m,
  .road-glyph--jade ~ div .road-year__date { color: $color-jade-700; }
  .road-glyph--ochre ~ div .road-year__title--m,
  .road-glyph--ochre ~ div .road-year__date { color: $color-ochre-700; }
  .road-year__date { font-size: 9.5px; margin-top: 2px; font-weight: 700; }
  .road-year__checks.road-year__checks--d { display: none; }
  .road-year__checks.road-year__checks--m {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin-top: 9px;
  }
  .road-year__checks li {
    font-size: 9.5px;
    line-height: 1.45;
    padding-left: 13px;

    &::before { width: 10px; height: 10px; top: 3px; background-size: 6px; }
  }
  .road-year__stats { display: none; }
  .roadmap-aside { display: none; }

  /* ---- 锚点三卡移动适配 ---- */
  .anchor-card {
    padding: 13px 11px;

    h2 { font-size: 16px; }
  }
}
</style>