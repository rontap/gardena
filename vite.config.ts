import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
      emitTsDeclarations: true,
      strategy: ['baseLocale'],
    }),
  ],
  resolve: {
    alias: [{ find: /^mermaid$/, replacement: 'mermaid/dist/mermaid.esm.min.mjs' }],
  },
  optimizeDeps: {
    exclude: ['mermaid'],
  },
  server: {
    watch: {
      ignored: ['**/release/**', '**/coverage/**'],
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['src/game/sim/test-setup.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/_RECOVERY_BACKUP/**'],
    coverage: {
      exclude: ['src/assets/**', 'src/paraglide/**/!(en).js'],
    },
  },
})
