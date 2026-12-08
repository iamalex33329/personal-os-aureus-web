import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, '.', 'DEV_').DEV_API_URL || 'https://alextsai.lionfree.net'
  const proxy = { '/api': { target, changeOrigin: true, secure: true } }
  return {
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
