// 姓氏字牌底色：与参考站 data.js avatarTone 同算法同色板（全站单一出口）
const AVATAR_TONES = ['#2f6d96', '#358a7a', '#b98a48', '#c8402f', '#7a5ca8', '#4d88ae', '#a93226', '#2a6f62']

export function avatarTone(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}