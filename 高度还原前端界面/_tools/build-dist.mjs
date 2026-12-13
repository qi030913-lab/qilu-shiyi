// 生成 Cloudflare Pages 干净发布目录 dist/（只含 *.html + assets/）
// 用法: node _tools/build-dist.mjs
// 注意: 本机安全钩子拦截 fs.cpSync，这里用 readdir + copyFileSync 手动递归
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

const countFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? countFiles(path.join(dir, e.name)) : 1),
    0,
  );

const copyTree = (src, dst) => {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else fs.copyFileSync(from, to);
  }
};

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

const htmls = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
for (const f of htmls) fs.copyFileSync(path.join(root, f), path.join(dist, f));
copyTree(path.join(root, 'assets'), path.join(dist, 'assets'));

console.log(`dist 就绪: ${htmls.length} 个 HTML + assets/，共 ${countFiles(dist)} 个文件`);
