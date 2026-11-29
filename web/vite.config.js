import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: 'public',
  server: { host: true, port: 5174 },
  build: { target: 'esnext', outDir: 'dist', emptyOutDir: true },
})
