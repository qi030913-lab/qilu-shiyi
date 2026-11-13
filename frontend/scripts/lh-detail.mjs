/**
 * Lighthouse 专项明细：console 错误 / layout-shift 元素 / 缓存 TTL / robots。
 * 用法：node scripts/lh-detail.mjs <report.json>
 */
import { readFile } from "node:fs/promises";

const file = process.argv[2];
const lhr = JSON.parse(await readFile(file, "utf8"));

const show = (id, mapper) => {
  const audit = lhr.audits[id];
  if (!audit) return;
  console.log(`\n### ${id} — ${audit.title}`);
  const items = audit.details?.items ?? [];
  if (!items.length) {
    console.log("  (no items)", audit.errorMessage ?? "");
    return;
  }
  for (const it of items.slice(0, 12)) console.log("  -", mapper(it));
};

show("errors-in-console", (i) =>
  JSON.stringify({ source: i.source, desc: i.description, url: i.sourceLocation?.url }),
);
show("layout-shifts", (i) =>
  JSON.stringify({ score: i.score, node: i.node?.nodeLabel, snippet: i.node?.snippet }),
);
show("uses-long-cache-ttl", (i) =>
  JSON.stringify({ url: i.url, ttl: i.cacheLifetimeMs, size: i.totalBytes }),
);
show("robots-txt", (i) => JSON.stringify(i));
show("bf-cache", (i) => JSON.stringify(i));
show("render-blocking-resources", (i) => JSON.stringify({ url: i.url, delay: i.wastedMs }));
show("largest-contentful-paint-element", (i) =>
  JSON.stringify({ node: i.node?.nodeLabel, snippet: i.node?.snippet }),
);
