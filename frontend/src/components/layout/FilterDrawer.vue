<script setup lang="ts">
// 移动端筛选抽屉：右侧滑入，配合条目/成果列表页的筛选条件使用
import InkButton from '@/components/ink/InkButton.vue'

defineProps<{
  modelValue: boolean
  title?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  reset: []
  apply: []
}>()

function close() {
  emit('update:modelValue', false)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="filter-mask">
      <div v-if="modelValue" class="filter-drawer__mask" @click="close" />
    </Transition>
    <Transition name="filter-panel">
      <aside v-if="modelValue" class="filter-drawer">
        <header class="filter-drawer__header">
          <h3>{{ title || '筛选' }}</h3>
          <button class="filter-drawer__close" aria-label="关闭" @click="close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div class="filter-drawer__body">
          <slot />
        </div>
        <footer class="filter-drawer__footer">
          <InkButton variant="outline" block @click="emit('reset')">重置</InkButton>
          <InkButton block @click="emit('apply'); close()">确定</InkButton>
        </footer>
      </aside>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.filter-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: $z-drawer;
  width: min(86vw, 360px);
  background: $color-card;
  display: flex;
  flex-direction: column;
  box-shadow: -8px 0 30px rgba(28, 43, 51, 0.16);

  &__mask {
    position: fixed;
    inset: 0;
    z-index: $z-drawer - 1;
    background: rgba(28, 43, 51, 0.45);
  }

  &__header {
    @include flex-between;
    padding: $sp-5 $sp-6;
    border-bottom: $border-light;

    h3 {
      font-size: $fs-lg;
    }
    &__close,
    &__close {
      @include flex-center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      color: $color-ink-600;
      &:hover {
        background: rgba(28, 43, 51, 0.06);
      }
    }
  }

  &__body {
    flex: 1;
    overflow-y: auto;
    @include slim-scroll;
    padding: $sp-6;
  }

  &__footer {
    display: flex;
    gap: $sp-3;
    padding: $sp-4 $sp-6;
    border-top: $border-light;
  }
}

.filter-mask-enter-active,
.filter-mask-leave-active {
  transition: opacity 0.25s ease;
}
.filter-mask-enter-from,
.filter-mask-leave-to {
  opacity: 0;
}

.filter-panel-enter-active,
.filter-panel-leave-active {
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1);
}
.filter-panel-enter-from,
.filter-panel-leave-to {
  transform: translateX(100%);
}
</style>
