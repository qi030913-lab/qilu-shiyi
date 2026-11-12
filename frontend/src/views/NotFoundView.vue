<script setup lang="ts">
// 404 空页：水墨卷轴风，引导回到主链路，杜绝死链体验
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
</script>

<template>
  <section class="not-found">
    <div class="not-found__inner">
      <svg class="not-found__scroll" viewBox="0 0 120 120" width="96" height="96" fill="none" aria-hidden="true">
        <rect x="26" y="20" width="68" height="80" rx="6" stroke="#7daac8" stroke-width="2.5" />
        <path d="M40 44h40M40 58h40M40 72h26" stroke="#adcbdf" stroke-width="2.5" stroke-linecap="round" />
        <path d="M26 30h-8M102 30h-8M26 90h-8M102 90h-8" stroke="#b98a48" stroke-width="3" stroke-linecap="round" />
      </svg>
      <h1 class="not-found__code brush-title">404</h1>
      <p class="not-found__title song-text">这卷山河，尚未收录</p>
      <p class="not-found__hint">你访问的页面不存在或已被移走，不妨回到首页继续寻访齐鲁故事。</p>
      <div class="not-found__actions">
        <InkButton size="lg" @click="$router.push('/')">
          <InkIcon name="home" :size="16" /> 返回首页
        </InkButton>
        <InkButton size="lg" variant="outline" @click="$router.push('/entries')">
          <InkIcon name="book" :size="16" /> 浏览文化条目
        </InkButton>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.not-found {
  min-height: calc(100vh - #{$header-height} - 220px);
  @include flex-center;
  padding: $sp-12 $sp-4;
  background:
    radial-gradient(520px 220px at 50% 0%, rgba(125, 170, 200, 0.18), transparent 65%),
    $color-paper-100;

  &__inner {
    text-align: center;
    max-width: 520px;
  }

  &__scroll {
    margin-bottom: $sp-4;
  }

  &__code {
    font-size: 72px;
    line-height: 1;
    color: $color-primary-700;
    letter-spacing: 0.06em;
  }

  &__title {
    margin-top: $sp-3;
    font-size: $fs-xl;
    color: $color-ink-800;
  }

  &__hint {
    margin-top: $sp-3;
    font-size: $fs-sm;
    color: $color-ink-500;
    line-height: 1.9;
  }

  &__actions {
    margin-top: $sp-8;
    display: flex;
    justify-content: center;
    gap: $sp-4;
    flex-wrap: wrap;
  }
}
</style>
