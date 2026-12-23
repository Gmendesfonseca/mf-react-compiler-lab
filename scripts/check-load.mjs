// Question 1: does a compiled remote load, and does it depend on the host sharing react/compiler-runtime?
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMPILERS } from '../compiler.mjs';
import { serve } from './serve.mjs';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

async function probe(host, remote, share) {
  const server = await serve(host);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));
  await page.goto(`${server.url}/?remote=${remote}&share=${share}`);
  const total = page.getByTestId('total');
  const loaded = await total.waitFor({ timeout: 4000 }).then(() => true, () => false);
  const result = { host, remote, share, loaded };
  if (loaded) {
    await page.getByRole('button', { name: 'add' }).click();
    await page.getByRole('button', { name: 'add' }).click();
    await page.getByRole('button', { name: 'change label' }).click();
    await page.waitForTimeout(100);
    result.stateWorks = (await total.textContent()) === '6';
    result.contextWorks = (await total.getAttribute('data-theme')) === 'dark';
    result.hostPropsReachRemote = (await page.getByTestId('label').textContent()) === 'second';
    result.sameReact = await page.evaluate(() => window.__hostUseState === window.__remoteUseState);
  }
  result.errors = [...new Set(errors.map(text => text.split('\n')[0]))];
  await page.close();
  server.close();
  return result;
}

const remotes = COMPILERS.flatMap(compiler => [compiler, `${compiler}-shared-runtime`, `${compiler}-fallback`]);
const cases = COMPILERS.flatMap(host =>
  remotes.flatMap(remote => ['react', 'react,runtime'].map(share => [host, remote, share])),
);
// Control: a host that shares nothing must fail, otherwise "loaded" proves nothing.
cases.push(['none', 'none', '']);

// More pages than this at once makes Chromium run out of resources, which looks like a failed load.
const CONCURRENCY = 6;
const results = [];
for (let start = 0; start < cases.length; start += CONCURRENCY)
  results.push(...(await Promise.all(cases.slice(start, start + CONCURRENCY).map(args => probe(...args)))));
await browser.close();
writeFileSync(new URL('../results/load.json', import.meta.url), `${JSON.stringify(results, null, 2)}\n`);
console.table(results.map(({ errors, ...row }) => ({ ...row, errors: errors.length })));
for (const message of new Set(results.flatMap(row => row.errors))) console.log('-', message);
if (results.at(-1).loaded) throw new Error('control failed: the remote loaded without any shared React');
