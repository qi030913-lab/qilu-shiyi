import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOME_BACKGROUND,
  HOME_BG_PRESETS,
  resolveHomeBackground,
} from '@/constants/homeBackground'

describe('首页背景预设解析', () => {
  it('提供 7 个内置预设，默认青绿山海与后端一致', () => {
    expect(HOME_BG_PRESETS.map((p) => p.key)).toEqual([
      'blue_sea',
      'deep_jade',
      'indigo_gongbi',
      'blue_dawn',
      'mist_peaks',
      'ink_river',
      'plain_paper',
    ])
    expect(DEFAULT_HOME_BACKGROUND.presetKey).toBe('blue_sea')
    const resolved = resolveHomeBackground(DEFAULT_HOME_BACKGROUND)
    expect(resolved.preset?.label).toBe('青绿山海')
    expect(resolved.imageVar).toMatch(/^url\(".*"\)$/)
  })

  it('素宣留白不铺图，仅保留纸色渐变', () => {
    const resolved = resolveHomeBackground({ presetKey: 'plain_paper', imageUrl: null })
    expect(resolved.imageVar).toBe('none')
    expect(resolved.imageUrl).toBeNull()
    expect(resolved.overlayVar).toContain('radial-gradient')
  })

  it('自定义图片优先使用上传地址，引号被转义', () => {
    const resolved = resolveHomeBackground({
      presetKey: 'custom',
      imageUrl: '/media/uploads/a"b.jpg',
    })
    expect(resolved.imageUrl).toBe('/media/uploads/a"b.jpg')
    expect(resolved.imageVar).toBe('url("/media/uploads/a\\"b.jpg")')
  })

  it('未知预设回落到青绿山海', () => {
    const resolved = resolveHomeBackground({ presetKey: 'unknown' as never, imageUrl: null })
    expect(resolved.preset?.key).toBe('blue_sea')
  })
})
