import { defineConfig, type ProxyOptions } from 'vite';

const allowedHosts = ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.io', '.ngrok.app'];
const proxy: Record<string, ProxyOptions> = {
  '/api': { target: 'http://localhost:3001', xfwd: true },
};

export default defineConfig({
  server: {
    host: true, allowedHosts, proxy,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/*.{db,db-wal,db-shm,sqlite,sqlite3}'] },
  },
  preview: { host: true, allowedHosts, proxy },
  build: { outDir: 'dist/client' },
});
