import { defineConfig } from 'vite';
import { reactPlugins } from '../compiler.mjs';

export default defineConfig({ root: import.meta.dirname, plugins: reactPlugins(), build: { target: 'es2022' } });
