// 数字口径统一收口：条目计数、浏览量等展示用，万/k 缩写与原型看板一致
export function formatCount(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}
