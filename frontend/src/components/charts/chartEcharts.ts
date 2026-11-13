// 看板图表专用 echarts 入口：与水墨地图（components/maps/echarts.ts）分包注册
// line/pie/graph 仅在学生成果等看板路由加载，避免拉大地图首屏 chunk
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, LineChart, PieChart, GraphChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  TitleComponent,
} from 'echarts/components'
import VChart from 'vue-echarts'

use([
  CanvasRenderer,
  BarChart,
  LineChart,
  PieChart,
  GraphChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  TitleComponent,
])

export { VChart }
