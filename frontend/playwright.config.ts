import { defineConfig, devices } from '@playwright/test'

// 阶段 7 E2E：双视口（桌面 1440×900 / 移动 390×844）8 条主链路
// 复用已在运行的 Vite dev server（5173 → Django 8010 代理）；写链路串行执行避免互相污染
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results/output',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      // 保留 Pixel 7 的触控/UA/mobile 标定，视口覆盖为验收口径 390×844
      name: 'mobile',
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: 'npm run dev',
    port: 5173,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
