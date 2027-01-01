import { expect, test } from '@playwright/test'
import { ADMIN, loginAs, loginToken, STUDENT, TEACHER } from './helpers'

// 链路 4：登录与路由守卫 —— UI 登录落令牌、匿名被拦去登录、学生越权被遣返、教师放行
test.describe('链路4 登录与教师守卫', () => {
  test('UI 登录成功后写入令牌并回到学生工作台', async ({ page }) => {
    await page.goto('/login')
    await page.locator('.auth-form input').nth(0).fill(STUDENT.username)
    await page.locator('.auth-form input').nth(1).fill(STUDENT.password)
    await page.getByRole('button', { name: '登 录' }).click()

    await expect(page).toHaveURL(/\/studio$/)
    await expect.poll(() => page.evaluate(() => localStorage.getItem('qilu_token'))).not.toBeNull()
  })

  test('UI 登录按角色落到各自工作台', async ({ page }) => {
    // 教师 → 教师工作台
    await page.goto('/login')
    await page.locator('.auth-form input').nth(0).fill(TEACHER.username)
    await page.locator('.auth-form input').nth(1).fill(TEACHER.password)
    await page.getByRole('button', { name: '登 录' }).click()
    await expect(page).toHaveURL(/\/workspace\/dashboard$/)
    await expect(page.locator('.ws-page-head__title')).toHaveText('工作台首页')

    // 管理员 → 管理控制台（先清会话，模拟重新登录）
    await page.evaluate(() => localStorage.clear())
    await page.goto('/login')
    await page.locator('.auth-form input').nth(0).fill(ADMIN.username)
    await page.locator('.auth-form input').nth(1).fill(ADMIN.password)
    await page.getByRole('button', { name: '登 录' }).click()
    await expect(page).toHaveURL(/\/console\/summary$/)
    await expect(page.locator('.cs-page-head__title')).toHaveText('控制台首页')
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
    await expect(page.locator('.func-card').first()).toBeVisible()
  })

  test('API 登录夹具本身可用（后续写链路依赖）', async ({ request }) => {
    await expect(loginToken(request, TEACHER)).resolves.toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
  })
})
