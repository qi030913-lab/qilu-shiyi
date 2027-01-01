import { expect, test, type Page } from '@playwright/test'
import { ADMIN, authed, loginAs, loginToken, seedSession, STUDENT, TEACHER } from './helpers'

// 链路 9：管理控制台 C1-C5 全链路（workers:1 串行，双视口各跑一遍）
// 写操作一律可回滚或自带清理：C2/C3 改完原样回写，C4 用完即删，C5 结尾把双树回灌到用例起点。
// 最终兜底仍是 manage.py reset_site_layout / cleanup_smoke（demo_prod.sh reset 链接入）。
test.describe('链路9 管理控制台', () => {
  test('控制台 API 角色矩阵与装修预览四态', async ({ request }) => {
    // 匿名 401、学生/教师 403、管理员 200
    expect((await request.get('/api/v1/console/summary')).status()).toBe(401)

    const studentToken = await loginToken(request, STUDENT)
    const teacherToken = await loginToken(request, TEACHER)
    const adminToken = await loginToken(request, ADMIN)

    const asStudent = await authed(request, studentToken, 'get', '/console/summary')
    expect(asStudent.status).toBe(403)
    const asTeacher = await authed(request, teacherToken, 'get', '/console/summary')
    expect(asTeacher.status).toBe(403)
    const asAdmin = await authed(request, adminToken, 'get', '/console/summary')
    expect(asAdmin.status).toBe(200)

    // 装修公开树预览四态：匿名读 published 200；匿名/学生带 preview=1 收 403；
    // 坏令牌 401（不静默当匿名）；管理员 preview=1 读到草稿树 200
    expect((await request.get('/api/v1/site/layout')).status()).toBe(200)
    expect((await request.get('/api/v1/site/layout?preview=1')).status()).toBe(403)
    const studentPreview = await request.get('/api/v1/site/layout?preview=1', {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    expect(studentPreview.status()).toBe(403)
    const badTokenPreview = await request.get('/api/v1/site/layout?preview=1', {
      headers: { Authorization: 'Bearer not-a-valid-jwt' },
    })
    expect(badTokenPreview.status()).toBe(401)
    const adminPreview = await request.get('/api/v1/site/layout?preview=1', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
    expect(adminPreview.status()).toBe(200)
  })

  test('路由守卫：匿名回登录带 redirect，学生/教师落 403，管理员放行', async ({ page, request }) => {
    await page.goto('/console/summary')
    await expect(page).toHaveURL(/\/login\?redirect=.*console/)

    // 每个角色用独立页面注入令牌：addInitScript 只挂在所属页面上，
    // 同页切换会在下次整页跳转时被旧脚本重新覆盖（实测会静默打回学生态）
    const studentPage = await page.context().newPage()
    await loginAs(studentPage, request, STUDENT)
    await studentPage.goto('/console/summary')
    await expect(studentPage).toHaveURL('/403')
    await expect(studentPage.locator('.forbidden__code')).toHaveText('403')

    const teacherPage = await page.context().newPage()
    await seedSession(teacherPage, await loginToken(request, TEACHER))
    await teacherPage.goto('/console/summary')
    await expect(teacherPage).toHaveURL('/403')

    const adminPage = await page.context().newPage()
    await seedSession(adminPage, await loginToken(request, ADMIN))
    await adminPage.goto('/console/summary')
    await expect(adminPage).toHaveURL(/\/console\/summary/)
    await expect(adminPage.locator('.cs-page-head__title')).toHaveText('控制台首页')
    await expect(adminPage.locator('.cs-stat-card').first()).toBeVisible()
  })

  test('C2 用户管理：学生临时升权再回滚且留审计，用户/审计两页 UI 可渲染', async ({ page, request }) => {
    const adminToken = await loginToken(request, ADMIN)

    await loginAs(page, request, ADMIN)
    await page.goto('/console/users')
    await expect(page.locator('.cs-page-head__title')).toHaveText('用户管理')
    await expect(page.locator('.el-table__row').first()).toBeVisible()

    // 取末位演示学生做角色往返，避免碰在用的教师/管理员账号
    const found = await authed(request, adminToken, 'get', '/console/users?keyword=demo_student_30&pageSize=10')
    expect(found.status).toBe(200)
    const target = found.body.items.find((u: { username: string }) => u.username === 'demo_student_30')
    expect(target).toBeTruthy()

    const promote = await authed(request, adminToken, 'patch', `/console/users/${target.id}`, { role: 'teacher' })
    expect(promote.status).toBe(200)
    expect(promote.body.role).toBe('teacher')
    const demote = await authed(request, adminToken, 'patch', `/console/users/${target.id}`, { role: 'student' })
    expect(demote.status).toBe(200)
    expect(demote.body.role).toBe('student')

    // 审计留痕：user_update 命中该用户（AuditLogOut.targetId 序列化为字符串，比较前转数字）
    const logs = await authed(request, adminToken, 'get', '/console/audit-logs?action=user_update&pageSize=20')
    expect(logs.status).toBe(200)
    expect(
      logs.body.items.some(
        (l: { targetType: string; targetId: string | number }) =>
          l.targetType === 'user' && Number(l.targetId) === target.id,
      ),
    ).toBeTruthy()

    // 审计页 UI 渲染且能看到 user_update 动作行
    await page.goto('/console/audit-logs')
    await expect(page.locator('.cs-page-head__title')).toHaveText('审计日志')
    await expect(page.locator('.el-table__row', { hasText: 'user_update' }).first()).toBeVisible()
  })

  test('C3 条目治理：直编弹窗可开，API 直编留审计并原样回滚', async ({ page, request }) => {
    const adminToken = await loginToken(request, ADMIN)

    await loginAs(page, request, ADMIN)
    await page.goto('/console/entries')
    await expect(page.locator('.cs-page-head__title')).toHaveText('条目治理')
    await expect(page.locator('.el-table__row').first()).toBeVisible()

    await page.locator('.el-table__row').first().getByRole('button', { name: '编辑' }).click()
    const dialog = page.locator('.el-dialog').filter({ hasText: '管理员直编条目' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: '取消' }).click()
    await expect(dialog).toBeHidden()

    // 直编回环：摘要追加冒烟标记 → 断言审计 → 原样回写，docx 真实内容不留残留
    const list = await authed(request, adminToken, 'get', '/console/entries?pageSize=1')
    expect(list.status).toBe(200)
    const entry = list.body.items[0]
    const marker = `${entry.summary}｜冒烟编辑标记-${Date.now()}`
    const edited = await authed(request, adminToken, 'patch', `/console/entries/${entry.id}`, {
      title: entry.title,
      summary: marker,
      content: entry.content,
      categoryKey: entry.categoryKey,
      tags: entry.tags,
    })
    expect(edited.status).toBe(200)
    expect(edited.body.summary).toBe(marker)

    const restored = await authed(request, adminToken, 'patch', `/console/entries/${entry.id}`, {
      title: entry.title,
      summary: entry.summary,
      content: entry.content,
      categoryKey: entry.categoryKey,
      tags: entry.tags,
    })
    expect(restored.status).toBe(200)
    expect(restored.body.summary).toBe(entry.summary)

    const logs = await authed(request, adminToken, 'get', '/console/audit-logs?action=entry_update&pageSize=20')
    expect(
      logs.body.items.some(
        (l: { targetType: string; targetId: string | number }) =>
          l.targetType === 'entry' && Number(l.targetId) === entry.id,
      ),
    ).toBeTruthy()
  })

  test('C4 公告发布后匿名首页公告条可见，结尾 API 清理', async ({ page, request, browser }) => {
    const adminToken = await loginToken(request, ADMIN)
    const stamp = Date.now()
    const annTitle = `冒烟公告-E2E-${stamp}`

    const created = await authed(request, adminToken, 'post', '/console/announcements', {
      title: annTitle,
      content: 'E2E 控制台公告冒烟正文',
      status: 'draft',
      isPinned: false,
    })
    expect(created.status).toBe(200)
    const annId = created.body.id

    // UI 行内发布
    await loginAs(page, request, ADMIN)
    await page.goto('/console/announcements')
    const row = page.locator('.el-table__row', { hasText: annTitle })
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: '发布' }).click()
    await expect(page.locator('.el-message--success')).toContainText('公告已发布')

    // 匿名全新上下文：发布即失效 60s 缓存，首页公告条立即可见
    const origin = new URL(page.url()).origin
    const anonCtx = await browser.newContext()
    try {
      const anonPage = await anonCtx.newPage()
      await anonPage.goto(`${origin}/`)
      await expect(anonPage.locator('.ann-bar').filter({ hasText: annTitle })).toBeVisible()

    } finally {
      // 公告删除放在最后：即便上面断言失败也尽力清场（cleanup_smoke 按前缀兜底）
      await authed(request, adminToken, 'delete', `/console/announcements/${annId}`)
      await anonCtx.close()
    }
  })

  test('C4 分类入口运营：七卡渲染，副标改后首页同步，结尾回写原值', async ({ page, request, browser }) => {
    const adminToken = await loginToken(request, ADMIN)
    const before = await request.get('/api/v1/categories').then((r) => r.json())
    const original = before.find((c: { key: string; subtitle?: string }) => c.key === 'festival')
    expect(original).toBeTruthy()
    const text = `E2E分类入口-${Date.now()}`

    await loginAs(page, request, ADMIN)
    await page.goto('/console/home-cats')
    await expect(page.locator('.cs-page-head__title')).toHaveText('分类入口运营')
    await expect(page.locator('.el-table__row')).toHaveCount(7)

    try {
      const patched = await authed(request, adminToken, 'patch', '/console/categories/festival', {
        subtitle: text,
      })
      expect(patched.status).toBe(200)
      const pub = await request.get('/api/v1/categories').then((r) => r.json())
      expect(pub.find((c: { key: string }) => c.key === 'festival').subtitle).toBe(text)

      // 匿名首页：分类卡描述同步更新；原 Banner 轮播区块已彻底移除
      const origin = new URL(page.url()).origin
      const anonCtx = await browser.newContext()
      try {
        const anonPage = await anonCtx.newPage()
        await anonPage.goto(`${origin}/`)
        await expect(
          anonPage.locator('.home-cats__item', { hasText: '岁时礼俗' }).locator('.home-cats__desc'),
        ).toHaveText(text)
        await expect(anonPage.locator('.banner-carousel')).toHaveCount(0)
      } finally {
        await anonCtx.close()
      }
    } finally {
      await authed(request, adminToken, 'patch', '/console/categories/festival', {
        subtitle: original.subtitle ?? '',
      })
    }
  })

  test('地图组件运营：16 城市覆盖，为未配置城市新增地标后公开接口与匿名首页同步，结尾删除', async ({
    page,
    request,
    browser,
  }) => {
    const adminToken = await loginToken(request, ADMIN)
    const name = `E2E地标-${Date.now()}`

    await loginAs(page, request, ADMIN)
    await page.goto('/console/map-landmarks')
    await expect(page.locator('.cs-page-head__title')).toHaveText('地图组件运营')
    await expect(page.locator('.coverage-chip')).toHaveCount(16)
    await expect(page.locator('.coverage-chip.is-covered')).toHaveCount(10)

    const cleanup = async () => {
      const rows = await authed(request, adminToken, 'get', '/console/map-landmarks?cityAdcode=370400')
      for (const row of rows.body as { id: number; name: string }[]) {
        if (row.name === name) {
          await authed(request, adminToken, 'delete', `/console/map-landmarks/${row.id}`)
        }
      }
    }

    try {
      // 覆盖概览点击未配置城市 → 筛选列表并展示空态引导
      await page.locator('.coverage-chip', { hasText: '枣庄' }).click()
      await expect(page.locator('.lm-table-head__title')).toHaveText('枣庄市 · 地标图标')
      await expect(page.locator('.lm-empty')).toContainText('尚未配置')

      await page.locator('.lm-empty button').click()
      const dlg = page.locator('.el-dialog')
      await dlg.waitFor()
      await expect(dlg.locator('.el-dialog__title')).toHaveText('新增地标图标')
      await dlg.locator('.el-form-item', { hasText: '地标名称' }).locator('input').fill(name)
      await dlg.locator('.preset-item', { hasText: '古塔' }).click()
      await expect(dlg.locator('.icon-preview__label')).toContainText('古塔')
      await dlg.getByRole('button', { name: '保存' }).click()
      await expect(page.locator('.el-message--success').filter({ hasText: '已为「枣庄市」新增地标图标' })).toBeVisible()

      // 控制台列表与公开接口同步
      await expect(page.locator('.el-table__row')).toHaveCount(1)
      const rows = await authed(request, adminToken, 'get', '/console/map-landmarks?cityAdcode=370400')
      const created = (rows.body as { id: number; name: string; presetKey: string }[]).find(
        (r) => r.name === name,
      )
      expect(created?.presetKey).toBe('pagoda')
      const pub = await request.get('/api/v1/regions/landmarks').then((r) => r.json())
      expect(pub.some((l: { adcode: number; name: string }) => l.adcode === 370400 && l.name === name)).toBe(true)

      // 匿名首页：地标公开集含新记录，地图正常渲染
      const origin = new URL(page.url()).origin
      const anonCtx = await browser.newContext()
      try {
        const anonPage = await anonCtx.newPage()
        const respPromise = anonPage.waitForResponse(
          (r) => r.url().includes('/api/v1/regions/landmarks') && r.status() === 200,
        )
        await anonPage.goto(`${origin}/`)
        const fetched = (await (await respPromise).json()) as { adcode: number; name: string }[]
        expect(fetched.some((l) => l.adcode === 370400 && l.name === name)).toBe(true)
        await expect(anonPage.locator('.home-map canvas').first()).toBeVisible()
      } finally {
        await anonCtx.close()
      }
    } finally {
      await cleanup()
      const after = await request.get('/api/v1/regions/landmarks').then((r) => r.json())
      expect(after.some((l: { adcode: number; name: string }) => l.adcode === 370400 && l.name === name)).toBe(false)
    }
  })

  test('首页背景运营：切换内置预设后公开接口与首页背景层同步，离开首页不生效，结尾还原默认', async ({
    page,
    request,
    browser,
  }) => {
    const adminToken = await loginToken(request, ADMIN)
    // 先把单例复位到默认，保证用例可从任意遗留状态重复执行
    await authed(request, adminToken, 'patch', '/console/home-background', { presetKey: 'blue_sea' })

    await loginAs(page, request, ADMIN)
    await page.goto('/console/home-background')
    await expect(page.locator('.cs-page-head__title')).toHaveText('首页背景')
    await expect(page.locator('.hb-preset-card')).toHaveCount(4)

    try {
      await page.locator('.hb-preset-card', { hasText: '云海仙山' }).click()
      await expect(page.locator('.hb-preview-info__name')).toHaveText('云海仙山')
      await page.getByRole('button', { name: '保存并应用' }).click()
      await expect(page.locator('.el-message--success').filter({ hasText: '首页背景已更新并应用' })).toBeVisible()

      const current = await request.get('/api/v1/home-background').then((r) => r.json())
      expect(current).toEqual({ presetKey: 'mist_peaks', imageUrl: null })

      const origin = new URL(page.url()).origin
      const anonCtx = await browser.newContext()
      try {
        const anonPage = await anonCtx.newPage()
        await anonPage.goto(`${origin}/`)
        await expect.poll(() =>
          anonPage.evaluate(() => document.documentElement.style.getPropertyValue('--ql-home-bg-image')),
        ).toContain('hero-bg')
        const bgImage = await anonPage.evaluate(
          () => getComputedStyle(document.body, '::before').backgroundImage,
        )
        expect(bgImage).toContain('hero-bg')

        // 非首页不应注入首页背景变量
        await anonPage.goto(`${origin}/entries`)
        await expect.poll(() =>
          anonPage.evaluate(() => document.documentElement.style.getPropertyValue('--ql-home-bg-image')),
        ).toBe('')
      } finally {
        await anonCtx.close()
      }
    } finally {
      await authed(request, adminToken, 'patch', '/console/home-background', { presetKey: 'blue_sea' })
    }
  })

  test('C5 装修树 pageSize 6→3：草稿只进预览窗，发布后匿名页生效，结尾双树回灌复位', async ({
    page,
    request,
    browser,
  }) => {
    const adminToken = await loginToken(request, ADMIN)

    // 起点取证：用例结束时把 draft/published 回灌到这棵树，保证可重复执行
    const before = await authed(request, adminToken, 'get', '/console/site-layout')
    expect(before.status).toBe(200)
    const originalDraft = before.body.draft
    expect(originalDraft.home.strip.pageSize).toBe(6)

    const anonCtx = await browser.newContext()
    let previewPage: Page | null = null

    await loginAs(page, request, ADMIN)
    try {
      await page.goto('/console/site-layout')
      await expect(page.locator('.sl-page')).toBeVisible()
      const origin = new URL(page.url()).origin
      const pageSizeInput = page.locator('.sl-pagesize input')
      await expect(pageSizeInput).toHaveValue('6')

      // 匿名基线：全新上下文无令牌，published 默认树每屏 6 卡（种子精选 12 条，足量）
      const anonPage = await anonCtx.newPage()
      await anonPage.goto(`${origin}/`)
      await expect(anonPage.locator('.home-hero__title')).toBeVisible()
      await expect(anonPage.locator('.home-strip__grid .entry-card')).toHaveCount(6)

      // 改 6→3 并保存草稿：脏状态亮起，落库后前台仍读 published
      await pageSizeInput.fill('3')
      await expect(page.locator('.sl-action-bar__state.is-dirty')).toBeVisible()
      const saveResp = page.waitForResponse(
        (r) => r.url().includes('/console/site-layout/draft') && r.request().method() === 'PUT',
      )
      await page.getByRole('button', { name: '保存草稿' }).click()
      expect((await saveResp).status()).toBe(200)
      await expect(page.locator('.el-message--success').filter({ hasText: '草稿已保存' })).toBeVisible()

      // 预览窗口：window.open 共享上下文令牌，/?preview=1 直读服务端 draft → 3 卡
      const popupPromise = page.context().waitForEvent('page')
      await page.getByRole('button', { name: '新窗口预览' }).click()
      previewPage = await popupPromise
      await expect(previewPage).toHaveURL(/preview=1/)
      await expect(previewPage.locator('.home-hero__title')).toBeVisible()
      await expect(previewPage.locator('.home-strip__grid .entry-card')).toHaveCount(3)

      // 普通匿名窗口仍是 6 卡：草稿未发布前 published 一行未动
      await anonPage.goto(`${origin}/`)
      await expect(anonPage.locator('.home-strip__grid .entry-card')).toHaveCount(6)

      // 发布：二次确认后乐观锁放行，匿名窗口刷新即变 3 卡（dev 单进程缓存即时失效）
      const publishResp = page.waitForResponse(
        (r) => r.url().includes('/console/site-layout/publish') && r.request().method() === 'POST',
      )
      await page.getByRole('button', { name: /发布 v/ }).click()
      await expect(page.locator('.el-message-box')).toBeVisible()
      await page.locator('.el-message-box__btns .el-button--primary').click()
      expect((await publishResp).status()).toBe(200)
      // 保存草稿的 toast 文案含「已发布树」子串，故用发布 toast 独有的「缓存失效」锁定
      await expect(page.locator('.el-message--success').filter({ hasText: '缓存失效' })).toBeVisible()

      await anonPage.reload()
      await expect(anonPage.locator('.home-strip__grid .entry-card')).toHaveCount(3)
    } finally {
      if (previewPage) await previewPage.close().catch(() => undefined)
      // 双树回灌：draft 复原后再发布一次，published 数值回到起点（version 会递增；
      // 需要 version 也归零的干净工厂态走 reset_site_layout 管理命令）
      const token = await loginToken(request, ADMIN)
      const saved = await authed(request, token, 'put', '/console/site-layout/draft', { tree: originalDraft })
      if (saved.status === 200) {
        const republished = await authed(request, token, 'post', '/console/site-layout/publish', {
          expectedVersion: saved.body.version,
        })
        expect(republished.status).toBe(200)
        expect(republished.body.published.home.strip.pageSize).toBe(6)
      }
      await anonCtx.close()
    }
  })
})
