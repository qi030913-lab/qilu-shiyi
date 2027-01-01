<script setup lang="ts">
// 我的班级页（学生）：班级卡列表 + 凭邀请码入班。归属链路：入班后方可发布作品。
import { onMounted, ref } from 'vue'
import { useCommonStore } from '@/stores/common'
import { getMyClasses, joinClass } from '@/api/workspace'
import type { MyClass } from '@/types'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import InkInput from '@/components/ink/InkInput.vue'

const common = useCommonStore()

const myClasses = ref<MyClass[]>([])
const loading = ref(false)

// ---------- 凭邀请码入班 ----------
const joinVisible = ref(false)
const joinCode = ref('')
const joinError = ref('')
const joining = ref(false)

function openJoin() {
  joinCode.value = ''
  joinError.value = ''
  joinVisible.value = true
}

async function submitJoin() {
  if (!joinCode.value.trim()) {
    joinError.value = '请输入邀请码'
    return
  }
  joining.value = true
  try {
    const joined = await joinClass(joinCode.value.trim())
    common.showToast(`已加入「${joined.name}」，现在可以发布作品了`, 'success')
    joinVisible.value = false
    myClasses.value = await getMyClasses()
  } catch (err) {
    joinError.value = (err as { message?: string }).message ?? '入班失败，请确认邀请码'
  } finally {
    joining.value = false
  }
}

async function load() {
  loading.value = true
  try {
    myClasses.value = await getMyClasses()
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '班级加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="studio-page" v-ink-loading="loading">
    <!-- 页头行：标题 + 入班入口 -->
    <section class="studio-head" aria-label="我的班级页头">
      <div class="studio-head__row">
        <h1 class="studio-head__title">
          <span class="studio-head__icon"><InkIcon name="school" :size="24" /></span>
          我的班级
        </h1>
        <p class="studio-head__welcome">
          班级是你发布作品的归属凭证：凭带班教师的邀请码入班后，学校/班级归属将同步为班级口径。
        </p>
        <InkButton size="lg" class="studio-head__publish" @click="openJoin">
          <InkIcon name="plus" :size="16" /> 凭邀请码入班
        </InkButton>
      </div>
    </section>

    <!-- 班级卡列表 -->
    <section class="studio-classes" aria-label="班级列表">
      <p v-if="!loading && myClasses.length === 0" class="studio-classes__empty">
        你还没有加入任何班级。向带班教师索取 8 位邀请码入班后，才能发布作品。
      </p>
      <div v-else class="studio-classes__list">
        <div v-for="clazz in myClasses" :key="clazz.id" class="studio-class">
          <span class="studio-class__icon"><InkIcon name="school" :size="18" /></span>
          <div class="studio-class__info">
            <strong>{{ clazz.name }}</strong>
            <span>{{ clazz.school }} · 带班教师 {{ clazz.teacherName || '—' }} · {{ clazz.studentCount }} 人</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 入班邀请码 -->
    <el-dialog v-model="joinVisible" title="凭邀请码加入班级" width="420px">
      <p class="join-tip">请输入带班教师提供的入班邀请码，入班后你的学校/班级归属将同步为班级口径。</p>
      <InkInput
        v-model="joinCode"
        placeholder="8 位邀请码，如：A3KP9QTW"
        :error="joinError"
        @update:model-value="joinError = ''"
      />
      <template #footer>
        <el-button @click="joinVisible = false">取消</el-button>
        <el-button type="primary" :loading="joining" @click="submitJoin">加入班级</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.studio-page {
  padding-bottom: $sp-8;
}

.studio-head {
  padding-top: $sp-6;

  &__row {
    display: flex;
    align-items: center;
    gap: $sp-4;
    flex-wrap: wrap;
  }

  &__title {
    display: inline-flex;
    align-items: center;
    gap: $sp-2;
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-600;
  }

  &__welcome {
    flex: 1 1 320px;
    margin: 0;
    font-size: 14.5px;
    color: $color-ink-600;
  }

  &__publish {
    flex: none;
  }
}

.studio-classes {
  margin-top: $sp-5;

  &__empty {
    margin: 0;
    padding: $sp-4 $sp-5;
    background: rgba(255, 255, 255, 0.9);
    border: 1px dashed rgba(31, 85, 122, 0.35);
    border-radius: 12px;
    font-size: 14px;
    color: $color-ink-600;
  }

  &__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: $sp-3;
  }
}

.studio-class {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-4;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(31, 85, 122, 0.16);
  border-radius: 12px;

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-600;
    flex-shrink: 0;
  }

  &__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;

    strong {
      font-size: 14.5px;
      color: $color-ink-900;
    }

    span {
      font-size: 12px;
      color: $color-ink-500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

.join-tip {
  margin: 0 0 $sp-3;
  font-size: 13px;
  line-height: 1.7;
  color: $color-ink-600;
}

@include respond-to(phone) {
  .studio-head {
    &__row {
      flex-direction: column;
      align-items: flex-start;
    }
  }
}
</style>
