import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    rolldownOptions: { input: { main: resolve('index.html'), admin: resolve('admin/index.html') } },
  },
  server: { host: '127.0.0.1' },
})
