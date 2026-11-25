// 单图重试：水墨亭子引言插画
// node _tools/gen-pavilion-retry.mjs
import { spawn } from 'node:child_process';
import { copyFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';
const FILE = 'ink-pavilion-quote.jpeg';
const PROMPT = `中国传统水墨淡彩画，宣纸米白底色，右下角一座飞檐翘角的山间凉亭与几棵松树，远处淡青色云雾山峦，大面积柔和留白，意境清雅，水墨画集中在画面右下三分之一区域，左上大片空白，画面不出现任何文字、字母、数字、牌匾题字、印章、水印`;

function attempt(round) {
  return new Promise((resolve) => {
    const child = spawn('node', [
      'scripts/generate.js', '--model', 'flash', '--offline-models',
      '--size', '1600x900', '--watermark', 'false', '--prompt', PROMPT,
    ], { cwd: SKILL_DIR, env: { ...process.env, ARK_SEEDREAM_SAVE_PATH: OUT_DIR } });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill(); stderr += '\n[driver] 300s 超时'; }, 300000);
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
        const dst = path.join(OUT_DIR, FILE);
        await copyFile(parsed.images[0].local_path, dst);
        await access(dst);
        console.log(`第 ${round} 次尝试 OK -> ${FILE}`);
        resolve(true);
      } else {
        console.log(`第 ${round} 次尝试 FAIL: ${parsed?.error || `exit=${code}`} ${stderr.slice(-200)}`);
        resolve(false);
      }
    });
  });
}

for (let i = 1; i <= 3; i++) {
  if (await attempt(i)) process.exit(0);
}
console.error('三次尝试均失败');
process.exit(1);
