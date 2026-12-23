import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { COMPILERS } from '../compiler.mjs';

const root = new URL('..', import.meta.url).pathname;
rmSync(`${root}dist`, { recursive: true, force: true });

function build(app, name, env) {
  const args = ['build', '-c', `${app}/vite.config.mjs`, '--outDir', `${root}dist/${name}`, '--emptyOutDir', '--logLevel', 'warn'];
  const run = spawnSync(process.execPath, [`${root}node_modules/vite/bin/vite.js`, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, REMOTE_DIR: name, ...env },
  });
  if (run.status !== 0) throw new Error(`${name} failed to build`);
  console.log(`built ${name}`);
}

for (const COMPILER of COMPILERS) {
  build('host', `host-${COMPILER}`, { COMPILER });
  build('remote', `remote-${COMPILER}`, { COMPILER });
  build('remote', `remote-${COMPILER}-shared-runtime`, { COMPILER, REMOTE_SHARES: 'family+runtime' });
  build('remote', `remote-${COMPILER}-fallback`, { COMPILER, REMOTE_SHARES: 'fallback' });
}
