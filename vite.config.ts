import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { handleDeezerProxy } from './functions/_lib/deezerProxy.ts'

// Dev-server twin of functions/api/deezer/[[path]].ts (same shared handler).
function deezerProxy(): Plugin {
  return {
    name: 'tonal-deezer-proxy',
    configureServer(server) {
      server.middlewares.use('/api/deezer', async (req, res) => {
        const url = new URL(req.originalUrl ?? req.url ?? '', 'http://localhost')
        const out = await handleDeezerProxy(req.method ?? 'GET', url.pathname, url.searchParams)
        res.statusCode = out.status
        out.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(await out.text())
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), deezerProxy()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
})
