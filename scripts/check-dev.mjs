// Question 3: does the dev server work with a cold and a warm cache, and does hot reload keep state?
import { spawn } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMPILERS } from '../compiler.mjs';
import { save } from './results.mjs';

const root = new URL('..', import.meta.url).pathname;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const servers = new Set();

function dev(dir, app, port, env) {
  const args = [`${root}node_modules/vite/bin/vite.js`, '-c', `${dir}/${app}/vite.config.mjs`, '--port', port, '--strictPort'];
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, NO_COLOR: '1', ...env } });
  servers.add(child);
  return new Promise((resolve, reject) => {
    child.stdout.on('data', data => String(data).includes(`:${port}`) && resolve(child));
    child.on('exit', code => reject(new Error(`${app} on ${port} exited with ${code}`)));
  });
}
async function stop(child) {
  servers.delete(child);
  const exited = new Promise(resolve => child.on('close', resolve));
  child.kill();
  await exited;
}

async function load(hostPort, remotePort) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message.split('\n')[0]));
  const entry = encodeURIComponent(`http://localhost:${remotePort}/mf-manifest.json`);
  await page.goto(`http://localhost:${hostPort}/?share=react&entry=${entry}`);
  const loaded = await page.getByTestId('lazy').waitFor({ timeout: 15000 }).then(() => true, () => false);
  const sameReact = loaded && (await page.evaluate(() => window.__hostUseState === window.__remoteUseState));
  return { page, result: { loaded, sameReact, errors: [...new Set(errors)] } };
}

async function run(compiler, index) {
  // A copy, because hot reload is tested by editing the source.
  const dir = `${root}.dev-${compiler}`;
  rmSync(dir, { recursive: true, force: true });
  for (const path of ['host', 'remote', 'compiler.mjs']) cpSync(`${root}${path}`, `${dir}/${path}`, { recursive: true });
  const [hostPort, remotePort] = [5400 + index * 2, 5401 + index * 2];
  const start = () =>
    Promise.all([
      dev(dir, 'host', hostPort, { COMPILER: compiler, CACHE_DIR: `${dir}/.cache-host` }),
      dev(dir, 'remote', remotePort, {
        COMPILER: compiler,
        CACHE_DIR: `${dir}/.cache-remote`,
        ORIGIN: `http://localhost:${remotePort}`,
      }),
    ]);

  const row = { compiler };
  let running = await start();
  const cold = await load(hostPort, remotePort);
  row.cold = cold.result;
  await cold.page.close();
  await Promise.all(running.map(stop));

  running = await start();
  const warm = await load(hostPort, remotePort);
  row.warm = warm.result;
  if (warm.result.loaded) {
    const { page } = warm;
    await page.getByRole('button', { name: 'add', exact: true }).click();
    let navigations = 0;
    page.on('framenavigated', () => navigations++);
    const file = `${dir}/remote/Lazy.jsx`;
    const edited = page.getByText('edited 0/0');
    row.hotReload = { editAlreadyThere: (await edited.count()) > 0 };
    writeFileSync(file, readFileSync(file, 'utf8').replace('{`${first}', '{`edited ${first}'));
    row.hotReload.editShown = await edited.waitFor({ timeout: 8000 }).then(() => true, () => false);
    row.hotReload.fullPageReload = navigations > 0;
    row.hotReload.stateKept = (await page.getByTestId('total').textContent()) === '3';
  }
  await warm.page.close();
  await Promise.all(running.map(stop));
  rmSync(dir, { recursive: true, force: true });
  return row;
}

try {
  const rows = await Promise.all(COMPILERS.map(run));
  save('dev', rows);
  console.log(JSON.stringify(rows, null, 1));
  if (!rows[0].cold.loaded) throw new Error('control failed: the uncompiled remote did not load');
} finally {
  await browser.close();
  for (const child of servers) child.kill();
}
