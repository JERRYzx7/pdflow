/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves this as a project page under /pdflow/, but the desktop build's
  // static server serves web/dist at its own root, so the sub-path only applies in CI
  // (see .github/workflows/deploy-pages.yml), never as a hardcoded default here.
  base: process.env.GH_PAGES_BASE ?? '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
