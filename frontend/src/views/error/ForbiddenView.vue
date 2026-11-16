<script setup lang="ts">
// 403 空页：已登录但角色不足（学生/教师误入 /console）的统一落地页
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
</script>

<template>
  <section class="forbidden">
    <div class="forbidden__inner">
      <svg class="forbidden__seal" viewBox="0 0 120 120" width="96" height="96" fill="none" aria-hidden="true">
        <circle cx="60" cy="60" r="44" stroke="#b5524a" stroke-width="3" />
        <path d="M44 44l32 32M76 44L44 76" stroke="#c97a6b" stroke-width="3.5" stroke-linecap="round" />
      </svg>
      <h1 class="forbidden__code brush-title">403</h1>
      <p class="forbidden__title song-text">此门只向管理员开启</p>
      <p class="forbidden__hint">当前账号无权访问管理控制台。如需平台运营权限，请联系管理员开通；也可返回前台继续浏览齐鲁风物。</p>
      <div class="forbidden__actions">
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

.forbidden {
  min-height: calc(100vh - #{$header-height} - 220px);
  @include flex-center;
  padding: $sp-12 $sp-4;
  background:
    radial-gradient(520px 220px at 50% 0%, rgba(181, 82, 74, 0.12), transparent 65%),
    $color-paper-100;

  &__inner {
    text-align: center;
    max-width: 520px;
  }

  &__seal {
    margin-bottom: $sp-4;
  }

  &__code {
    font-size: 72px;
    line-height: 1;
    color: $color-cinnabar-600;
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
