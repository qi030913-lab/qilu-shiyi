<script setup lang="ts">
// 登录：POST /auth/login 换 JWT，令牌写入 localStorage(qilu_token)
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthShell from '@/components/common/AuthShell.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const remember = ref(true)
const submitting = ref(false)
const errors = ref<{ username?: string; password?: string }>({})

const redirect = computed(() => (typeof route.query.redirect === 'string' ? route.query.redirect : '/'))

function validate() {
  errors.value = {}
  if (!username.value.trim()) errors.value.username = '请输入用户名'
  if (!password.value) errors.value.password = '请输入密码'
  return !errors.value.username && !errors.value.password
}

async function onSubmit() {
  if (!validate() || submitting.value) return
  submitting.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    common.showToast('登录成功，欢迎回到齐鲁拾遗', 'success')
    router.push(redirect.value)
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '登录失败，请稍后重试', 'error')
  } finally {
    submitting.value = false
  }
}

function fillDemo() {
  username.value = 'demo_student_01'
  password.value = 'demo123456'
  errors.value = {}
}
</script>

<template>
  <AuthShell title="欢迎登录" seal-text="拾遗" subtitle="登录后即可投稿、续写、收藏与参与共建">
    <form class="auth-form" @submit.prevent="onSubmit">
      <label class="field">
        <span class="field__label">用户名</span>
        <InkInput
          v-model="username"
          placeholder="请输入用户名 / 学号"
          :error="errors.username"
          @update:model-value="errors.username = ''"
        >
          <template #prefix><InkIcon name="users" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">密码</span>
        <div class="field__password">
          <InkInput
            v-model="password"
            :type="showPassword ? 'text' : 'password'"
            placeholder="请输入密码"
            :error="errors.password"
            @update:model-value="errors.password = ''"
          >
            <template #prefix><InkIcon name="seal" :size="17" /></template>
          </InkInput>
          <button
            type="button"
            class="field__eye"
            :aria-label="showPassword ? '隐藏密码' : '显示密码'"
            @click="showPassword = !showPassword"
          >
            <InkIcon name="eye" :size="18" />
          </button>
        </div>
      </label>

      <div class="auth-form__row">
        <label class="remember">
          <input v-model="remember" type="checkbox" />
          <span>记住我</span>
        </label>
        <button type="button" class="link-btn" @click="common.showToast('请联系学校管理员重置密码', 'info')">
          忘记密码？
        </button>
      </div>

      <InkButton type="submit" block size="lg" :disabled="submitting">
        {{ submitting ? '登录中…' : '登 录' }}
      </InkButton>

      <p class="auth-form__tip">
        还没有账号？
        <RouterLink :to="{ path: '/register', query: redirect !== '/' ? { redirect } : {} }">立即注册</RouterLink>
      </p>

      <div class="demo-tip">
        <p><InkIcon name="spark" :size="14" /> 演示环境：JWT 鉴权，账号由 seed_demo 工厂创建</p>
        <button type="button" class="link-btn" @click="fillDemo">一键填入演示账号 demo_student_01</button>
      </div>
    </form>
  </AuthShell>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.field {
  display: block;
  margin-bottom: $sp-5;

  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
  }

  &__password {
    position: relative;
  }

  &__eye {
    position: absolute;
    right: $sp-3;
    top: 50%;
    transform: translateY(-50%);
    color: $color-ink-400;
    &:hover {
      color: $color-primary-600;
    }
  }
}

.auth-form {
  &__row {
    @include flex-between;
    margin-bottom: $sp-5;
    font-size: $fs-sm;
  }

  &__tip {
    margin-top: $sp-4;
    text-align: center;
    font-size: $fs-sm;
    color: $color-ink-500;
    a {
      color: $color-primary-600;
      font-weight: 600;
    }
  }
}

.remember {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: $color-ink-600;
  input {
    accent-color: $color-primary-500;
  }
}

.link-btn {
  color: $color-primary-600;
  font-size: $fs-sm;
}

.demo-tip {
  margin-top: $sp-6;
  padding: $sp-4;
  border-radius: $radius-base;
  background: $color-ochre-50;
  font-size: $fs-xs;
  color: $color-ochre-700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $sp-3;
  flex-wrap: wrap;

  p {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .link-btn {
    font-size: $fs-xs;
  }
}
</style>
