<script setup lang="ts">
// 国风弹窗：Teleport 到 body，遮罩 + 宣纸卡片 + 过渡动画
const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    width?: string
    closeOnMask?: boolean
  }>(),
  { title: '', width: '520px', closeOnMask: true },
)

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  close: []
}>()

function close() {
  emit('update:modelValue', false)
  emit('close')
}

function onMask() {
  if (props.closeOnMask) close()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="ink-modal">
      <div v-if="modelValue" class="ink-modal__mask" @click.self="onMask">
        <div class="ink-modal__panel" :style="{ maxWidth: width }" role="dialog" aria-modal="true">
          <header v-if="title || $slots.header" class="ink-modal__header">
            <slot name="header">
              <h3>{{ title }}</h3>
            </slot>
            <button class="ink-modal__close" aria-label="关闭" @click="close">✕</button>
          </header>
          <div class="ink-modal__body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="ink-modal__footer">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-modal__mask {
  position: fixed;
  inset: 0;
  z-index: $z-modal;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: $sp-6;
  background: rgba(28, 43, 51, 0.45);
  backdrop-filter: blur(3px);
}

.ink-modal__panel {
  width: 100%;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: $color-card;
  border-radius: $radius-lg;
  box-shadow: $shadow-lg;
  overflow: hidden;
}

.ink-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $sp-5 $sp-6;
  border-bottom: $border-light;

  h3 {
    font-size: $fs-lg;
    color: $color-ink-900;
  }
}

.ink-modal__close {
  font-size: $fs-md;
  color: $color-ink-500;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  transition: background $transition-base, color $transition-base;

  &:hover {
    background: rgba(28, 43, 51, 0.06);
    color: $color-ink-800;
  }
}

.ink-modal__body {
  padding: $sp-6;
  overflow-y: auto;
}

.ink-modal__footer {
  display: flex;
  justify-content: flex-end;
  gap: $sp-3;
  padding: $sp-4 $sp-6;
  border-top: $border-light;
  background: rgba(238, 244, 248, 0.6);
}

.ink-modal-enter-active,
.ink-modal-leave-active {
  transition: opacity 0.25s ease;
  .ink-modal__panel {
    transition: transform 0.25s cubic-bezier(0.34, 1.2, 0.64, 1), opacity 0.25s ease;
  }
}
.ink-modal-enter-from,
.ink-modal-leave-to {
  opacity: 0;
  .ink-modal__panel {
    transform: translateY(24px) scale(0.97);
    opacity: 0;
  }
}
</style>
