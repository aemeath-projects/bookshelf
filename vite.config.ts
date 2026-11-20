import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import vueDevTools from 'vite-plugin-vue-devtools'
import ViteFonts from 'unplugin-fonts/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    // 按需引入 Vuetify 组件与样式，替代全量 import * as components
    vuetify({ autoImport: true }),
    vueDevTools(),
    ViteFonts({
      fontsource: {
        families: [
          {
            name: 'Roboto',
            weights: [100, 300, 400, 500, 700, 900],
            styles: ['normal', 'italic'],
          },
        ],
      },
    }),
    VitePWA({
      // prompt 而非 autoUpdate：静默重载会丢失滚动位置，且只存在内存中的本地文件会失效
      registerType: 'prompt',
      manifest: {
        name: 'Bookshelf',
        short_name: 'Bookshelf',
        description: '跑团日志阅读器',
        lang: 'zh-CN',
        theme_color: '#22DFF2',
        background_color: '#FFF3F8',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff,woff2,ttf,eot,svg,png,ico}'],
        /*
         * 不缓存分享 API 响应：撤回或轮换后旧 slug 必须立即失效，
         * Service Worker 的 CacheFirst 会让已读过的日志在离线时继续可见。
         */
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    include: ['workbox-window'],
  },
})
