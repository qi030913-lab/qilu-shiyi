/**
 * 毛笔字体子集化：把 Ma Shan Zheng（SIL OFL 1.1，见 src/assets/fonts/OFL.txt）
 * 全量简中字符集裁剪为 brush-chars.txt 字符集的 WOFF2。
 *
 * 源字体取自 devDependency @fontsource/ma-shan-zheng 的聚合 woff2（npm 可达，
 * 不依赖被墙的 GitHub/CDN 直连）；产物 MaShanZheng-subset.woff2 提交进仓库，
 * 生产构建与运行期均无外网字体请求。
 *
 * 用法：npm run font:subset
 * 动态文本（条目名等）不在清单内，浏览器按 font-stack 逐字回退 LiSu/STKaiti。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import subsetFont from 'subset-font'

const here = dirname(fileURLToPath(import.meta.url))
const frontendRoot = resolve(here, '..')
const fontDir = resolve(frontendRoot, 'src/assets/fonts')
const sourceWoff2 = resolve(
  frontendRoot,
  'node_modules/@fontsource/ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal.woff2',
)
const charsFile = resolve(fontDir, 'brush-chars.txt')
const targetWoff2 = resolve(fontDir, 'MaShanZheng-subset.woff2')

// 清单中 # 注释行剔除，其余文本拆为单字集合
const listed = new Set(
  readFileSync(charsFile, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.trimStart().startsWith('#'))
    .join('')
    .replace(/\s+/g, ''),
)

// 自动保底：ASCII 可见字符、数字、常用中文标点
const base = [
  ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(0x20 + i)),
  ...'，。、：；！？《》「」『』（）·—…～'.split(''),
]
base.forEach((ch) => listed.add(ch))

const glyphs = [...listed].join('')
const source = readFileSync(sourceWoff2)
const woff2 = await subsetFont(source, glyphs, { targetFormat: 'woff2' })
writeFileSync(targetWoff2, woff2)

console.log(`子集化完成：${glyphs.length} 字符 → MaShanZheng-subset.woff2（${(woff2.length / 1024).toFixed(1)} KB）`)
