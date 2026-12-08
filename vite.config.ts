import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const target = env.DEV_API_URL || 'https://alextsai.lionfree.net'
  const proxy = { '/api': { target, changeOrigin: true, secure: true } }
  return {
    base: env.VITE_BASE || '/',
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
