import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts'
            if (id.includes('i18next')) return 'vendor-i18n'
            if (id.includes('lucide-react')) return 'vendor-icons'
            return 'vendor-react'
          }
        },
      },
    },
  },
})
