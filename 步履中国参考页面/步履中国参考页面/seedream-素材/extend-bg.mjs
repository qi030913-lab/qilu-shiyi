// 背景图.png 纵向扩图驱动：参考图图生图（Seedream 5.0 Pro）
// 目标：保持原构图，加高到 2560x1080，并彻底去除烤入文字/印章，输出纯净山水母版
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/步履中国参考页面/步履中国参考页面/seedream-素材';

// 参考图压到 768 宽 JPEG（Windows CreateProcess 命令行 ~32k 字符限制；Seedream 内部会再缩放）
function refDataUri() {
  const src = path.join(DIR, '背景图.png');
  const png = readFileSync(src);
  const m = png.length;
  // 无 sharp 依赖，改用 skill 同环境 Node 无法解码 PNG；这里读取预生成的压缩 JPEG
  // （由 Python 预先生成为 _ref-768.jpg）
  const jpg = readFileSync(path.join(DIR, '_ref-768.jpg'));
  console.log(`参考图: 背景图.png ${m}B -> _ref-768.jpg ${jpg.length}B`);
  return 'data:image/jpeg;base64,' + jpg.toString('base64');
}

const PROMPT = [
  '以参考图为基准做纵向扩图与净化重绘，严格保持参考图的水墨青绿山水构图、元素位置与淡青蓝灰绿色调：',
  '左侧泰山悬崖摩崖石刻、灰瓦古寺与苍松，中部云雾缭绕的层叠远山与大片雾白留白，',
  '右侧高耸远山、平静海面、水上中式亭阁与朦胧现代城市天际线；',
  '向上延展淡青天空与薄雾，向下延展云海与水面，形成更舒展的横幅比例。',
  '彻底移除参考图中所有文字、毛笔书法、题字、竖排诗句、标语、红色印章、徽章与标志，',
  '画面纯净，无人物、无文字、无水印，宣纸纹理质感，意境空灵。',
].join('');

const args = [
  'scripts/generate.js',
  '--model', 'pro',
  '--offline-models',
  '--size', '2560x1080',
  '--watermark', 'false',
  '--optimize', 'false',
  '--reference_images', JSON.stringify([refDataUri()]),
  '--prompt', PROMPT,
];

await mkdir(DIR, { recursive: true });
const child = spawn('node', args, {
  cwd: SKILL_DIR,
  env: { ...process.env, ARK_SEEDREAM_SAVE_PATH: DIR },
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
  if (parsed?.success && parsed.images?.[0]?.download_success) {
    const dst = path.join(DIR, '15-hero-bg-tall.jpeg');
    await copyFile(parsed.images[0].local_path, dst);
    console.log('OK ->', dst);
    console.log('model:', parsed.metadata?.model, 'time:', parsed.metadata?.generation_time, 's');
  } else {
    console.error('FAIL exit=', code, parsed?.error || stderr || stdout.slice(-800));
    process.exit(1);
  }
});
