import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  test: {
    environment: 'jsdom',

    include: [
      'tests/**/*.test.{js,jsx}'
    ],

    setupFiles: [
      './tests/setup.js'
    ],

    globals: false,

    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,

    maxWorkers: 1,
    fileParallelism: false,

    testTimeout: 10000,
    hookTimeout: 10000
  }
});
