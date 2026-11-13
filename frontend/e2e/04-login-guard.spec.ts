import { expect, test } from '@playwright/test'
import { loginAs, loginToken, STUDENT, TEACHER } from './helpers'

// 链路 4：登录与路由守卫 —— UI 登录落令牌、匿名被拦去登录、学生越权被遣返、教师放行
test.describe('链路4 登录与教师守卫', () => {
  test('UI 登录成功后写入令牌并回到首页', async ({ page }) => {
    await page.goto('/login')
    await page.locator('.auth-form input').nth(0).fill(STUDENT.username)
    await page.locator('.auth-form input').nth(1).fill(STUDENT.password)
    await page.getByRole('button', { name: '登 录' }).click()

    await expect(page).toHaveURL('/')
    await expect.poll(() => page.evaluate(() => localStorage.getItem('qilu_token'))).not.toBeNull()
  })

  test('匿名访问工作台被重定向到登录页并携带 redirect', async ({ page }) => {
    await page.goto('/workspace/dashboard')
    await expect(page).toHaveURL(/\/login\?redirect=.*workspace/)
  })

  test('学生角色访问工作台被遣返回首页', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    await page.goto('/workspace/dashboard')
    await expect(page).toHaveURL('/')
  })

  test('教师角色访问工作台放行并渲染待办摘要', async ({ page, request }) => {
    await loginAs(page, request, TEACHER)
    await page.goto('/workspace/dashboard')
    await expect(page).toHaveURL(/\/workspace\/dashboard/)
    await expect(page.locator('.ws-page-head__title')).toHaveText('工作台首页')
    await expect(page.locator('.ws-stat-card').first()).toBeVisible()
  })

  test('API 登录夹具本身可用（后续写链路依赖）', async ({ request }) => {
    await expect(loginToken(request, TEACHER)).resolves.toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
  })
})
