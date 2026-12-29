/**
 * Lighthouse 双视口采样（阶段 7 验收 #33）。
 *
 * 对运行中的前端栈（默认 http://localhost:5173）的首页 / 文化地图 / 条目详情
 * 分别跑 desktop(1440×900) 与 mobile(390×844) 两套视口，复用 Playwright
 * 安装的 Chromium，无需额外下载浏览器。
 *
 * 产物：
 *   lighthouse-report/json/<页面>-<视口>.json   完整报告（机器可读）
 *   lighthouse-report/summary.md               分数与核心指标汇总（验收证据）
 *
 * 定位为「采样」而非门禁：本机环境波动大，分数只记录不判失败，
 * performance < 0.8 以 ⚠️ 提示；仅当 Lighthouse 运行本身报错才退出非零。
 *
 * 用法：node scripts/lighthouse-sample.mjs [baseUrl]
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import lighthouse from "lighthouse";
import * as chromeLauncher from "chrome-launcher";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import { chromium } from "@playwright/test";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPORT_DIR = join(__dirname, "..", "lighthouse-report");
const JSON_DIR = join(REPORT_DIR, "json");

const BASE_URL = process.argv[2] || process.env.LH_BASE_URL || "http://localhost:5173";

// 与 playwright.config.ts 双 project 视口严格对齐。
// Lighthouse 12 编程式 API：settings 平铺进 flags，且
// screenEmulation.mobile 必须与 formFactor 一致，否则校验报错。
const VIEWPORTS = {
  desktop: {
    label: "desktop-1440x900",
    settings: {
      ...desktopConfig.settings,
      screenEmulation: {
        mobile: false,
        width: 1440,
        height: 900,
        deviceScaleFactor: 1,
        disabled: false,
      },
    },
  },
  mobile: {
    label: "mobile-390x844",
    settings: {
      formFactor: "mobile",
      screenEmulation: {
        mobile: true,
        width: 390,
        height: 844,
        deviceScaleFactor: 3,
        disabled: false,
      },
    },
  },
};

const PAGES = [
  { name: "home", path: "/", title: "首页" },
  { name: "map", path: "/map", title: "文化地图" },
  { name: "entry-detail", path: "/entries/1", title: "条目详情" },
];

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];
const METRICS = [
  ["first-contentful-paint", "FCP"],
  ["largest-contentful-paint", "LCP"],
  ["speed-index", "SI"],
  ["total-blocking-time", "TBT"],
  ["cumulative-layout-shift", "CLS"],
];

function scoreCell(score) {
  if (score == null) return "N/A";
  const pct = Math.round(score * 100);
  return `${pct}${score < 0.8 ? " ⚠️" : ""}`;
}

async function main() {
  await mkdir(JSON_DIR, { recursive: true });

  const chromePath = chromium.executablePath();
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: ["--headless=new", "--no-sandbox", "--disable-dev-shm-usage"],
  });
  console.log(`Chromium 已启动：${chromePath}（调试端口 ${chrome.port}）`);

  const rows = [];
  try {
    for (const page of PAGES) {
      for (const [vpKey, vp] of Object.entries(VIEWPORTS)) {
        const url = `${BASE_URL}${page.path}`;
        process.stdout.write(`\n▶ ${page.title} [${vp.label}] ${url} ... `);
        const result = await lighthouse(url, {
          logLevel: "error",
          output: "json",
          port: chrome.port,
          onlyCategories: CATEGORIES,
          ...vp.settings,
        });
        const lhr = result.lhr;
        const fileBase = `${page.name}-${vpKey}`;
        // 直接序列化 lhr：result.report 在单 output 格式下可能是字符串，
        // 取下标 [0] 只会得到首字符，统一用 JSON.stringify 保证完整落盘
        await writeFile(join(JSON_DIR, `${fileBase}.json`), JSON.stringify(lhr));

        const row = {
          page: page.title,
          viewport: vp.label,
          scores: Object.fromEntries(
            CATEGORIES.map((c) => [c, lhr.categories[c]?.score ?? null]),
          ),
          metrics: Object.fromEntries(
            METRICS.map(([audit, short]) => [short, lhr.audits[audit]?.displayValue ?? "N/A"]),
          ),
        };
        rows.push(row);
        console.log(
          `P=${scoreCell(row.scores.performance)} A=${scoreCell(row.scores.accessibility)} ` +
            `BP=${scoreCell(row.scores["best-practices"])} SEO=${scoreCell(row.scores.seo)}`,
        );
      }
    }
  } finally {
    await chrome.kill();
  }

  // ---- 汇总 Markdown（验收证据）----
  const now = new Date().toISOString();
  const header =
    `# Lighthouse 采样报告\n\n- 目标：${BASE_URL}\n- 时间（UTC）：${now}\n` +
    `- 视口：desktop 1440×900 / mobile 390×844（与 Playwright 双 project 对齐）\n` +
    `- 说明：本机采样数据，仅作阶段验收证据，不设硬门禁；⚠️ = 单项低于 0.8\n\n`;
  const tableHead =
    "| 页面 | 视口 | Performance | Accessibility | Best Practices | SEO | FCP | LCP | SI | TBT | CLS |\n" +
    "|---|---|---|---|---|---|---|---|---|---|---|\n";
  const tableBody = rows
    .map(
      (r) =>
        `| ${r.page} | ${r.viewport} | ${scoreCell(r.scores.performance)} | ` +
        `${scoreCell(r.scores.accessibility)} | ${scoreCell(r.scores["best-practices"])} | ` +
        `${scoreCell(r.scores.seo)} | ${r.metrics.FCP} | ${r.metrics.LCP} | ${r.metrics.SI} | ` +
        `${r.metrics.TBT} | ${r.metrics.CLS} |`,
    )
    .join("\n");
  await writeFile(join(REPORT_DIR, "summary.md"), header + tableHead + tableBody + "\n");

  console.log(`\n汇总已写入：lighthouse-report/summary.md（完整 JSON × ${rows.length} 份在 json/）`);
}

main().catch((err) => {
  console.error("Lighthouse 采样失败：", err);
  process.exit(1);
});
