import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function redirectImages(req, res, next) {
  if (req.url?.startsWith('/images/')) req.url = '/cdn/' + req.url.slice(8)
  next()
}

const apiProxy = {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
  '/health': {
    target: 'http://localhost:5000',
    changeOrigin: true,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'legacy-shop-image-paths',
    configureServer(server) { server.middlewares.use(redirectImages) },
    configurePreviewServer(server) { server.middlewares.use(redirectImages) },
  }],
  server: {
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
  },
})
