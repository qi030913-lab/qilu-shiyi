<script setup lang="ts">
// 备课资源：二期功能页（Course 模型已在后端预留，Ninja 路由待阶段 7 后规划）
import InkIcon from '@/components/common/InkIcon.vue'

const planned = [
  { icon: 'doc', title: '国风教案模板', desc: '按田野调查、条目研读、AI 追问三类课型沉淀统一教案骨架。' },
  { icon: 'map', title: '研学路线包', desc: '结合文化地图密度聚合，按地市生成可打印的研学路线与任务单。' },
  { icon: 'layers', title: '条目素材包', desc: '一键导出条目图文、引用格式与知识图谱，供课堂投屏与离线备课。' },
  { icon: 'school', title: '课程关联管理', desc: '对接后端 Course 模型，把条目与作品编排进学期课程进度。' },
]
</script>

<template>
  <div>
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">备课资源</h2>
        <p class="ws-page-head__desc">教师备课工具链，二期随课程模型路由一并上线。</p>
      </div>
    </header>

    <el-card class="coming-card" shadow="never">
      <div class="coming-seal">
        <InkIcon name="clock" :size="30" />
      </div>
      <h3>敬请期待</h3>
      <p class="coming-text">
        备课资源中心正在筹备中，以下能力已纳入二期规划。当前阶段可先通过「条目管理」与「教学数据」组织课堂素材。
      </p>

      <section class="planned-grid">
        <div v-for="item in planned" :key="item.title" class="planned-item">
          <span class="planned-item__icon"><InkIcon :name="item.icon" :size="20" /></span>
          <div>
            <h4>{{ item.title }}</h4>
            <p>{{ item.desc }}</p>
          </div>
        </div>
      </section>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.coming-card {
  border-radius: $radius-lg;
  padding: $sp-6;
  text-align: center;
}

.coming-seal {
  width: 64px;
  height: 64px;
  margin: 0 auto $sp-4;
  border-radius: 50%;
  background: $color-ochre-50;
  color: $color-ochre-700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

h3 {
  font-family: $font-song;
  font-size: $fs-xl;
  color: $color-ink-900;
  margin-bottom: $sp-2;
}

.coming-text {
  max-width: 560px;
  margin: 0 auto $sp-8;
  font-size: $fs-sm;
  color: $color-ink-500;
  line-height: $lh-base;
}

.planned-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: $sp-4;
  text-align: left;
}

.planned-item {
  display: flex;
  gap: $sp-3;
  padding: $sp-4;
  border: $border-warm;
  border-radius: $radius-base;
  background: $color-paper-50;

  &__icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: $radius-base;
    background: $color-primary-50;
    color: $color-primary-600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  h4 {
    font-size: $fs-base;
    font-weight: 600;
    color: $color-ink-800;
    margin-bottom: 4px;
  }

  p {
    font-size: $fs-xs;
    color: $color-ink-500;
    line-height: $lh-base;
  }
}
</style>
