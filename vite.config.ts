import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({ test: { testTimeout: 60000 }, base: './', plugins: [react()], build: { chunkSizeWarningLimit: 900 } })
