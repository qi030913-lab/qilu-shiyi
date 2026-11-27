// 文化地图页国风素材批次：node _tools/gen-map-assets.mjs
// 产物入 assets/img/extras，清单写 manifest-map.json（不覆盖 manifest.json）
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';

const NO_TEXT = '画面不出现任何文字、字母、数字、牌匾题字、水印';
// 点景统一纯白底，由 build-cutouts.mjs 构建期阈值抠白输出 cutouts/*.png（运行时不再读像素）
const WHITE_BG = '纯白色背景（#FFFFFF），主体居中完整，边缘清晰干净，无投影无衬底，';

const SPECS = [
  // ---------- 舞台宽幅背景：远山云海 + 黄海波浪帆船 ----------
  {
    file: 'map-stage-bg.jpeg', model: 'flash', size: '2560x1080',
    title: '地图舞台背景（远山云海+黄海帆船）',
    prompt: `超宽幅中国青绿水墨画，左中部是云雾缭绕的淡青色层叠远山与云海，右侧约三分之一渐变为蓝色海面，细浪纹理与一叶小帆船，山海之间白雾过渡，宣纸纹理，色调淡雅空灵，平面插画感，${NO_TEXT}`,
  },

  // ---------- 7 个点景小插画（纯白底，供抠白叠在地图上） ----------
  {
    file: 'landmark-pavilion.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-重檐古亭（济南）',
    prompt: `${WHITE_BG}一座中式重檐八角凉亭，黄琉璃瓦顶红柱，斗拱飞檐，国风青绿山水插画风格，色彩明丽，${NO_TEXT}`,
  },
  {
    file: 'landmark-pagoda.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-楼阁式古塔（淄博）',
    prompt: `${WHITE_BG}一座七层楼阁式青砖古塔，每层飞檐挂铃，塔刹挺拔，国风青绿山水插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-statue.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-白色人物雕像（潍坊）',
    prompt: `${WHITE_BG}一尊高大的白色古代文人石雕像，宽袖长袍拱手而立，方形石基座，国风插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-lighthouse.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-灯塔（烟台）',
    prompt: `${WHITE_BG}一座海滨白色灯塔，红色灯室顶，塔身修长带小窗，国风青绿山水插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-red-pavilion.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-海上红色楼阁（青岛）',
    prompt: `${WHITE_BG}一座建在礁石上的中式双层红色楼阁，黄瓦飞檐，类似回澜阁，国风青绿山水插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-monument.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-石碑纪念柱（泰安）',
    prompt: `${WHITE_BG}一座白色古代石碑纪念柱，顶部有碑额，立在山石基座上，庄重古朴，国风插画风格，${NO_TEXT}`,
  },
  {
    file: 'landmark-temple.jpeg', model: 'flash', size: '1024x1024',
    title: '点景-寺庙山门（济宁）',
    prompt: `${WHITE_BG}一座中式寺庙山门殿，单檐歇山顶红墙灰瓦，石阶与古树旁衬，国风青绿山水插画风格，${NO_TEXT}`,
  },

  // ---------- 济南辖区补图 3 张 ----------
  {
    file: 'jinan-jiefangge.jpeg', model: 'flash', size: '1600x900',
    title: '济南解放阁',
    prompt: `济南解放阁实景，高大青石台基上的重檐歇山顶仿古阁楼，檐角飞翘，周围绿树环抱，清晨柔和天光，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'jinan-qianfoshan.jpeg', model: 'flash', size: '1600x900',
    title: '济南千佛山',
    prompt: `济南千佛山风光，山腰古寺牌坊与红黄殿宇掩映在茂密林木间，石阶蜿蜒，远处淡青色山影，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'jinan-lingyansi.jpeg', model: 'flash', size: '1600x900',
    title: '长清灵岩寺',
    prompt: `济南长清灵岩寺古刹，山间殿宇飞檐与千年古树，清幽石阶，薄雾轻绕远山，写实风景摄影，${NO_TEXT}`,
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
const manifest = { generated_at: new Date().toISOString(), batch: 'map-assets', skill: 'byted-ark-seedream-skill', items: [] };
for (let i = 0; i < SPECS.length; i++) {
  const r = await runOne(SPECS[i], i);
  manifest.items.push(r);
  await writeFile(path.join(OUT_DIR, 'manifest-map.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
const ok = manifest.items.filter((x) => x.status === 'ok').length;
console.log(`\n全部结束：${ok}/${SPECS.length} 成功`);
