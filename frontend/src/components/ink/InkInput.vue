<script setup lang="ts">
// 国风输入框：支持单行/文本域、前缀图标插槽、错误态；v-model 双向绑定
type InputType = 'text' | 'password' | 'search' | 'number' | 'textarea'

const props = withDefaults(
  defineProps<{
    modelValue?: string | number
    type?: InputType
    placeholder?: string
    disabled?: boolean
    error?: string
    rows?: number
    name?: string
  }>(),
  {
    modelValue: '',
    type: 'text',
    placeholder: '',
    disabled: false,
    error: '',
    rows: 4,
    name: '',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  enter: []
}>()

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="ink-input" :class="{ 'is-error': !!error, 'is-disabled': disabled }">
    <div v-if="$slots.prefix" class="ink-input__prefix">
      <slot name="prefix" />
    </div>

    <textarea
      v-if="type === 'textarea'"
      class="ink-input__el ink-input__textarea"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :rows="rows"
      :name="name"
      @input="onInput"
    />
    <input
      v-else
      class="ink-input__el"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :name="name"
      @input="onInput"
      @keyup.enter="emit('enter')"
    />

    <p v-if="error" class="ink-input__error">{{ error }}</p>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-input {
  position: relative;
  display: flex;
  align-items: center;
  background: $color-card;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  transition: border-color $transition-base, box-shadow $transition-base;

  &:focus-within {
    border-color: $color-primary-400;
    box-shadow: 0 0 0 3px rgba(77, 136, 174, 0.14);
  }

  &.is-error {
    border-color: $color-cinnabar-400;
    &:focus-within {
      box-shadow: 0 0 0 3px rgba(221, 95, 82, 0.14);
    }
  }

  &.is-disabled {
    background: $color-paper-200;
    opacity: 0.7;
  }

  &__prefix {
    display: flex;
    align-items: center;
    padding-left: $sp-3;
    color: $color-ink-500;
  }

  &__el {
    flex: 1;
    width: 100%;
    padding: 10px $sp-4;
    border: none;
    outline: none;
    background: transparent;
    font-size: $fs-base;
    color: $color-ink-800;

    &::placeholder {
      color: $color-ink-400;
    }
  }

  &__textarea {
    padding: $sp-3 $sp-4;
    line-height: $lh-base;
    resize: vertical;
    min-height: 96px;
  }

  &__error {
    position: absolute;
    top: 100%;
    left: 0;
    margin-top: 2px;
    font-size: $fs-xs;
    color: $color-cinnabar-600;
  }
}
</style>
