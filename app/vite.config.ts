import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import path from 'node:path';

export default defineConfig({
  base: './',
  plugins: [preact()],
  resolve: {
    alias: {
      '@antecedent/core': path.resolve(__dirname, '../packages/antecedent-core/src/index.ts'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2020',
  },
});
