import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The browser talks to one address, so the session cookie works without CORS.
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:8000' },
    // File events do not reach containers on Windows and macOS, so Docker turns this on.
    watch: { usePolling: process.env.WATCH_POLLING === 'true' },
  },
})
