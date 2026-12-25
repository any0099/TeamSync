import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxy = {
  '/api': {
    target: process.env.TEAMSYNC_API || 'http://127.0.0.1:3001',
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}
export default defineConfig({
  plugins: [react()],
  preview: { proxy },
  server: {
    proxy,
    port: 5173,
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
        '**/.classroom.*',
        '**/.classroom-files/**',
      ],
    },
  },
})
