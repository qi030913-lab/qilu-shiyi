<script setup lang="ts">
import AppHeader from './AppHeader.vue'
import AppFooter from './AppFooter.vue'
import MobileTabBar from './MobileTabBar.vue'
</script>

<template>
  <div class="default-layout">
    <AppHeader />
    <main class="default-layout__main">
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" />
        </Transition>
      </RouterView>
    </main>
    <AppFooter />
    <MobileTabBar />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.default-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;

  &__main {
    flex: 1;
    // 移动端给固定底栏让位
    @include respond-to(md) {
      padding-bottom: calc(#{$tabbar-height} + #{$sp-4});
    }
  }
}
</style>
