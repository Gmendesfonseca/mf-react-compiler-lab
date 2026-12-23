import { federation } from '@module-federation/vite';
import { defineConfig } from 'vite';
import { reactPlugins } from '../compiler.mjs';

// import: false = the remote ships no fallback copy, so the host must provide every one of these.
const fromHost = { singleton: true, requiredVersion: '^19.2.0', import: false };

const withFallback = { singleton: true, requiredVersion: '^19.2.0' };

// REMOTE_SHARES: how the remote declares React. "family" is the usual list, "family+runtime" adds the import the
// compiler generates, and "fallback" is the plugin's default mode, where the remote also ships its own copies.
const shares = {
  fallback: { react: withFallback, 'react-dom': withFallback, 'react-dom/client': withFallback },
  family: { react: fromHost, 'react-dom': fromHost, 'react-dom/client': fromHost },
  'family+runtime': {
    react: fromHost,
    'react-dom': fromHost,
    'react-dom/client': fromHost,
    'react/compiler-runtime': fromHost,
  },
};
const remoteShares = process.env.REMOTE_SHARES ?? 'family';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: process.env.CACHE_DIR,
  base: process.env.ORIGIN ? '/' : `/${process.env.REMOTE_DIR ?? 'remote-none'}/`,
  server: { origin: process.env.ORIGIN, cors: true },
  plugins: [
    ...reactPlugins(),
    federation({
      name: 'remote',
      filename: 'remoteEntry.js',
      manifest: true,
      dts: false,
      dev: { remoteHmr: true },
      exposes: { './export-app': './export-app.jsx' },
      shareStrategy: 'loaded-first',
      shared: shares[remoteShares],
    }),
  ],
  build: { target: 'es2022', rollupOptions: { input: './export-app.jsx' } },
});
