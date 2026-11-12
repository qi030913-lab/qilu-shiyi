<script setup lang="ts">
// 阶段 1 临时首页：验证字体栈、宣纸底色与品牌基调，阶段 3 替换为正式首页
</script>

<template>
  <main class="home-placeholder container">
    <p class="eyebrow">齐鲁乡土活态文化数字中枢</p>
    <h1 class="brush-title brand">齐鲁拾遗</h1>
    <p class="slogan song-text">让民间的声音，被看见 · 让齐鲁的故事，被续写</p>

    <div class="entry-cards">
      <RouterLink to="/styleguide" class="card hover-lift entry">
        <h3>设计系统 StyleGuide</h3>
        <p class="text-muted">查看国风水墨色板、字体层级与通用组件基调</p>
      </RouterLink>
      <div class="card entry">
        <h3>当前进度</h3>
        <p class="text-muted">阶段 1：国风设计系统与应用骨架（水墨地图攻坚在下一阶段）</p>
      </div>
    </div>
  </main>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.home-placeholder {
  padding-top: $sp-16;
  padding-bottom: $sp-16;
  text-align: center;
}

.eyebrow {
  color: $color-ink-500;
  letter-spacing: 0.3em;
  font-size: $fs-md;
  margin-bottom: $sp-4;
}

.brand {
  font-size: 88px;
  line-height: 1.1;
  margin-bottom: $sp-4;
}

.slogan {
  font-size: $fs-lg;
  color: $color-ink-600;
  margin-bottom: $sp-12;
}

.entry-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: $sp-6;
  text-align: left;
}

.entry {
  h3 {
    margin-bottom: $sp-2;
    color: $color-primary-700;
  }
}
</style>
