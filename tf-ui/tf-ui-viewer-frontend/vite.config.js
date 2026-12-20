import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const backendTarget = process.env.BACKEND_URL || 'http://127.0.0.1:7001'
const devOrigin = process.env.VITE_DEV_ORIGIN || 'http://localhost:5173'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: true,
		cors: true,
		allowedHosts: true,
    port: 5173,
    strictPort: true,
    origin: devOrigin,
    hmr: {
      host: process.env.VITE_HMR_HOST || 'localhost',
      clientPort: Number(process.env.VITE_HMR_CLIENT_PORT || 5173),
    },
    proxy: {
      '/api': {
			target: backendTarget,
        changeOrigin: true,
      }
    }
  },
  preview: {
    host: true,
  }
})