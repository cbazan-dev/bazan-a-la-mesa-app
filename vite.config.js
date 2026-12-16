import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const menus = {
  pilot: './src/data/pilot.json',
  month: './src/data/month.json',
  'month-review': './src/data/month.json',
};

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    license: { fileName: 'THIRD-PARTY-LICENSES.md' },
    ...(mode === 'month-review' ? {
      assetsInlineLimit: 1024 * 1024,
      rollupOptions: { output: { inlineDynamicImports: true } },
    } : {}),
  },
  resolve: {
    alias: {
      '@menu': fileURLToPath(new URL(
        menus[mode] ?? './src/data/demo.json',
        import.meta.url,
      )),
    },
  },
}));
