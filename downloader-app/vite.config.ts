import { defineConfig } from 'vitest/config'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

export default defineConfig(({ mode }) => ({
  define: { __IS_ONLINE__: JSON.stringify(mode === 'online') },
  plugins: [
    // The hooks and tests that live next to a route are not routes.
    tanstackRouter({ routeFileIgnorePattern: '^use[A-Z]|\\.test\\.' }),
    viteTsConfigPaths({ projects: ['./tsconfig.json'] }),
    tailwindcss(),
    viteReact(),
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
  test: {
    environment: 'jsdom',
    // The Stop hook runs every check at once, and a first render can take over 5 s.
    testTimeout: 20_000,
  },
}))
