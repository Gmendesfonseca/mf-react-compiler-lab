// Question 4: does memory grow when the remote is mounted and unmounted many times?
import { chromium } from 'playwright';
import { COMPILERS } from '../compiler.mjs';
import { save } from './results.mjs';
import { serve } from './serve.mjs';

const WARMUP = 50;
const CYCLES = 200;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

async function run(compiler, leak) {
  const server = await serve(compiler);
  const page = await browser.newPage();
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`${server.url}/?remote=${compiler}&share=react${leak ? '&leak' : ''}`);
  const loaded = await page.getByTestId('lazy').waitFor({ timeout: 5000 }).then(() => true, () => false);
  const row = { compiler, leak, loaded };
  if (loaded) {
    // Each cycle ends unmounted, and waits for the remote to be gone and back.
    const cycle = times =>
      page.evaluate(async times => {
        const toggle = [...document.querySelectorAll('button')].find(b => b.textContent === 'toggle remote');
        const until = async test => {
          while (!test()) await new Promise(resolve => setTimeout(resolve));
        };
        const mounted = () => document.querySelector('[data-testid=lazy]');
        for (let i = 0; i < times; i++) {
          if (!mounted()) toggle.click();
          await until(mounted);
          toggle.click();
          await until(() => !mounted());
        }
      }, times);
    const measure = async () => {
      for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize } = await cdp.send('Runtime.getHeapUsage');
      const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
      return { usedSize, nodes, jsEventListeners };
    };
    await cycle(WARMUP);
    const before = await measure();
    await cycle(CYCLES);
    const after = await measure();
    row.bytesPerMount = Math.round((after.usedSize - before.usedSize) / CYCLES);
    row.nodesPerMount = (after.nodes - before.nodes) / CYCLES;
    row.listenersPerMount = (after.jsEventListeners - before.jsEventListeners) / CYCLES;
  }
  await page.close();
  server.close();
  return row;
}

const rows = [];
for (const compiler of COMPILERS) rows.push(await run(compiler, false));
// Control: a remote that leaks on purpose must show up.
rows.push(await run('none', true));
await browser.close();
save('memory', rows);
console.table(rows);
if (!(rows.at(-1).bytesPerMount > 10_000)) throw new Error('control failed: the deliberate leak was not detected');
