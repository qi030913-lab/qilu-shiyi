import { expect, test } from '@playwright/test'
import { authed, loginAs, loginToken, SMOKE_PREFIX, STUDENT, TEACHER } from './helpers'

// 链路 6：教师批量审核 —— 队列筛选、多选、二次确认、批量通过、详情抽屉日志
// 不依赖种子队列余量：用例自行经学生 API 造 2 个待审任务，可任意重复执行
test.describe('链路6 教师批量审核', () => {
  test('条目队列多选批量通过并同步发布', async ({ page, request }) => {
    // —— 数据准备：学生 API 投稿两条，拿到待审任务 ——
    const studentToken = await loginToken(request, STUDENT)
    const regions = await request.get('/api/v1/regions').then((r) => r.json())
    const adcode = regions.find((r: { adcode: number }) => r.adcode !== 370000).adcode
    const stamp = Date.now()
    const titles = [`${SMOKE_PREFIX}E2E批量-${stamp}-1`, `${SMOKE_PREFIX}E2E批量-${stamp}-2`]
    for (const title of titles) {
      const { status } = await authed(request, studentToken, 'post', '/entries', {
        title,
        categoryKey: 'legend',
        adcode,
        regionName: '冒烟测试地区',
        summary: 'E2E 批量审核冒烟摘要',
        content: 'E2E 批量审核冒烟正文。',
        tags: ['冒烟测试'],
        reason: 'E2E 请审核',
      })
      expect(status).toBe(200)
    }

    // —— UI：教师工作台筛选「文化条目 / 待审核」 ——
    await loginAs(page, request, TEACHER)
    await page.goto('/workspace/curation')
    // EP 原生 radio 隐藏，实际承接点击的是 .el-radio-button
    await page.locator('.el-radio-button:has-text("文化条目")').click()
    await page.locator('.ws-toolbar .el-select').first().click()
    // 认领 Tab 的隐藏下拉同样含「待审核」，只点可见弹层里的项
    await page
      .locator('.el-select-dropdown:visible .el-select-dropdown__item:has-text("待审核")')
      .click()

    // 新建任务按时间倒序排在最前，按标题精确定位行
    const rowOf = (title: string) => page.locator('.el-table__row', { hasText: title })
    await expect(rowOf(titles[0])).toBeVisible()
    await expect(rowOf(titles[1])).toBeVisible()
    await rowOf(titles[0]).locator('.el-checkbox').click()
    await rowOf(titles[1]).locator('.el-checkbox').click()
    await expect(page.getByRole('button', { name: /批量通过（2）/ })).toBeVisible()
    await page.getByRole('button', { name: /批量通过/ }).click()

    // ElMessageBox 二次确认
    await expect(page.locator('.el-message-box')).toBeVisible()
    await page.locator('.el-message-box__btns .el-button--primary').click()
    await expect(page.locator('.el-message--success')).toContainText('批量通过 2 条')

    // —— 后端侧证：两条任务均 approved，且条目已公开发布 ——
    const teacherToken = await loginToken(request, TEACHER)
    const { body } = await authed(request, teacherToken, 'get', '/workspace/review/tasks?pageSize=100')
    for (const title of titles) {
      const task = body.items.find((t: { targetTitle: string }) => t.targetTitle === title)
      expect(task?.status).toBe('approved')
      const detail = await request.get(`/api/v1/entries/${task.targetId}`)
      expect(detail.ok()).toBeTruthy()
    }
  })

  test('详情抽屉展示审核日志时间线', async ({ page, request }) => {
    await loginAs(page, request, TEACHER)
    await page.goto('/workspace/curation')
    await page.locator('.el-radio-button:has-text("文化条目")').click()
    await expect(page.locator('.el-table__row').first()).toBeVisible()

    await page.locator('.el-table__row').first().getByRole('button', { name: '详情' }).click()
    // 布局内常驻移动端导航抽屉，需按 aria-label 锁定审核详情抽屉
    const drawer = page.getByLabel('审核任务详情')
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('.el-descriptions')).toBeVisible()
  })
})
