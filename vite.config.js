import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    host: '0.0.0.0', // Escucha en todas las interfaces (local + red externa)
    port: 5173,
    strictPort: true,
    allowedHosts: true, // Permite acceder con la IP asignada a la máquina
  },
  preview: {
    host: '0.0.0.0', // Escucha en todas las interfaces (local + red externa)
    port: 5173,
    strictPort: true,
    allowedHosts: true, // Permite acceder con la IP asignada a la máquina
  },
})
