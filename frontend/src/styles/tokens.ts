/**
 * 设计 Token 的 TS 镜像，与 _variables.scss 保持同源，改色两处同改。
 * 主要供 ECharts（水墨地图、看板图表）等 JS 运行时取色。
 */
export const colors = {
  // 墨青主品牌
  primary: {
    50: '#eef4f8',
    100: '#d6e5ef',
    200: '#adcbdf',
    300: '#7daac8',
    400: '#4d88ae',
    500: '#2f6d96',
    600: '#1f557a',
    700: '#1a4563',
    800: '#163850',
    900: '#102a3d',
  },
  // 青绿
  jade: {
    50: '#edf7f4',
    100: '#d2ece5',
    200: '#a6d9cc',
    300: '#74c0b0',
    400: '#4aa694',
    500: '#358a7a',
    600: '#2a6f62',
    700: '#255a50',
    800: '#204841',
    900: '#1b3a35',
  },
  // 朱砂
  cinnabar: {
    50: '#fdf0ee',
    100: '#fadcd8',
    200: '#f4b8b1',
    300: '#eb8b80',
    400: '#dd5f52',
    500: '#c8402f',
    600: '#a93226',
    700: '#8c2a21',
    800: '#722620',
    900: '#5f231f',
  },
  // 赭石茶金
  ochre: { 50: '#faf3e8', 100: '#f2e2c8', 300: '#d9b177', 500: '#b98a48', 700: '#8f6733' },
  // 墨色文字
  ink: {
    900: '#1c2b33',
    800: '#2c3e48',
    700: '#40535d',
    600: '#5a6d76',
    500: '#788991',
    400: '#9aabb2',
  },
  // 宣纸背景
  paper: { 50: '#fdfbf5', 100: '#f9f4e8', 200: '#f3ecd9', 300: '#e9dfc6' },
  card: '#fffefb',
  // 功能色
  success: '#358a7a',
  warning: '#d9932b',
  danger: '#c8402f',
  info: '#4d88ae',
} as const

/** ECharts 水墨地图专用调色板（青绿山水 + 茶金边界，对齐静态高保真版） */
export const inkMapPalette = {
  regionFill: 'rgba(84, 134, 118, 0.9)', // 青绿区块，舞台山水微微透出
  regionFillEmphasis: 'rgba(38, 105, 92, 0.82)',
  border: '#b98a48', // 茶金边界
  borderEmphasis: '#8f6733',
  label: '#ffffff',
  bubble: ['#a6d9cc', '#74c0b0', '#4aa694', '#2f6d96', '#1a4563'],
  marker: '#c8402f',
  tooltipBg: 'rgba(253, 251, 245, 0.96)',
  tooltipBorder: '#e9dfc6',
  text: '#2c3e48',
}

/** 通用图表序列色（学生成长/环图/看板） */
export const chartSeries = ['#2f6d96', '#4aa694', '#d9b177', '#dd5f52', '#7daac8', '#b98a48', '#358a7a']

export const fontFamily = {
  brush: "'Ma Shan Zheng','LiSu','STKaiti','KaiTi','STSong',serif",
  song: "'Noto Serif SC','Source Han Serif SC','STSong','SimSun',serif",
  sans: "'PingFang SC','Microsoft YaHei','Noto Sans SC',system-ui,sans-serif",
}
