import fs from 'fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const certPath = process.env.TLS_CERT_PATH
const keyPath = process.env.TLS_KEY_PATH
const https =
  certPath && keyPath && fs.existsSync(certPath) && fs.existsSync(keyPath)
    ? { cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath) }
    : undefined

const publicDomain = process.env.PUBLIC_DOMAIN

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    https,
    // Requisições chegam via Caddy com o Host do domínio público, não localhost:5173.
    allowedHosts: publicDomain ? [publicDomain] : undefined,
    hmr: publicDomain ? { host: publicDomain, clientPort: 443 } : undefined,
  },
})
