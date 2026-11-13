import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// Element Plus 仅在 /workspace 视图使用：按需解析器把组件/样式拆进工作台懒加载 chunk，
// 前台水墨风视图零 EP 依赖；ElMessage 等服务式组件由 AutoImport 注入
export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()],
      dts: 'src/auto-imports.d.ts',
    }),
    Components({
      resolvers: [ElementPlusResolver()],
      dts: 'src/components.d.ts',
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 前端用 /api/v1 相对路径，开发期代理到 Django（宿主 8010）
      '/api': {
        target: 'http://localhost:8010',
        changeOrigin: true,
      },
      // FileSystemStorage 产出的封面/媒体绝对 URL（/media/...）同样代理
      '/media': {
        target: 'http://localhost:8010',
        changeOrigin: true,
      },
    },
  },
})
