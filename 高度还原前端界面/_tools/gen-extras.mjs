// 高度还原对照原型补图批次：node _tools/gen-extras.mjs
// 顺序调用 byted-ark-seedream-skill，产物入 assets/img/extras，manifest 同目录
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/高度还原前端界面/assets/img/extras';

const NO_TEXT = '画面不出现任何文字、字母、数字、牌匾题字、水印';

const SPECS = [
  // ---------- Pro：吉祥物与肖像（质量敏感） ----------
  {
    file: 'robot-mascot.jpeg', model: 'pro', size: '1024x1024',
    title: '国风蓝白机器人吉祥物',
    prompt: `可爱的中国风AI机器人吉祥物，圆润的白色机身配青蓝色发光面罩与金色细节，头顶小巧的古代官帽造型天线，大眼睛显示微笑弧线，一只手抬起打招呼，3D皮克斯质感渲染，纯净淡青色宣纸纹理背景，柔和棚拍光，主体居中，${NO_TEXT}`,
  },
  {
    file: 'teacher-avatar.jpeg', model: 'pro', size: '1024x1024',
    title: '中年男教师头像',
    prompt: '一位四十岁左右的中国中学男教师正面肖像，戴细框眼镜，穿浅蓝色衬衫，温和微笑，干净的浅灰纯色背景，柔和自然光，写实人像摄影，肩部以上构图，主体居中',
  },
  {
    file: 'student-avatar-1.jpeg', model: 'pro', size: '1024x1024',
    title: '女大学生头像',
    prompt: '一位二十岁中国女大学生正面肖像，黑色长发，白色卫衣，开朗微笑，浅米色纯色背景，柔和自然光，写实人像摄影，肩部以上构图，主体居中',
  },
  {
    file: 'student-avatar-2.jpeg', model: 'pro', size: '1024x1024',
    title: '男大学生头像甲',
    prompt: '一位二十岁中国男大学生正面肖像，短发，深蓝色T恤，阳光微笑，浅灰蓝纯色背景，柔和自然光，写实人像摄影，肩部以上构图，主体居中',
  },
  {
    file: 'student-avatar-3.jpeg', model: 'pro', size: '1024x1024',
    title: '男大学生头像乙',
    prompt: '一位二十岁中国男研究生正面肖像，戴黑框眼镜，浅灰色针织衫，文静微笑，暖白色纯色背景，柔和自然光，写实人像摄影，肩部以上构图，主体居中',
  },

  // ---------- Flash：泉水四景 ----------
  {
    file: 'spring-baotu.jpeg', model: 'flash', size: '1600x900',
    title: '趵突泉',
    prompt: `济南趵突泉园林实景，泉池中央三股泉水喷涌，岸边飞檐翘角的中式凉亭与垂柳，池水清澈碧绿，清晨柔光，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'spring-daming.jpeg', model: 'flash', size: '1600x900',
    title: '大明湖',
    prompt: `济南大明湖夏日风光，开阔湖面荷叶田田，远处湖心岛上的古亭历下亭与石拱桥，垂柳拂水，蓝天白云倒影，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'spring-heihu.jpeg', model: 'flash', size: '1600x900',
    title: '黑虎泉',
    prompt: `济南黑虎泉，青石崖壁下三只石雕兽首口中喷出泉水注入方池，泉水碧绿，周围假山与古树荫，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'spring-wulong.jpeg', model: 'flash', size: '1600x900',
    title: '五龙潭',
    prompt: `济南五龙潭深碧色水潭，潭边古亭与曲折石桥，茂密古树环绕，水面平静倒映亭台，幽深清凉，写实风景摄影，${NO_TEXT}`,
  },

  // ---------- Flash：关于页三条横幅 ----------
  {
    file: 'about-banner-1.jpeg', model: 'flash', size: '2560x1080',
    title: '关于-平台介绍横幅（山水雕像亭台）',
    prompt: `超宽幅中国水墨青绿山水，前景湖边一座古代文人石雕像与飞檐凉亭，中景平静水面与轻舟，远景云雾层叠的青色山峦，淡青蓝水墨色调，宣纸纹理，意境空灵，${NO_TEXT}`,
  },
  {
    file: 'about-banner-2.jpeg', model: 'flash', size: '2560x1080',
    title: '关于-三理念横幅（山湖亭台）',
    prompt: `超宽幅青绿水墨山水画，山间湖面上几处中式亭台楼阁，云雾缭绕，松树与礁石，大面积柔和雾白留白，淡青蓝色调，宣纸质感，${NO_TEXT}`,
  },
  {
    file: 'about-banner-campus.jpeg', model: 'flash', size: '2560x1080',
    title: '关于-共建横幅（大学校园）',
    prompt: `超宽幅现代大学校园全景，红砖与浅色的教学楼群、图书馆与宽阔草坪，远处淡青色水墨山峦云雾，写实建筑摄影融合水墨背景，明亮日光，${NO_TEXT}`,
  },

  // ---------- Flash：价值卡与条目素材 ----------
  {
    file: 'value-graduation.jpeg', model: 'flash', size: '1600x900',
    title: '价值-教育（学士帽书本）',
    prompt: `木桌上一本翻开的厚书上放着深蓝色学士帽，旁边几册书本与钢笔，校园窗边柔和暖光，浅景深，写实静物摄影，${NO_TEXT}`,
  },
  {
    file: 'value-pottery.jpeg', model: 'flash', size: '1600x900',
    title: '价值-经济（黑陶手作）',
    prompt: `山东龙山黑陶手工艺静物，几件乌黑发亮的手工陶罐陶杯摆放在粗麻布与木架上，工作台上有刻花工具，暖色侧光，写实摄影，浅景深，${NO_TEXT}`,
  },
  {
    file: 'entry-hero-fair-wide.jpeg', model: 'flash', size: '2560x1080',
    title: '详情页宽幅 Hero（白天庙会大门）',
    prompt: `济南趵突泉春节庙会白天全景，仿古大门前人群熙攘，成串大红灯笼高挂，舞龙舞狮队伍，远处飞檐古建筑与冬日树枝，热闹喜庆，写实纪实摄影，${NO_TEXT}`,
  },
  {
    file: 'work-grotto.jpeg', model: 'flash', size: '1600x900',
    title: '学生成果-云端石窟',
    prompt: `山东山间佛教石窟外景，崖壁上一排雕刻佛像的洞窟，石阶蜿蜒而上，云雾缭绕山腰，青色山影，庄严静谧，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'lantern-lion.jpeg', model: 'flash', size: '1600x900',
    title: '舞狮花灯（移动首页/成果卡）',
    prompt: `春节庙会舞龙舞狮表演特写，红黄相间的南狮醒狮头造型生动，背景挂满红灯笼与花灯，人群虚化，喜庆热烈，写实纪实摄影，${NO_TEXT}`,
  },
  {
    file: 'embroidery.jpeg', model: 'flash', size: '1600x900',
    title: '鲁绣刺绣特写',
    prompt: `鲁绣传统刺绣织物特写，绷架上牡丹凤凰纹样的精细丝线刺绣，红蓝金配色，针线与剪刀在旁，木桌柔和自然光，微距写实摄影，${NO_TEXT}`,
  },
  {
    file: 'kite.jpeg', model: 'flash', size: '1600x900',
    title: '潍坊沙燕风筝',
    prompt: `潍坊传统沙燕风筝特写，彩绘燕子造型风筝色彩艳丽，几只风筝悬挂在老木墙上，旁边竹骨架与制风筝工具，暖色光，民俗静物摄影，${NO_TEXT}`,
  },
  {
    file: 'taishan-stone.jpeg', model: 'flash', size: '1600x900',
    title: '泰山摩崖石刻',
    prompt: `泰山山间摩崖石刻群，巨大崖壁上布满古代碑刻（刻痕抽象不辨识），苍松斜出，云雾弥漫，厚重历史感，写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'dialect-elder.jpeg', model: 'flash', size: '1600x900',
    title: '老人讲述方言',
    prompt: `山东农村院落里一位白发老人坐在木凳上讲话，手势生动，对面一支录音笔，土墙与玉米串背景，午后暖光，纪实人像摄影，浅景深，${NO_TEXT}`,
  },
  {
    file: 'taishan-sunrise.jpeg', model: 'flash', size: '1600x900',
    title: '泰山日出',
    prompt: `泰山顶峰云海日出，橙金色朝阳从翻涌云海上跃出，远山剪影与迎客松，天空渐变暖橙到青蓝，壮丽写实风景摄影，${NO_TEXT}`,
  },
  {
    file: 'pancake.jpeg', model: 'flash', size: '1600x900',
    title: '周村烧饼',
    prompt: `周村芝麻薄脆烧饼特写，竹编盘里摆满沾满白芝麻的金黄薄饼，旁边一杯清茶，木桌暖光，美食静物摄影，浅景深，${NO_TEXT}`,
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
const manifest = { generated_at: new Date().toISOString(), skill: 'byted-ark-seedream-skill', items: [] };
for (let i = 0; i < SPECS.length; i++) {
  const r = await runOne(SPECS[i], i);
  manifest.items.push(r);
  await writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
}
const ok = manifest.items.filter((x) => x.status === 'ok').length;
console.log(`\n全部结束：${ok}/${SPECS.length} 成功`);
