import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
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
