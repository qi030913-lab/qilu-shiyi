/**
 * Lighthouse JSON 诊断提取：列出指定报告中未达标审计与 CLS 元凶节点。
 * 用法：node scripts/lh-inspect.mjs <report.json> [more.json ...]
 */
import { readFile } from "node:fs/promises";

for (const file of process.argv.slice(2)) {
  const lhr = JSON.parse(await readFile(file, "utf8"));
  console.log(`===== ${file} =====`);

  const failed = Object.values(lhr.audits)
    .filter(
      (a) =>
        a.score !== null &&
        a.score < 0.9 &&
        (a.scoreDisplayMode === "binary" ||
          a.scoreDisplayMode === "metricSavings" ||
          a.details?.type === "opportunity"),
    )
    .sort((a, b) => (1 - b.score) - (1 - a.score));
  for (const a of failed.slice(0, 10)) {
    console.log(` - ${a.id} [score=${a.score}] ${a.title}`);
  }

  const cls = lhr.audits["cumulative-layout-shift"];
  const clsItems = (cls.details?.items ?? [])
    .slice(0, 5)
    .map((i) => ({
      node: i.node?.nodeLabel || i.node?.snippet || "(unknown)",
      score: Number(i.score?.toFixed(4)),
    }));
  console.log(" CLS 元凶：", JSON.stringify(clsItems));
  console.log("");
}
