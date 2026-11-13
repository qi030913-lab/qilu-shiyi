import { expect, test } from '@playwright/test'
import { authed, loginAs, loginToken, SMOKE_PREFIX, STUDENT, TEACHER } from './helpers'

// 链路 5：学生投稿 —— 匿名拦截、登录后表单投稿、工单进入教师待审队列
// 投稿标题统一「冒烟条目-」前缀，cleanup_smoke 可直接清场，可重复执行
test.describe('链路5 学生投稿', () => {
  test('匿名访问投稿页被引导去登录', async ({ page }) => {
    await page.goto('/submit')
    await expect(page.locator('.empty-state__text')).toHaveText('登录后即可投稿与认领续写')
    await page.getByRole('button', { name: '先去登录' }).click()
    await expect(page).toHaveURL(/\/login\?redirect=.*submit/)
  })

  test('学生投稿成功并在教师审核队列落单', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    await page.goto('/submit')

    const title = `${SMOKE_PREFIX}E2E投稿-${Date.now()}`
    await page.getByPlaceholder('例如：济南油旋的百年市井香气').fill(title)
    await page.locator('.cat-chip').first().click()
    await page.locator('.ink-select').selectOption({ index: 1 })
    await page.getByPlaceholder('逗号分隔，最多 5 个').fill('E2E,冒烟')
    await page.getByPlaceholder('一两句话概括这条文化记忆的核心内容').fill('E2E 冒烟投稿摘要')
    await page
      .getByPlaceholder('记录访谈、出处、观察过程与你的发现……')
      .fill('E2E 冒烟投稿正文，覆盖表单提交到审核队列的完整链路。')
    await page.locator('.submit-grid input[type="checkbox"]').check()
    await page.getByRole('button', { name: '提交审核' }).click()

    await expect(page.locator('.success-card')).toBeVisible()
    await expect(page.locator('.success-card p').first()).toContainText('工单编号')

    // 后端侧证：教师待审队列里能按标题找到该条目任务
    const teacherToken = await loginToken(request, TEACHER)
    const { status, body } = await authed(
      request,
      teacherToken,
      'get',
      '/workspace/review/tasks?targetType=entry&status=pending&pageSize=100',
    )
    expect(status).toBe(200)
    expect(body.items.some((t: { targetTitle: string }) => t.targetTitle === title)).toBeTruthy()
  })
})
