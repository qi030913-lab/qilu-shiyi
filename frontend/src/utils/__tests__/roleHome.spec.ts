import { describe, expect, it } from 'vitest'
import { roleHome } from '../roleHome'

describe('roleHome', () => {
  it('管理员落管理控制台', () => {
    expect(roleHome('admin')).toBe('/console/summary')
  })

  it('教师落教师工作台', () => {
    expect(roleHome('teacher')).toBe('/workspace/dashboard')
  })

  it('学生与未知角色落学生工作台', () => {
    expect(roleHome('student')).toBe('/studio')
    expect(roleHome(undefined)).toBe('/studio')
    expect(roleHome(null)).toBe('/studio')
  })
})
