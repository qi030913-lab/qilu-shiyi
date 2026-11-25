// 学生成果页补图：3 张学生真人头像（student-avatar-4/5/6），每张最多重试 3 次
// node _tools/gen-works-avatars.mjs
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';

const NO_TEXT = '画面不出现任何文字、字母、数字、牌匾题字、印章、水印';
const COMMON = '写实人像摄影，柔和自然光，浅灰蓝色纯色背景，肩部以上正面证件肖像，浅景深，真实皮肤质感，亲切自然的微笑，高清';

const SPECS = [
  {
    file: 'student-avatar-4.jpeg',
    prompt: `${COMMON}，一位扎马尾辫的中国女大学生，穿米白色针织衫，${NO_TEXT}`,
  },
  {
    file: 'student-avatar-5.jpeg',
    prompt: `${COMMON}，一位戴细框眼镜的中国男大学生，穿浅蓝色衬衫，${NO_TEXT}`,
  },
  {
    file: 'student-avatar-6.jpeg',
    prompt: `${COMMON}，一位留短发的中国女大学生，穿淡青色卫衣，${NO_TEXT}`,
  },
];

function runOnce(spec) {
  const args = [
    'scripts/generate.js',
    '--model', 'flash',
    '--offline-models',
    '--size', '1024x1024',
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
      if (parsed?.success && parsed.images?.[0]?.download_success) {
        const dst = path.join(OUT_DIR, spec.file);
        await copyFile(parsed.images[0].local_path, dst);
        try { await access(dst); resolve({ ok: true, dst }); }
        catch (e) { resolve({ ok: false, error: e.message }); }
      } else {
        resolve({ ok: false, error: parsed?.error || `exit=${code}`, stderr: stderr.slice(-200) });
      }
    });
  });
}

await mkdir(OUT_DIR, { recursive: true });
const manifest = { generated_at: new Date().toISOString(), items: [] };
for (const spec of SPECS) {
  let r = { ok: false };
  for (let attempt = 1; attempt <= 3 && !r.ok; attempt++) {
    console.log(`${spec.file} 第 ${attempt} 次尝试…`);
    r = await runOnce(spec);
    if (!r.ok) console.log(`  失败：${r.error}`);
  }
  console.log(r.ok ? `OK  ${spec.file}` : `GIVE-UP ${spec.file}: ${r.error}`);
  manifest.items.push({ file: spec.file, ...r });
  await writeFile(path.join(OUT_DIR, 'manifest-works.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
console.log(`\n全部结束：${manifest.items.filter((x) => x.ok).length}/${SPECS.length} 成功`);
