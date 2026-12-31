<script setup lang="ts">
// 认证页共用骨架：左侧水墨品牌面板 + 右侧表单卡，移动端仅保留表单
import InkIcon from '@/components/common/InkIcon.vue'

defineProps<{
  title: string
  subtitle: string
  sealText?: string
}>()

const features = [
  { icon: 'map', text: '水墨交互地图，纵览齐鲁乡土文化' },
  { icon: 'book', text: '万余条文化条目，源自真实田野记录' },
  { icon: 'edit', text: '投稿续写共建，让民间的声音被看见' },
]
</script>

<template>
  <section class="auth-page">
    <div class="container auth-page__inner">
      <!-- 品牌面板 -->
      <aside class="auth-brand">
        <svg class="auth-brand__mountain" viewBox="0 0 400 220" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 180 L60 120 L100 150 L160 80 L210 130 L260 90 L320 140 L400 100 L400 220 L0 220 Z" fill="rgba(255,254,251,0.10)" />
          <path d="M0 200 L80 150 L140 175 L220 130 L300 170 L400 140 L400 220 L0 220 Z" fill="rgba(16,42,61,0.28)" />
        </svg>
        <p class="auth-brand__name brush-title">齐鲁拾遗</p>
        <p class="auth-brand__slogan song-text">让民间的声音，被看见<br />让齐鲁的故事，被续写</p>
        <ul class="auth-brand__features">
          <li v-for="f in features" :key="f.text">
            <InkIcon :name="f.icon" :size="18" />
            <span>{{ f.text }}</span>
          </li>
        </ul>
      </aside>

      <!-- 表单卡 -->
      <div class="auth-card card">
        <header class="auth-card__head">
          <h1 class="brush-title">
            {{ title }}
            <span v-if="sealText" class="auth-card__seal">{{ sealText }}</span>
          </h1>
          <p>{{ subtitle }}</p>
        </header>
        <slot />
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
    display: grid;
    grid-template-columns: 1.05fr 1fr;
    gap: $sp-8;
    align-items: center;
  }
}

.auth-brand {
  position: relative;
  overflow: hidden;
  padding: $sp-10 $sp-8;
  border-radius: $radius-xl;
  min-height: 460px;
  color: #fff;
  background: linear-gradient(150deg, $color-primary-700 0%, $color-primary-900 78%);
  display: flex;
  flex-direction: column;
  justify-content: center;

  &__mountain {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    height: 55%;
  }

  &__name {
    position: relative;
    font-size: 44px;
    letter-spacing: 0.12em;
  }

  &__slogan {
    position: relative;
    margin-top: $sp-4;
    font-size: $fs-lg;
    line-height: 2;
    color: rgba(255, 254, 251, 0.88);
  }

  &__features {
    position: relative;
    margin-top: $sp-8;
    display: flex;
    flex-direction: column;
    gap: $sp-4;
    li {
      display: flex;
      align-items: center;
      gap: $sp-3;
      font-size: $fs-sm;
      color: rgba(255, 254, 251, 0.85);
    }
  }
}

.auth-card {
  padding: $sp-8 $sp-8 $sp-6;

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

@include respond-to(lg) {
  .auth-page__inner {
    grid-template-columns: 1fr;
    gap: $sp-6;
  }
  .auth-brand {
    display: none;
  }
}

@include respond-to(md) {
  .auth-page {
    padding: $sp-6 0 $sp-10;
  }
  .auth-card {
    padding: $sp-6 $sp-4;
  }
}
</style>
