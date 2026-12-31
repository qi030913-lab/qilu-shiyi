<script setup lang="ts">
import { computed } from 'vue'
import { useSiteStore } from '@/stores/site'
import { quickNavItems } from '@/utils/layoutView'
import BrandEmblem from '@/components/common/BrandEmblem.vue'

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
        <RouterLink to="/" class="app-footer__brand-row">
          <BrandEmblem :size="44" />
          <span class="app-footer__brand-text">
            <span class="app-footer__name brush-title">{{ footerCfg.name }}</span>
            <span class="app-footer__slogan">{{ footerCfg.slogan }}</span>
          </span>
        </RouterLink>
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
      <span>{{ footerCfg.copyright }}</span>
      <span class="app-footer__sep">|</span>
      <span class="app-footer__icp">{{ icpLine }}</span>
    </div>
  </footer>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.app-footer {
  margin-top: 56px;
  background: linear-gradient(160deg, $color-primary-800, $color-primary-900);
  color: rgba(255, 255, 255, 0.72);

  &__inner {
    display: grid;
    // 装修树：品牌 + 三组链接 + 快速导航，共五列
    grid-template-columns: 1.5fr 1fr 1fr 1fr 1fr;
    gap: 40px;
    padding: 44px 24px 0;
  }

  &__brand-row {
    display: flex;
    align-items: center;
    gap: 11px;
  }
  &__brand-text {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
  }
  &__name {
    font-size: 25px;
    color: #fff;
    letter-spacing: 0.08em;
  }
  &__slogan {
    margin-top: 2px;
    font-size: 11.5px;
    color: rgba(255, 255, 255, 0.55);
    letter-spacing: 0.18em;
  }
  &__desc {
    margin-top: 14px;
    font-size: 13px;
    line-height: 1.9;
    max-width: 320px;
  }

  &__group {
    display: flex;
    flex-direction: column;

    h4 {
      color: #fff;
      font-size: 15px;
      margin-bottom: 14px;
      letter-spacing: 0.08em;
    }
    a {
      font-size: 13px;
      color: rgba(255, 255, 255, 0.66);
      margin-bottom: 9px;
      transition: color $transition-base;

      &:hover {
        color: #fff;
      }
    }
  }

  &__bottom {
    margin-top: 36px;
    padding: 16px 24px;
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    text-align: center;
    font-size: 12.5px;
    color: rgba(255, 255, 255, 0.48);
  }
  &__sep {
    margin-inline: 8px;
    opacity: 0.5;
  }

  @include respond-to(tablet) {
    // 移动原型无页脚，底部导航由 TabBar 承载（参考版全 8 页同此规则）
    display: none;
  }
}
</style>
