// 首页背景运营：内置水墨长卷预设与全局 CSS 变量解析。
// 内置图走 Vite 打包（开发/构建自动换哈希路径），自定义图走 media.Media 上传地址。
// 背景只作用于首页：App.vue 仅在 route.name === 'home' 时向 :root 注入变量。
import blueSeaImg from '@/assets/images/hero/bg-blue-sea.jpeg'
import deepJadeImg from '@/assets/images/hero/bg-deep-jade.jpeg'
import indigoGongbiImg from '@/assets/images/hero/bg-indigo-gongbi.jpeg'
import blueDawnImg from '@/assets/images/hero/bg-blue-dawn.jpeg'
import mistPeaksImg from '@/assets/images/home/hero-bg.webp'
import inkRiverImg from '@/assets/images/map-stage-bg.jpeg'
import type { HomeBackgroundPreset, PublicHomeBackground } from '@/types'

export interface HomeBackgroundPresetItem {
  key: HomeBackgroundPreset
  label: string
  desc: string
  /** 管理页缩略图；素宣留白为 null，用纸色块表示 */
  thumb: string | null
  /** 背景层实际图片地址；素宣留白为 null */
  imageUrl: string | null
  /** 纸罩渐变，保证卡片与文字在图上仍可读 */
  overlay: string
}

const IMAGE_VEIL =
  'linear-gradient(180deg, rgba(244, 248, 251, 0.12) 0%, rgba(241, 246, 250, 0.16) 42%, rgba(238, 244, 248, 0.44) 100%)'
const PAPER_VEIL =
  'radial-gradient(1200px 480px at 85% -8%, rgba(125, 170, 200, 0.18), transparent 60%), radial-gradient(900px 420px at -10% 30%, rgba(74, 166, 148, 0.1), transparent 55%)'

export const HOME_BG_PRESETS: HomeBackgroundPresetItem[] = [
  {
    key: 'blue_sea',
    label: '青绿山海',
    desc: '当前默认 · 左崖亭台、右海楼阁，齐鲁山海长卷',
    thumb: blueSeaImg,
    imageUrl: blueSeaImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'deep_jade',
    label: '深蓝青碧',
    desc: '靛蓝山崖与青碧群峰交融，沉稳浓郁',
    thumb: deepJadeImg,
    imageUrl: deepJadeImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'indigo_gongbi',
    label: '靛青工笔',
    desc: '青花瓷式工笔重彩，祥云海浪典雅沉静',
    thumb: indigoGongbiImg,
    imageUrl: indigoGongbiImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'blue_dawn',
    label: '蓝金晨曦',
    desc: '深蓝长卷配茶金晨光，沉静华贵',
    thumb: blueDawnImg,
    imageUrl: blueDawnImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'mist_peaks',
    label: '云海仙山',
    desc: '淡墨群峰与云海留白，气质清雅',
    thumb: mistPeaksImg,
    imageUrl: mistPeaksImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'ink_river',
    label: '青岚孤帆',
    desc: '青绿山水与一叶孤帆，舒展通透',
    thumb: inkRiverImg,
    imageUrl: inkRiverImg,
    overlay: IMAGE_VEIL,
  },
  {
    key: 'plain_paper',
    label: '素宣留白',
    desc: '不铺长卷，只保留淡青宣纸底，内容最清爽',
    thumb: null,
    imageUrl: null,
    overlay: PAPER_VEIL,
  },
]

export const DEFAULT_HOME_BACKGROUND: PublicHomeBackground = {
  presetKey: 'blue_sea',
  imageUrl: null,
}

/** 引号转义，避免构造 CSS var 时注入闭合引号 */
function cssUrl(url: string): string {
  return `url("${url.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}")`
}

export interface ResolvedHomeBackground {
  preset: HomeBackgroundPresetItem | undefined
  imageUrl: string | null
  /** 供 --ql-home-bg-image 使用；none 表示不铺图 */
  imageVar: string
  /** 供 --ql-home-bg-overlay 使用 */
  overlayVar: string
}

export function resolveHomeBackground(
  config: PublicHomeBackground | null | undefined,
): ResolvedHomeBackground {
  const key = config?.presetKey ?? 'blue_sea'
  if (key === 'custom') {
    return {
      preset: undefined,
      imageUrl: config?.imageUrl ?? null,
      imageVar: config?.imageUrl ? cssUrl(config.imageUrl) : cssUrl(blueSeaImg),
      overlayVar: IMAGE_VEIL,
    }
  }
  const preset = HOME_BG_PRESETS.find((item) => item.key === key) ?? HOME_BG_PRESETS[0]
  return {
    preset,
    imageUrl: preset.imageUrl,
    imageVar: preset.imageUrl ? cssUrl(preset.imageUrl) : 'none',
    overlayVar: preset.overlay,
  }
}
