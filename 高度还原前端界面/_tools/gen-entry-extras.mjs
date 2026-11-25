// 条目详情页补图：水墨引言插画 + 街道地图插画
// node _tools/gen-entry-extras.mjs
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';

const NO_TEXT = '画面不出现任何文字、字母、数字、牌匾题字、印章、水印';

const SPECS = [
  {
    file: 'ink-pavilion-quote.jpeg', model: 'flash', size: '1600x900',
    title: '水墨亭子引言插画',
    prompt: `中国传统水墨淡彩画，宣纸米白底色，右下角一座飞檐翘角的山间凉亭与几棵松树，远处淡青色云雾山峦，大面积柔和留白，意境清雅，水墨画在纸张右下三分之一区域，左上大片空白，${NO_TEXT}`,
  },
  {
    file: 'street-map-baotu.jpeg', model: 'flash', size: '1600x900',
    title: '趵突泉街道地图插画',
    prompt: `插画风格的城市街区地图，俯视扁平化设计，淡青绿水彩配色，米白纸张底色，细密的街区道路网、小块湖面与园林绿地、几座简化的中式屋顶建筑图标，干净清爽的手绘地图质感，无定位钉无标注，${NO_TEXT}`,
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
          console.log(`[${index + 1}/${SPECS.length}] OK  ${spec.file}`);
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
const manifest = { generated_at: new Date().toISOString(), skill: 'byted-ark-seedream-skill', items: [] };
for (let i = 0; i < SPECS.length; i++) {
  const r = await runOne(SPECS[i], i);
  manifest.items.push(r);
  await writeFile(path.join(OUT_DIR, 'manifest-entry.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
const ok = manifest.items.filter((x) => x.status === 'ok').length;
console.log(`\n全部结束：${ok}/${SPECS.length} 成功`);
