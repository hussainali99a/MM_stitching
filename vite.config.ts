import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const server = env.VITE_SUPABASE_URL
    ? {
        proxy: {
          '/functions/v1/admin-api': {
            target: env.VITE_SUPABASE_URL,
            changeOrigin: true,
            secure: true,
          },
        },
      }
    : undefined

  return {
    plugins: [react(), tailwindcss()],
    server,
  }
})
