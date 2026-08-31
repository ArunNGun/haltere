import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'happy-dom',
    globals: false,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@haltere/engine': path.resolve(__dirname, '../../packages/engine/dist/index.js'),
      '@haltere/exercise-db': path.resolve(__dirname, '../../packages/exercise-db/dist/index.js'),
    },
  },
});
