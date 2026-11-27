// 首页地图补齐点景批次：node _tools/gen-home-map-assets.mjs
// 对照 齐鲁拾遗3.jpg / 手机版1.jpg 原型，补齐大殿/院落/石屋/天际线/牡丹/黑陶 6 张
// 产物入 assets/img/extras，清单写 manifest-home-map.json
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';

const NO_TEXT = '画面不出现任何文字、字母、数字、牌匾题字、水印';
// 点景统一纯白底，由 build-cutouts.mjs 构建期阈值抠白输出 cutouts/*.png（运行时不再读像素）
const WHITE_BG = '纯白色背景（#FFFFFF），主体居中完整，边缘清晰干净，无投影无衬底，';

const SPECS = [
  {
    file: 'landmark-hall.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-重檐大殿（济南）',
    prompt: `${WHITE_BG}一座庄重宏伟的中式重檐歇山顶大殿，黄琉璃瓦顶、红漆立柱与斗拱飞檐，坐落在白色石栏台基上，国风青绿山水插画风格，色彩明丽，${NO_TEXT}`,
  },
  {
    file: 'landmark-courtyard.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-四合院门楼（临沂）',
    prompt: `${WHITE_BG}一座北方传统四合院门楼，灰瓦硬山顶、青砖院墙、深色木门与石阶，旁边一棵老树，国风青绿山水插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-village.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-胶东石屋村落（日照）',
    prompt: `${WHITE_BG}几间胶东半岛传统石屋，不规则浅灰色石块砌墙、灰瓦坡顶，小屋错落，旁有一棵松树，国风青绿山水插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-skyline.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-滨海天际线（烟台）',
    prompt: `${WHITE_BG}滨海现代城市天际线，蓝灰色高楼群临海而立，楼前有海面与细浪，水彩国风插画风格，淡雅清新，非写实照片，${NO_TEXT}`,
  },
  {
    file: 'landmark-peony.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-粉色牡丹（菏泽）',
    prompt: `${WHITE_BG}两朵盛开的粉色牡丹花，花瓣层叠饱满，带深绿色枝叶，国风工笔花鸟插画风格，艳丽雅致，${NO_TEXT}`,
  },
  {
    file: 'landmark-pottery.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-龙山黑陶陶罐（淄博）',
    prompt: `${WHITE_BG}一件龙山文化蛋壳黑陶高柄杯与一只黑陶陶罐，乌黑光亮、造型古朴简洁，国风文物插画风格，${NO_TEXT}`,
  },
];

function runOne(spec, index) {
  const args = [
    'scripts/generate.js',
    '--model', spec.model,
    '--offline-models',
    '--size', spec.size,
    '--watermark', 'false',
    '--prompt', spec.prompt,
  ];
  return new Promise((resolve) => {
    const child = spawn('node', args, {
      cwd: SKILL_DIR,
      env: { ...process.env, ARK_SEEDREAM_SAVE_PATH: OUT_DIR },
    });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill(); stderr += '\n[driver] 300s 超时终止'; }, 300000);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', async (code) => {
      clearTimeout(timer);
      let parsed = null;
      try { parsed = JSON.parse(stdout); }
      catch {
        const s = stdout.indexOf('{'), e = stdout.lastIndexOf('}');
        if (s >= 0 && e > s) { try { parsed = JSON.parse(stdout.slice(s, e + 1)); } catch {} }
      }
      const result = { index, file: spec.file, title: spec.title, model: spec.model, size: spec.size };
      if (parsed?.success && parsed.images?.[0]?.download_success) {
        const src = parsed.images[0].local_path;
        const dst = path.join(OUT_DIR, spec.file);
        try {
          await copyFile(src, dst);
          await access(dst);
          result.status = 'ok';
          result.local_path = dst;
          result.generation_time = parsed.metadata?.generation_time;
          console.log(`[${index + 1}/${SPECS.length}] OK  ${spec.file}  (${parsed.metadata?.generation_time}s)`);
        } catch (e) {
          result.status = 'copy_failed'; result.error = String(e.message);
          console.log(`[${index + 1}/${SPECS.length}] COPY-FAIL ${spec.file}: ${e.message}`);
        }
      } else {
        result.status = 'failed';
        result.error = parsed?.error || `exit=${code}`;
        if (stderr) result.stderr = stderr.slice(-400);
        console.log(`[${index + 1}/${SPECS.length}] FAIL ${spec.file}: ${result.error}`);
      }
      resolve(result);
    });
  });
}

await mkdir(OUT_DIR, { recursive: true });
const manifest = { generated_at: new Date().toISOString(), batch: 'home-map-assets', skill: 'byted-ark-seedream-skill', items: [] };
for (let i = 0; i < SPECS.length; i++) {
  const r = await runOne(SPECS[i], i);
  manifest.items.push(r);
  await writeFile(path.join(OUT_DIR, 'manifest-home-map.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
const ok = manifest.items.filter((x) => x.status === 'ok').length;
console.log(`\n全部结束：${ok}/${SPECS.length} 成功`);
