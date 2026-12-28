import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/* The orbit library also carries two WebAssembly builds. Its plain JavaScript works out
   30,000 satellites in a twentieth of a second, so they stay out of the site. */
const noWasm = () => ({
  name: 'no-wasm',
  enforce: 'pre',
  resolveId: (id) => (id.startsWith('#wasm-') ? '\0no-wasm' : null),
  load: (id) => (id === '\0no-wasm' ? 'export default null' : null),
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [noWasm(), react()],
  worker: { format: 'es', plugins: () => [noWasm()] },
  optimizeDeps: { exclude: ['satellite.js'] },
})
