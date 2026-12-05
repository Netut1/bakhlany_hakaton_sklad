import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const electron = !!process.env.ELECTRON

export default defineConfig({
  base: './',
  plugins: [
    react(),
    // PWA для мобильного кладовщика; в Electron service worker не нужен
    !electron && VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '1С Smart Warehouse', short_name: 'Smart WH', lang: 'ru',
        start_url: './', display: 'standalone', background_color: '#F3F5F4', theme_color: '#0B5D3B',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
})
