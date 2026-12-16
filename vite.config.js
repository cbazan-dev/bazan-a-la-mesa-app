import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  build: { license: { fileName: 'THIRD-PARTY-LICENSES.md' } },
  resolve: {
    alias: {
      '@menu': fileURLToPath(new URL(
        mode === 'pilot' ? './src/data/pilot.json' : './src/data/demo.json',
        import.meta.url,
      )),
    },
  },
}));
