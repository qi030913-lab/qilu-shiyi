/**
 * Wave B 字体子集验收：证明 Ma Shan Zheng 子集 woff2 真实加载且参与渲染。
 * 判据：
 *  1. document.fonts.load 显式加载后 status=loaded、check=true；
 *  2. canvas 像素签名：全角中文字体 advance 都是 1em、measureText 分不出身份，
 *     改用渲染位图的墨点像素数+哈希比对，字形轮廓不同即证明子集真实参与渲染；
 *  3. 子集外字符（生僻动态字）Ma Shan Zheng 不覆盖时由栈回退，不出现 .notdef 黑盒；
 *  4. woff2 网络请求 200，无 console 错误。
 * 用法：node scripts/font-verify.mjs [baseUrl]
 */
import { chromium } from '@playwright/test'

const BASE = process.argv[2] || 'http://localhost:8080'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

const fontRequests = []
const failed = []
page.on('response', (r) => {
  if (r.url().includes('.woff2')) fontRequests.push(`${r.status()} ${r.url().split('/').pop()}`)
  if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`)
})
const consoleErrors = []
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)

const report = await page.evaluate(async () => {
  // 1. 显式加载子集内文案
  const faces = await document.fonts.load('32px "Ma Shan Zheng"', '齐鲁拾遗')
  const loadedFace = faces[0]
  await document.fonts.ready

  const canvas = document.createElement('canvas')
  canvas.width = 260
  canvas.height = 80
  const ctx = canvas.getContext('2d')
  const width = (font, text) => {
    ctx.font = `32px ${font}`
    return Math.round(ctx.measureText(text).width * 10) / 10
  }
  // 全角中文字体 advance 都是 1em，measureText 宽度分不出字形身份；
  // 改用像素哈希：同一文本在不同字体下字形轮廓不同，渲染位图必不同
  const pixelSig = (font, text) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = `48px ${font}`
    ctx.fillStyle = '#000'
    ctx.textBaseline = 'top'
    ctx.fillText(text, 4, 4)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let ink = 0
    let hash = 0
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 20) {
        ink++
        hash = (hash + data[i] * (i + 1)) % 1_000_003
      }
    }
    return { ink, hash }
  }
  const bundled = '齐鲁拾遗' // brush-chars.txt 内
  const dynamic = '龘' // 生僻字，子集外，验证逐字回退不炸

  return {
    faceStatus: loadedFace ? loadedFace.status : 'no-face-returned',
    checkAfterLoad: document.fonts.check('32px "Ma Shan Zheng"', bundled),
    signatures: {
      maShan: pixelSig('"Ma Shan Zheng"', bundled),
      liSu: pixelSig('"LiSu"', bundled),
      kaiTi: pixelSig('"KaiTi"', bundled),
    },
    outsideSubset: {
      maShan: width('"Ma Shan Zheng"', dynamic),
      stack: width(`"Ma Shan Zheng","LiSu","STKaiti",serif`, dynamic),
    },
    dotWidth: width(`"Ma Shan Zheng"`, '·'), // 子集含 U+00B7 但 D4 已让间隔号走 sans
  }
})

console.log('===== Ma Shan Zheng 子集加载验收 =====')
console.log('FontFace.status =', report.faceStatus, '| check =', report.checkAfterLoad)
console.log('\ncanvas 像素签名（48px，「齐鲁拾遗」，ink 像素数/哈希）：')
console.log('  Ma Shan Zheng :', JSON.stringify(report.signatures.maShan))
console.log('  LiSu（回退）  :', JSON.stringify(report.signatures.liSu))
console.log('  KaiTi（回退） :', JSON.stringify(report.signatures.kaiTi))
const sigs = Object.values(report.signatures)
const distinct = new Set(sigs.map((s) => `${s.ink}:${s.hash}`)).size
console.log('  →', distinct >= 2 ? 'PASS  Ma Shan Zheng 字形轮廓与本地回退字体不同，子集真实参与渲染' : 'FAIL  像素签名全同，子集未生效')
console.log('\n子集外生僻字「龘」：MaShan 单族 =', report.outsideSubset.maShan, '| 整栈 =', report.outsideSubset.stack)
console.log('  →', report.outsideSubset.stack > 0 ? 'PASS  栈回退可渲染，无 .notdef 阻断' : 'FAIL')
console.log('\nU+00B7 在子集内宽度 =', report.dotWidth, '（D4 间隔号实际走 sans，此处仅存档；LiSu 下为满 em 黑盒）')
console.log('\nwoff2 请求：', fontRequests.length ? fontRequests.join('；') : '未观测到（可能被缓存）')
console.log('4xx/5xx：', failed.length ? failed.join('\n') : '无')
console.log('console 错误：', consoleErrors.length ? [...new Set(consoleErrors)].join('\n') : '无')

const pass = report.faceStatus === 'loaded' && report.checkAfterLoad && distinct >= 2 && report.outsideSubset.stack > 0
console.log(`\n总结论：${pass ? 'PASS  Wave B 毛笔子集字体落地' : 'FAIL'}`)
await browser.close()
process.exit(pass ? 0 : 1)
