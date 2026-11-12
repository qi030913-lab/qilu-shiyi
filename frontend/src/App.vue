<script setup lang="ts">
// 根组件：仅承载路由出口与切换过渡，布局在各视图内组合
</script>

<template>
  <router-view v-slot="{ Component }">
    <transition name="fade" mode="out-in">
      <component :is="Component" />
    </transition>
  </router-view>
</template>
