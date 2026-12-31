// 数字口径统一收口：条目计数、浏览量等展示用，万/k 缩写与原型看板一致
export function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

// ISO 时间 → 'YYYY-MM-DD'，入参非法时回退原样输出
export function formatDate(input: string | null | undefined): string {
  if (!input) return '—'
  const d = new Date(input)
  if (Number.isNaN(d.getTime())) return input
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

// ISO 时间 → 'MM-DD HH:mm'，工作台紧凑列口径
export function formatDateTime(input: string | null | undefined): string {
  if (!input) return '—'
  const d = new Date(input)
  if (Number.isNaN(d.getTime())) return input
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

// ISO 时间 → 'YYYY-MM-DD HH:mm'，个人中心消息等需要完整日期的场景
export function formatDateTimeFull(input: string | null | undefined): string {
  if (!input) return ''
  const d = new Date(input)
  if (Number.isNaN(d.getTime())) return input
  return `${formatDate(input)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}
