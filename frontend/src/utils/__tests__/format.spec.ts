import { describe, expect, it } from 'vitest'
import { formatCount } from '@/utils/format'

describe('formatCount', () => {
  it('千以内原样返回字符串', () => {
    expect(formatCount(0)).toBe('0')
    expect(formatCount(999)).toBe('999')
  })

  it('千级缩写为 k', () => {
    expect(formatCount(1000)).toBe('1.0k')
    expect(formatCount(2600)).toBe('2.6k')
  })

  it('万级缩写为万', () => {
    expect(formatCount(10000)).toBe('1.0万')
    expect(formatCount(286500)).toBe('28.6万')
  })
})
