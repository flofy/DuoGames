import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [
    svelte(),
    {
      name: 'vitest-pwa-register-stub',
      resolveId(id) {
        if (id === 'virtual:pwa-register') return '\\0virtual:pwa-register';
      },
      load(id) {
        if (id === '\\0virtual:pwa-register') {
          return 'export function registerSW() { return async () => {}; }';
        }
      },
    },
  ],
  resolve: { conditions: ['browser'] }, // monter les composants Svelte côté navigateur (jsdom)
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['src/**/*.{test,spec}.js'],
    exclude: ['node_modules'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/lib'],
      all: false,
    },
  },
});
