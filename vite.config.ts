import mdx from '@mdx-js/rollup'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves a project page from /<repo-name>/.
  base: '/tangled-hierarchy/',
  plugins: [{ enforce: 'pre', ...mdx() }, react(), tailwindcss()],
  test: {
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
})
