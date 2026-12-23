import { defineConfig } from 'vite';
import { reactPlugins } from '../compiler.mjs';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: process.env.CACHE_DIR,
  plugins: reactPlugins(),
  build: { target: 'es2022' },
});
