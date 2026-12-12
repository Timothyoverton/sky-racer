import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/sky-racer/' : '/',
  server: { port: Number(process.env.PORT) || 5180, strictPort: true },
}))
