import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import { authed, loginAs, loginToken, SMOKE_PREFIX, STUDENT, TEACHER } from './helpers'

// Playwright 以 ESM 转译跑 spec，无 __dirname；素材相对本文件定位
const fixture = (name: string) => fileURLToPath(new URL(`fixtures/${name}`, import.meta.url))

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

  test('带图投稿：选择即上传，双图随审核发布后进入媒体墙', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    await page.goto('/submit')

    // 选择即上传：先登记两个响应等待，再给隐藏 input 喂文件（小图在前，验证低清不做封面）
    const uploads = [
      page.waitForResponse(
        (r) => r.url().endsWith('/media/uploads') && r.request().method() === 'POST',
      ),
      page.waitForResponse(
        (r) => r.url().endsWith('/media/uploads') && r.request().method() === 'POST',
      ),
    ]
    await page.locator('.media-row__input').setInputFiles([
      fixture('field-small.jpg'),
      fixture('field-photo.jpg'),
    ])
    const responses = await Promise.all(uploads)
    for (const resp of responses) expect(resp.status()).toBe(200)

    const tiles = page.locator('.media-tile--filled')
    await expect(tiles).toHaveCount(2)
    // 上传遮罩消失即两张均 done；320px 首张挂低清徽章，正常图无徽章
    await expect(page.locator('.media-tile__mask')).toHaveCount(0)
    await expect(tiles.first().locator('.media-tile__badge')).toHaveText('低清')
    await expect(tiles.nth(1).locator('.media-tile__badge')).toHaveCount(0)

    const title = `${SMOKE_PREFIX}E2E带图-${Date.now()}`
    await page.getByPlaceholder('例如：济南油旋的百年市井香气').fill(title)
    await page.locator('.cat-chip').first().click()
    await page.locator('.ink-select').selectOption({ index: 1 })
    await page.getByPlaceholder('一两句话概括这条文化记忆的核心内容').fill('E2E 带图投稿摘要')
    await page
      .getByPlaceholder('记录访谈、出处、观察过程与你的发现……')
      .fill('E2E 带图投稿正文，覆盖选择即上传到审核发布的完整链路。')
    await page.locator('.submit-grid input[type="checkbox"]').check()
    await page.getByRole('button', { name: '提交审核' }).click()

    await expect(page.locator('.success-card')).toBeVisible()
    const cardText = await page.locator('.success-card p').first().innerText()
    const entryId = Number(cardText.match(/工单编号 (\d+)/)?.[1])
    expect(entryId).toBeGreaterThan(0)

    // 教师侧：待审队列按 targetId 定位并通过，条目转公开发布
    const teacherToken = await loginToken(request, TEACHER)
    const { status, body } = await authed(
      request,
      teacherToken,
      'get',
      '/workspace/review/tasks?targetType=entry&status=pending&pageSize=100',
    )
    expect(status).toBe(200)
    const task = body.items.find(
      (t: { targetId: number }) => t.targetId === entryId,
    )
    expect(task).toBeTruthy()
    const approve = await authed(
      request,
      teacherToken,
      'post',
      `/workspace/review/tasks/${task.id}/approve`,
      { comment: 'E2E 带图链路审核通过' },
    )
    expect(approve.status).toBe(200)

    // 公开详情可见双图；模型按 -is_cover 排序，封面（非低清正片）固定在首位
    const detail = await request.get(`/api/v1/entries/${entryId}`).then((r) => r.json())
    expect(detail.mediaList).toHaveLength(2)
    expect(
      detail.mediaList.every((m: { url: string }) => m.url.startsWith('/media/')),
    ).toBeTruthy()
    expect(detail.mediaList[0].isLowQuality).toBe(false)
    expect(detail.mediaList[1].isLowQuality).toBe(true)
    expect(detail.cover).toBe(detail.mediaList[0].url)
  })
})
