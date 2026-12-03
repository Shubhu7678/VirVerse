import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Stable vendor chunks cache across deploys and keep the entry small.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('axios')) return 'http'
          return undefined
        },
      },
    },
  },
  server: {
    port: 5173,
    // The backend only accepts the live terminal from CLIENT_URL (localhost:5173). Fail loudly if the port is
    // taken, instead of quietly moving to 5174 where the terminal cannot connect.
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        ws: true,
      },
    },
  },
})
