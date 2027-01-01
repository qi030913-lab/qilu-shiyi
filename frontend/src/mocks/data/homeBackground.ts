// 首页背景运营 mock 内存池（刷新页面即重置）：与后端 siteops.HomeBackground#1 + console/home_background.py 同构。
import type {
  ConsoleHomeBackground,
  HomeBackgroundPreset,
  HomeBackgroundUpdate,
  PublicHomeBackground,
} from '@/types'
import { resolveMockMediaUrl } from './siteops'

export const HOME_BG_PRESET_KEYS: HomeBackgroundPreset[] = [
  'blue_sea',
  'deep_jade',
  'indigo_gongbi',
  'blue_dawn',
  'mist_peaks',
  'ink_river',
  'plain_paper',
  'custom',
]

let state: ConsoleHomeBackground = {
  presetKey: 'blue_sea',
  imageId: null,
  imageUrl: null,
  updatedByName: '平台管理员',
  updatedAt: null,
}

export function getMockConsoleHomeBackground(): ConsoleHomeBackground {
  return { ...state }
}

export function getMockPublicHomeBackground(): PublicHomeBackground {
  return {
    presetKey: state.presetKey,
    imageUrl: state.presetKey === 'custom' ? state.imageUrl : null,
  }
}

export function updateMockHomeBackground(body: HomeBackgroundUpdate): {
  row: ConsoleHomeBackground
  changes: Record<string, { from: unknown; to: unknown }>
} {
  const hasImageField = 'imageId' in body
  const imageId = body.imageId ?? null
  let nextImageId = state.imageId
  let nextImageUrl = state.imageUrl

  if (hasImageField && imageId !== null) {
    const url = resolveMockMediaUrl(imageId)
    if (url === undefined) {
      throw Object.assign(new Error(`图片媒体不存在：${imageId}`), {
        status: 422,
        code: 'media_not_found',
      })
    }
    nextImageId = imageId
    nextImageUrl = url
  } else if (hasImageField && imageId === null && body.presetKey === undefined) {
    nextImageId = null
    nextImageUrl = null
  }

  let nextPreset: HomeBackgroundPreset
  if (body.presetKey !== undefined && body.presetKey !== 'custom') {
    nextPreset = body.presetKey
    nextImageId = null
    nextImageUrl = null
  } else if (hasImageField && imageId === null && body.presetKey === undefined) {
    nextPreset = 'blue_sea'
  } else if (nextImageId !== null) {
    nextPreset = 'custom'
  } else {
    throw Object.assign(new Error('自定义背景必须上传图片'), {
      status: 422,
      code: 'home_background_image_required',
    })
  }

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (nextPreset !== state.presetKey) {
    changes.presetKey = { from: state.presetKey, to: nextPreset }
  }
  if (nextImageId !== state.imageId) {
    changes.imageId = { from: state.imageId, to: nextImageId }
  }
  if (Object.keys(changes).length) {
    state = {
      ...state,
      presetKey: nextPreset,
      imageId: nextImageId,
      imageUrl: nextImageUrl,
      updatedAt: new Date().toISOString(),
    }
  }
  return { row: { ...state }, changes }
}
