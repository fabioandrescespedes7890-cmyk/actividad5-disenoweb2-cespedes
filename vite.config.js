import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Proxy a Ollama local (127.0.0.1:11434) para que el chat funcione también
// entrando por la IP de la máquina, sin problemas de CORS ni de localhost.
const ollamaProxy = {
  '/ollama': {
    target: 'http://127.0.0.1:11434',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/ollama/, ''),
    // Ollama responde 403 si el Origin trae la IP: se reenvía como localhost
    headers: { origin: 'http://localhost' },
  },
}

export default defineConfig({
  plugins: [vue()],
  server: {
    host: '0.0.0.0', // Escucha en todas las interfaces (local + red externa)
    port: 5173,
    strictPort: true,
    allowedHosts: true, // Permite acceder con la IP asignada a la máquina
    proxy: ollamaProxy,
  },
  preview: {
    host: '0.0.0.0', // Escucha en todas las interfaces (local + red externa)
    port: 5173,
    strictPort: true,
    allowedHosts: true, // Permite acceder con la IP asignada a la máquina
    proxy: ollamaProxy,
  },
})
