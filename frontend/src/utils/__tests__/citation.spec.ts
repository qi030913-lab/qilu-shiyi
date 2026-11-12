import { describe, expect, it } from 'vitest'
import { apaCitation, gbCitation } from '@/utils/citation'
import type { EntryDetail } from '@/types'

// 仅引用生成所需字段，其余用类型断言补足，避免夹具与完整 schema 耦合
const base = {
  id: 7,
  title: '济南油旋的百年市井香气',
  updatedAt: '2026-10-01T08:30:00.000Z',
} as EntryDetail

describe('citation 引用格式', () => {
  it('GB/T 7714：无作者时回落研学社署名', () => {
    const text = gbCitation(base)
    expect(text).toContain('齐鲁拾遗研学社')
    expect(text).toContain('济南油旋的百年市井香气[EB/OL]')
    expect(text).toContain('2026-10-01')
    expect(text).toContain('https://www.qilusyi.cn/item/7')
  })

  it('GB/T 7714：优先使用条目作者', () => {
    const text = gbCitation({ ...base, authorName: '王小溪' })
    expect(text.startsWith('王小溪.')).toBe(true)
  })

  it('APA：含日期、英文回落署名与来源链接', () => {
    const text = apaCitation(base)
    expect(text).toContain('Qilu Shiyi Studio. (2026-10-01).')
    expect(text).toContain('Retrieved from https://www.qilusyi.cn/item/7')
  })
})
