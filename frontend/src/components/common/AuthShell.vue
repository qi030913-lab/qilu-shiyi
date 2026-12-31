<script setup lang="ts">
// 认证页共用骨架：右侧单列表单卡，登录/注册统一卡片高度（min-height 645px）
defineProps<{
  title: string
  subtitle: string
  sealText?: string
}>()
</script>

<template>
  <section class="auth-page">
    <div class="container auth-page__inner">
      <!-- 表单卡 -->
      <div class="auth-card card">
        <header class="auth-card__head">
          <h1 class="brush-title">
            {{ title }}
            <span v-if="sealText" class="auth-card__seal">{{ sealText }}</span>
          </h1>
          <p>{{ subtitle }}</p>
        </header>
        <div class="auth-card__body">
          <slot />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.auth-page {
  padding: $sp-10 0 $sp-12;
  // 透出全局淡青水墨底，仅叠两抹青绿晕染
  background:
    radial-gradient(680px 260px at 12% 8%, rgba(125, 170, 200, 0.22), transparent 60%),
    radial-gradient(560px 240px at 92% 90%, rgba(74, 166, 148, 0.16), transparent 60%);
  min-height: calc(100vh - #{$header-height});

  &__inner {
    display: flex;
    justify-content: flex-end;
  }
}

.auth-card {
  width: 100%;
  max-width: 480px;
  padding: $sp-8 $sp-8 $sp-6;
  // 登录/注册统一高度：以注册页自然高度为基准
  display: flex;
  flex-direction: column;
  min-height: 670px;

  &__body {
    flex: 1;
    display: flex;
    flex-direction: column;
  }

  &__head {
    text-align: center;
    margin-bottom: $sp-6;
    h1 {
      display: inline-flex;
      align-items: center;
      gap: $sp-2;
      font-size: $fs-2xl;
      color: $color-primary-800;
    }
    p {
      margin-top: $sp-2;
      font-size: $fs-sm;
      color: $color-ink-500;
    }
  }

  &__seal {
    padding: 3px 5px;
    border-radius: 4px;
    font-family: $font-song;
    font-size: $fs-xs;
    line-height: 1.3;
    color: #fff;
    background: linear-gradient(160deg, $color-cinnabar-400, $color-cinnabar-600);
    writing-mode: vertical-rl;
    letter-spacing: 0.15em;
  }
}

@include respond-to(md) {
  .auth-page {
    padding: $sp-6 0 $sp-10;
  }
  .auth-card {
    padding: $sp-6 $sp-4;
    min-height: auto;
  }
}
</style>
