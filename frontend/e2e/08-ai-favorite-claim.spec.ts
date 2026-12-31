import { expect, test } from '@playwright/test'
import { authed, loginAs, loginToken, STUDENT, TEACHER } from './helpers'

// 链路 8：AI 引用卡 → 收藏切换 → 续写认领（学生主链路收尾）
test.describe('链路8 AI 引用卡 / 收藏 / 认领', () => {
  test('预设提问返回真实条目引用卡并可跳转详情', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    await page.goto('/ai')

    const preset = page.locator('.suggest-list button').first()
    await expect(preset).toBeVisible()
    await preset.click()

    // 模拟回复必须带真实条目引用（后端关键词匹配 + top-k 引用卡）
    await expect(page.locator('.chat-refs a').first()).toBeVisible({ timeout: 15_000 })
    const citeHref = await page.locator('.chat-refs a').first().getAttribute('href')
    expect(citeHref).toMatch(/^\/entries\/\d+$/)

    await page.locator('.chat-refs a').first().click()
    await expect(page).toHaveURL(/\/entries\/\d+/)
    await expect(page.locator('.entry-hero__title')).toBeVisible()
  })

  test('详情页收藏可切换且状态自动回位', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    const entry = await request
      .get('/api/v1/entries?pageSize=1')
      .then((r) => r.json())
      .then((d) => d.items[0])

    await page.goto(`/entries/${entry.id}`)
    const favBtn = page.locator('.btn--fav').first()
    await expect(favBtn).toBeVisible()
    const initialActive = await favBtn.evaluate((el) => el.classList.contains('is-active'))

    await favBtn.click()
    await expect(page.locator('.ink-toast__msg').first()).toContainText('收藏')
    await expect(favBtn).toHaveClass(initialActive ? /^(?!.*is-active).*$/ : /is-active/)

    // 再点一次恢复初态，保证用例可重复执行
    await favBtn.click()
    await expect(page.locator('.ink-toast__msg').first()).toContainText('收藏')
    if (initialActive) await expect(favBtn).toHaveClass(/is-active/)
    else await expect(favBtn).not.toHaveClass(/is-active/)
  })

  test('学生对未认领的可续写条目提交认领', async ({ page, request }) => {
    await loginAs(page, request, STUDENT)
    const token = await loginToken(request, STUDENT)

    const [entries, claims] = await Promise.all([
      request.get('/api/v1/entries?status=continuation&pageSize=50').then((r) => r.json()),
      authed(request, token, 'get', '/claims'),
    ])
    const claimedIds = new Set(claims.body.map((c: { entryId: number }) => c.entryId))
    const activeCount = claims.body.filter(
      (c: { status: string }) => c.status === 'pending' || c.status === 'approved',
    ).length
    const target = entries.items.find((e: { id: number }) => !claimedIds.has(e.id))
    test.skip(!target, '可续写条目均已被该学生认领，无可测对象')
    test.skip(activeCount >= 3, '学生已达同时认领上限（3 条），无可测空间')

    await page.goto(`/entries/${target.id}`)
    await page.getByRole('button', { name: /续写认领/ }).click()
    await expect(page.locator('.ink-toast__msg').first()).toContainText('续写认领已提交')

    // 清场：拒绝刚创建的认领释放上限名额，保证用例可重复执行（认领理由非冒烟前缀，cleanup_smoke 不清）
    const after = await authed(request, token, 'get', '/claims')
    const created = after.body.find((c: { entryId: number }) => c.entryId === target.id)
    if (created) {
      const teacherToken = await loginToken(request, TEACHER)
      await authed(request, teacherToken, 'post', `/workspace/claims/${created.id}/reject`, {
        reason: 'E2E 清场释放认领名额',
      })
    }
  })
})
