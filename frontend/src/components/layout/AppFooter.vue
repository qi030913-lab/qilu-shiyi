<script setup lang="ts">
import { computed } from 'vue'
import { useSiteStore } from '@/stores/site'
import { quickNavItems } from '@/utils/layoutView'

// C5：页脚品牌文案、三组链接与快速导航全部走装修树，默认树与旧静态配置逐项同值
const site = useSiteStore()
const footerCfg = computed(() => site.tree.branding.footer)
const footerGroups = computed(() => site.tree.nav.footerGroups)
// 替代写死的 mainNav.slice(1, 6)：切片区间由 footerQuick 配置驱动，并遵循主导航 visible
const quickLinks = computed(() =>
  quickNavItems(site.tree.nav.footerQuick, site.tree.nav.main),
)
// 备案号留空（一期默认）时回退演示环境提示文案，保证零视觉变化
const icpLine = computed(() => footerCfg.value.icpNumber || footerCfg.value.icpText)
</script>

<template>
  <footer class="app-footer">
    <div class="container app-footer__inner">
      <div class="app-footer__brand">
        <p class="app-footer__name brush-title">{{ footerCfg.name }}</p>
        <p class="app-footer__slogan song-text">{{ footerCfg.slogan }}</p>
        <p class="app-footer__desc">{{ footerCfg.desc }}</p>
      </div>

      <div v-for="(group, gi) in footerGroups" :key="gi" class="app-footer__group">
        <h4>{{ group.title }}</h4>
        <RouterLink v-for="(link, li) in group.links" :key="li" :to="link.path">
          {{ link.label }}
        </RouterLink>
      </div>

      <div class="app-footer__group">
        <h4>快速导航</h4>
        <RouterLink v-for="item in quickLinks" :key="item.key" :to="item.path">
          {{ item.label }}
        </RouterLink>
      </div>
    </div>

    <div class="app-footer__bottom">
      <div class="container app-footer__bottom-inner">
        <span>{{ footerCfg.copyright }}</span>
        <span class="app-footer__icp">{{ icpLine }}</span>
      </div>
    </div>
  </footer>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.app-footer {
  margin-top: $sp-16;
  background: linear-gradient(180deg, $color-primary-900 0%, #16293a 100%);
  color: rgba(253, 251, 245, 0.78);

  &__inner {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1fr;
    gap: $sp-10;
    padding: $sp-12 0 $sp-10;
  }

  &__name {
    font-size: $fs-3xl;
    color: $color-paper-100;
  }
  &__slogan {
    margin: $sp-2 0 $sp-4;
    color: $color-ochre-300;
    font-size: $fs-md;
  }
  &__desc {
    font-size: $fs-sm;
    line-height: 1.9;
    max-width: 360px;
  }

  &__group {
    display: flex;
    flex-direction: column;
    gap: $sp-3;

    h4 {
      font-size: $fs-md;
      color: $color-paper-100;
      margin-bottom: $sp-2;
      letter-spacing: 0.08em;
    }
    a {
      font-size: $fs-sm;
      color: rgba(253, 251, 245, 0.65);
      transition: color $transition-base;

      &:hover {
        color: $color-ochre-300;
      }
    }
  }

  &__bottom {
    border-top: 1px solid rgba(253, 251, 245, 0.12);
    padding: $sp-5 0;
    font-size: $fs-xs;
    color: rgba(253, 251, 245, 0.5);
  }
  &__bottom-inner {
    @include flex-between;
    flex-wrap: wrap;
    gap: $sp-2;
  }

  @include respond-to(lg) {
    &__inner {
      grid-template-columns: 1fr 1fr;
      gap: $sp-8;
    }
  }
  @include respond-to(sm) {
    &__inner {
      grid-template-columns: 1fr;
      gap: $sp-6;
    }
  }
}
</style>
