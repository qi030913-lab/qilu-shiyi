// ECharts 按需注册：仅引入地图所需模块，控制包体
import { use } from 'echarts/core'
import { GeoComponent, VisualMapComponent, TooltipComponent } from 'echarts/components'
import { ScatterChart, EffectScatterChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'

use([GeoComponent, VisualMapComponent, TooltipComponent, ScatterChart, EffectScatterChart, CanvasRenderer])

export { default as VChart } from 'vue-echarts'
