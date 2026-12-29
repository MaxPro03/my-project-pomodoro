import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// server tests run in node; client tests opt into a browser-like env with `// @vitest-environment happy-dom`
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['server/**/*.test.ts', 'src/**/*.test.ts'] },
})
