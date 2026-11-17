import { expect, test as base, type Page, type APIRequestContext } from '@playwright/test'

// 演示账号（seed_demo 工厂，口令统一 demo123456）
export const ADMIN = { username: 'demo_admin', password: 'demo123456' }
export const TEACHER = { username: 'demo_teacher_1', password: 'demo123456' }
export const STUDENT = { username: 'demo_student_01', password: 'demo123456' }

// 写链路投稿统一此前缀，manage.py cleanup_smoke 可直接清场
export const SMOKE_PREFIX = '冒烟条目-'

/** 走真实 Ninja 端点换令牌（登录链路本身在 04 号用例里另有 UI 级断言） */
export async function loginToken(request: APIRequestContext, account: typeof TEACHER): Promise<string> {
  const resp = await request.post('/api/v1/auth/login', {
    data: { username: account.username, password: account.password },
  })
  expect(resp.ok(), `登录 ${account.username} 失败：${await resp.text()}`).toBeTruthy()
  return (await resp.json()).token as string
}

/**
 * 应用加载前注入令牌：auth store 初始化时从 localStorage['qilu_token'] 恢复。
 * 必须在 page.goto 之前 addInitScript，否则首帧守卫读不到令牌。
 */
export async function seedSession(page: Page, token: string): Promise<void> {
  await page.addInitScript((value) => localStorage.setItem('qilu_token', value), token)
}

export async function loginAs(page: Page, request: APIRequestContext, account: typeof TEACHER): Promise<void> {
  await seedSession(page, await loginToken(request, account))
}

/** 带认证的 API 调用封装，供写链路准备/校验数据使用（09 号控制台用例需要 PUT/PATCH/DELETE） */
export async function authed(
  request: APIRequestContext,
  token: string,
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  data?: Record<string, unknown>,
) {
  const resp = await request[method](`/api/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    data,
  })
  return { status: resp.status(), body: await resp.json().catch(() => ({})) }
}

export const test = base
