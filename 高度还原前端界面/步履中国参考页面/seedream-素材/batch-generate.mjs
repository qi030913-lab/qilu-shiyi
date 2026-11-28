// 齐鲁拾遗 · Seedream 批量素材生成驱动
// 顺序调用 byted-ark-seedream-skill 的 generate.js，失败不中断，逐项写入 manifest.json
import { spawn } from 'node:child_process';
import { mkdir, copyFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

const SKILL_DIR = 'C:/Users/admin/.claude/skills/byted-ark-seedream-skill';
const OUT_DIR = 'C:/Users/admin/Desktop/project/11.11 齐鲁拾遗/齐鲁拾遗(1)/齐鲁拾遗/步履中国参考页面/步履中国参考页面/seedream-素材';

const SPECS = [
  {
    file: '01-hero-bg.jpeg', model: 'pro', size: '2560x1080', optimize: false,
    title: '水墨山水横幅主背景',
    prompt: '中国水墨青绿山水画风格的超宽横幅背景图，左侧是泰山悬崖摩崖石刻与灰瓦古寺、苍松，中部云雾缭绕的层叠远山渐隐于云海、留出大片柔和雾白留白，右侧是平静海面、水上中式亭阁与朦胧现代城市天际线，淡青蓝与水墨灰绿色调，宣纸纹理质感，意境空灵，画面无人物、无文字、无水印',
  },
  {
    file: '02-cat-festival.jpeg', model: 'flash', size: '1600x900',
    title: '分类-岁时礼俗（春节庙会红灯笼）',
    prompt: '中国北方春节庙会场景，街巷上空挂满成排大红灯笼，温暖的红金色调，游人如织的剪影，远处有仿古牌楼，喜庆热烈的节日氛围，写实摄影风格，浅景深',
  },
  {
    file: '03-cat-food.jpeg', model: 'flash', size: '1600x900',
    title: '分类-老家味道（山东小吃）',
    prompt: '山东家常小吃俯拍特写，木桌上一碗热气腾腾的肉粥糁汤配葱花，旁边摆着杂粮煎饼和蒸包子、小碟咸菜，暖色调自然光，乡土烟火气，美食摄影',
  },
  {
    file: '04-cat-street.jpeg', model: 'flash', size: '1600x900',
    title: '分类-街头巷尾（老城古街）',
    prompt: '山东老城古街巷，青灰砖瓦房的传统店铺沿街排开，门口挂着红灯笼，石板路，远处可见淡墨色山影，行人稀少，黄昏暖光，写实摄影',
  },
  {
    file: '05-cat-dialect.jpeg', model: 'flash', size: '1600x900',
    title: '分类-齐鲁乡音（方言旧书）',
    prompt: '一本深蓝色封面的旧书，封面贴着宣纸书签，书签上是毛笔书法汉字，旁边散落几本竖排线装书与毛笔砚台，木桌，柔和侧光，写实静物摄影，浅景深',
  },
  {
    file: '06-cat-legend.jpeg', model: 'flash', size: '1600x900',
    title: '分类-信仰传说（古树石像）',
    prompt: '古树掩映下的古代石雕人物立像，石像风化斑驳，寺庙庭院中阳光透过树叶洒下斑驳光影，庄严静谧，写实摄影，浅景深',
  },
  {
    file: '07-cat-memory.jpeg', model: 'flash', size: '1600x900',
    title: '分类-故园记忆（石头老屋）',
    prompt: '中国北方山村的石头老屋，灰瓦石墙、木格窗，院门前一棵大树，午后暖阳，怀旧安静的故乡氛围，写实摄影',
  },
  {
    file: '08-cat-innovation.jpeg', model: 'flash', size: '1600x900',
    title: '分类-文化两创（VR数字文化）',
    prompt: '一位戴VR眼镜的年轻人伸手与蓝色全息投影互动，投影中浮现中式古建筑、文物与水墨山水的光影，现代科技蓝与传统元素融合，写实摄影风格',
  },
  {
    file: '09-entry-jinan-fair.jpeg', model: 'flash', size: '1600x900',
    title: '条目-济南趵突泉庙会夜景',
    prompt: '济南趵突泉春节庙会夜景，大红灯笼长廊映照着飞檐古亭，水面倒映灯光，人群摩肩接踵的剪影，热闹喜庆，写实夜景摄影',
  },
  {
    file: '10-entry-linyi-satang.jpeg', model: 'flash', size: '1600x900',
    title: '条目-临沂糁汤',
    prompt: '临沂特色早餐糁汤特写，粗陶碗中盛着浓郁的牛肉麦仁糁汤，撒香菜葱花，汤勺舀起，旁边油条与烙饼，木桌，清晨暖光，热气腾腾，美食摄影',
  },
  {
    file: '11-entry-qingdao-street.jpeg', model: 'flash', size: '1600x900',
    title: '条目-青岛老街百年记忆',
    prompt: '青岛百年老街，中西合璧的红瓦灰墙老建筑沿坡路排开，梧桐树荫，路牌与零星行人，宁静的旧城记忆，写实摄影',
  },
  {
    file: '12-entry-fishermen.jpeg', model: 'flash', size: '1600x900',
    title: '条目-黄海渔民号子',
    prompt: '黄海上一艘木质渔船，数名穿防水衣的渔民齐心协力拉动渔网缆绳，动作刚劲，海浪翻涌，金色黄昏逆光，纪实摄影风格，充满力量感',
  },
  {
    file: '13-entry-taishan-goddess.jpeg', model: 'flash', size: '1600x900',
    title: '条目-泰山奶奶传说（壁画）',
    prompt: '中国传统寺庙壁画风格的碧霞元君泰山奶奶端坐像，凤冠霞帔，神态慈祥，红金为主的浓艳重彩，周围祥云纹饰，工笔重彩壁画质感',
  },
  {
    file: '14-entry-yimeng-village.jpeg', model: 'flash', size: '1600x900',
    title: '条目-沂蒙山村',
    prompt: '沂蒙山区石头村落，层层石屋依山坡而建，石墙灰瓦与金黄银杏树，远山层叠，深秋午后暖阳，乡愁氛围，写实风景摄影',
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
  if (spec.optimize === false) args.push('--optimize', 'false');

  return new Promise((resolve) => {
    const child = spawn('node', args, {
      cwd: SKILL_DIR,
      env: { ...process.env, ARK_SEEDREAM_SAVE_PATH: OUT_DIR },
    });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { child.kill(); stderr += '\n[driver] 240s 超时终止'; }, 240000);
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
      const result = { index, file: spec.file, title: spec.title, model: spec.model, size: spec.size, prompt: spec.prompt };
      if (parsed?.success && parsed.images?.[0]?.download_success) {
        const src = parsed.images[0].local_path;
        const dst = path.join(OUT_DIR, spec.file);
        try {
          await copyFile(src, dst);
          await access(dst);
          result.status = 'ok';
          result.local_path = dst;
          result.url = parsed.images[0].url;
          result.api_model = parsed.metadata?.model;
          result.generation_time = parsed.metadata?.generation_time;
          console.log(`[${index + 1}/${SPECS.length}] OK  ${spec.file}  (${parsed.metadata?.generation_time}s)`);
        } catch (e) {
          result.status = 'copy_failed'; result.error = String(e.message); result.url = parsed.images[0]?.url;
          console.log(`[${index + 1}/${SPECS.length}] COPY-FAIL ${spec.file}: ${e.message}`);
        }
      } else {
        result.status = 'failed';
        result.error = parsed?.error || `exit=${code}`;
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
console.log(`\n全部结束：${ok}/${SPECS.length} 成功，清单见 manifest.json`);
