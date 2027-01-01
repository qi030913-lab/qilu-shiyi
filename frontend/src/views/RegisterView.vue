<script setup lang="ts">
// 注册：POST /auth/register（仅学生可自助注册；教师由管理员在控制台开通），成功即下发 JWT 会话
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthShell from '@/components/common/AuthShell.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import type { UserRole } from '@/types'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const form = reactive({
  username: '',
  password: '',
  confirm: '',
  school: '',
  college: '',
  className: '',
  role: 'student' as Exclude<UserRole, 'admin'>,
  agreement: false,
})
const errors = reactive<Record<string, string>>({})
const submitting = ref(false)

const redirect = computed(() => (typeof route.query.redirect === 'string' ? route.query.redirect : '/'))

function validate() {
  Object.keys(errors).forEach((k) => delete errors[k])
  if (form.username.trim().length < 3) errors.username = '用户名至少 3 个字符'
  if (form.password.length < 6) errors.password = '密码至少 6 位'
  if (form.confirm !== form.password) errors.confirm = '两次输入的密码不一致'
  if (!form.school.trim()) errors.school = '请填写所在学校'
  if (!form.className.trim()) errors.className = '请填写所在班级'
  if (!form.agreement) errors.agreement = '请先阅读并同意用户协议与隐私政策'
  return Object.keys(errors).length === 0
}

async function onSubmit() {
  if (!validate() || submitting.value) return
  submitting.value = true
  try {
    await auth.register({
      username: form.username.trim(),
      password: form.password,
      role: form.role,
      school: form.school.trim(),
      college: form.college.trim(),
      className: form.className.trim(),
    })
    common.showToast('注册成功，已为你自动登录', 'success')
    router.push(redirect.value)
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '注册失败，请稍后重试', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthShell title="加入拾遗" seal-text="共建" subtitle="注册成为齐鲁文化的记录者、传播者与续写者">
    <form class="auth-form" @submit.prevent="onSubmit">
      <label class="field">
        <span class="field__label">用户名</span>
        <InkInput
          v-model="form.username"
          placeholder="3 位以上字符，用于登录"
          :error="errors.username"
          @update:model-value="errors.username = ''"
        >
          <template #prefix><InkIcon name="users" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">密码</span>
        <InkInput
          v-model="form.password"
          type="password"
          placeholder="6 位以上密码"
          :error="errors.password"
          @update:model-value="errors.password = ''"
        >
          <template #prefix><InkIcon name="seal" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">确认密码</span>
        <InkInput
          v-model="form.confirm"
          type="password"
          placeholder="请再次输入密码"
          :error="errors.confirm"
          @update:model-value="errors.confirm = ''"
        >
          <template #prefix><InkIcon name="check" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">所在学校</span>
        <InkInput
          v-model="form.school"
          placeholder="请填写所在学校"
          :error="errors.school"
          @update:model-value="errors.school = ''"
        >
          <template #prefix><InkIcon name="school" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">学院<span class="field__optional">（选填）</span></span>
        <InkInput
          v-model="form.college"
          placeholder="高校学生可填写，如：历史文化学院"
        >
          <template #prefix><InkIcon name="doc" :size="17" /></template>
        </InkInput>
      </label>

      <label class="field">
        <span class="field__label">所在班级</span>
        <InkInput
          v-model="form.className"
          placeholder="如：高一（3）班，用于成果署名"
          :error="errors.className"
          @update:model-value="errors.className = ''"
        >
          <template #prefix><InkIcon name="users" :size="17" /></template>
        </InkInput>
        <p class="field__hint">发布作品需先凭教师提供的邀请码加入对应班级。</p>
      </label>

      <div class="field">
        <span class="field__label">我的身份</span>
        <div class="role-row">
          <div class="role-chip is-active role-chip--static">
            <strong>学生</strong>
            <span>投稿 · 续写 · 研学实践</span>
          </div>
        </div>
        <p class="field__hint">教师账号由学校管理员在控制台开通，如需教师身份请联系管理员。</p>
      </div>

      <label class="agreement">
        <input v-model="form.agreement" type="checkbox" @change="errors.agreement = ''" />
        <span>
          我已阅读并同意
          <RouterLink to="/about" target="_blank">《用户协议》</RouterLink>
          与
          <RouterLink to="/about" target="_blank">《隐私政策》</RouterLink>
        </span>
      </label>
      <p v-if="errors.agreement" class="agreement__error">{{ errors.agreement }}</p>

      <InkButton type="submit" block size="lg" :disabled="submitting" class="agreement__submit">
        {{ submitting ? '注册中…' : '注 册' }}
      </InkButton>

      <p class="auth-form__tip">
        已有账号？
        <RouterLink :to="{ path: '/login', query: redirect !== '/' ? { redirect } : {} }">直接登录</RouterLink>
      </p>
    </form>
  </AuthShell>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.auth-form {
  // 填满统一高度的卡身，内容垂直居中，与登录页视觉对齐
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.field {
  display: block;
  margin-bottom: $sp-4;

  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
  }

  &__hint {
    margin-top: $sp-2;
    font-size: 12px;
    line-height: 1.6;
    color: $color-ink-400;
  }

  &__optional {
    font-weight: 400;
    color: $color-ink-400;
  }
}

.role-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: $sp-3;
}
.role-chip {
  padding: $sp-3;
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;
  background: $color-card;
  text-align: left;
  transition: all $transition-base;

  &--static {
    cursor: default;
  }

  strong {
    display: block;
    font-size: $fs-base;
    color: $color-ink-800;
    margin-bottom: 4px;
  }
  span {
    font-size: 11px;
    color: $color-ink-400;
  }
  &.is-active {
    border-color: $color-primary-400;
    background: $color-primary-50;
    box-shadow: 0 0 0 3px rgba(77, 136, 174, 0.12);
    strong {
      color: $color-primary-700;
    }
  }
}

.agreement {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: $sp-4 0 $sp-2;
  font-size: $fs-xs;
  color: $color-ink-600;
  line-height: 1.7;
  input {
    margin-top: 3px;
    accent-color: $color-primary-500;
  }
  a {
    color: $color-primary-600;
  }
  &__error {
    margin-bottom: $sp-3;
    font-size: $fs-xs;
    color: $color-cinnabar-600;
  }
  &__submit {
    margin-top: $sp-3;
  }
}

.auth-form__tip {
  margin-top: $sp-4;
  text-align: center;
  font-size: $fs-sm;
  color: $color-ink-500;
  a {
    color: $color-primary-600;
    font-weight: 600;
  }
}
</style>
