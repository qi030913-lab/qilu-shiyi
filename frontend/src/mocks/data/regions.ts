import type { Region } from '@/types'

// 山东省 16 设区市，质心为 WGS-84 近似坐标（阶段 2 由 GeoJSON centroids.json 覆盖）
export const mockRegions: Region[] = [
  { adcode: 370100, name: '济南市', level: 'city', parentAdcode: 370000, center: [117.12, 36.65] },
  { adcode: 370200, name: '青岛市', level: 'city', parentAdcode: 370000, center: [120.38, 36.07] },
  { adcode: 370300, name: '淄博市', level: 'city', parentAdcode: 370000, center: [118.05, 36.81] },
  { adcode: 370400, name: '枣庄市', level: 'city', parentAdcode: 370000, center: [117.32, 34.81] },
  { adcode: 370500, name: '东营市', level: 'city', parentAdcode: 370000, center: [118.67, 37.43] },
  { adcode: 370600, name: '烟台市', level: 'city', parentAdcode: 370000, center: [121.45, 37.46] },
  { adcode: 370700, name: '潍坊市', level: 'city', parentAdcode: 370000, center: [119.16, 36.71] },
  { adcode: 370800, name: '济宁市', level: 'city', parentAdcode: 370000, center: [116.59, 35.41] },
  { adcode: 370900, name: '泰安市', level: 'city', parentAdcode: 370000, center: [117.09, 36.2] },
  { adcode: 371000, name: '威海市', level: 'city', parentAdcode: 370000, center: [122.12, 37.51] },
  { adcode: 371100, name: '日照市', level: 'city', parentAdcode: 370000, center: [119.53, 35.42] },
  { adcode: 371300, name: '临沂市', level: 'city', parentAdcode: 370000, center: [118.36, 35.1] },
  { adcode: 371400, name: '德州市', level: 'city', parentAdcode: 370000, center: [116.36, 37.43] },
  { adcode: 371500, name: '聊城市', level: 'city', parentAdcode: 370000, center: [115.98, 36.46] },
  { adcode: 371600, name: '滨州市', level: 'city', parentAdcode: 370000, center: [118.02, 37.38] },
  { adcode: 371700, name: '菏泽市', level: 'city', parentAdcode: 370000, center: [115.48, 35.23] },
]

export const provinceRegion: Region = {
  adcode: 370000,
  name: '山东省',
  level: 'province',
  center: [118.31, 36.07],
}
