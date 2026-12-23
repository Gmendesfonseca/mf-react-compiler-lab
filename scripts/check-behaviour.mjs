// Questions 2 and 5: do hooks work across a larger compiled tree, and do Babel and Oxc behave the same?
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { COMPILERS } from '../compiler.mjs';
import { save } from './results.mjs';
import { serve } from './serve.mjs';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

async function run(compiler) {
  const server = await serve(compiler);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message.split('\n')[0]));
  await page.goto(`${server.url}/?remote=${compiler}&share=react`);
  const steps = [];
  const record = async step => {
    await page.waitForTimeout(100);
    const text = id => page.getByTestId(id).allTextContents();
    steps.push({
      step,
      values: await text('values'),
      lazy: await text('lazy'),
      portal: await text('portal'),
      refInRender: await text('ref-in-render'),
      boundary: await text('boundary'),
      field: await page.getByLabel('field').evaluateAll(inputs => inputs.map(input => input.value)),
      rows: await page.getByTestId('features').locator('li').allTextContents(),
    });
  };
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const loaded = await page.getByTestId('lazy').waitFor({ timeout: 5000 }).then(() => true, () => false);
  if (loaded) {
    await record('mounted');
    await click('reduce');
    await click('external');
    await click('fill');
    await page.getByText('C', { exact: true }).click();
    await record('used');
    await click('break');
    await record('error caught');
    await click('toggle remote');
    await record('unmounted');
    await click('toggle remote');
    await page.getByTestId('lazy').waitFor();
    await record('mounted again');
  }
  await page.close();
  server.close();
  return { compiler, loaded, errors: [...new Set(errors)], steps };
}

/** Hash of every emitted script, ignoring the hashes in file names. */
function output(dir) {
  const root = new URL(`../dist/${dir}/`, import.meta.url);
  const code = readdirSync(root, { recursive: true }).filter(file => file.endsWith('.js')).sort();
  const hash = createHash('sha256');
  for (const file of code) hash.update(readFileSync(new URL(file, root)));
  return hash.digest('hex').slice(0, 12);
}

const runs = await Promise.all(COMPILERS.map(run));
await browser.close();
const outputs = Object.fromEntries(COMPILERS.flatMap(c => [`host-${c}`, `remote-${c}`]).map(dir => [dir, output(dir)]));
const same = (a, b) => JSON.stringify(a.steps) === JSON.stringify(b.steps);
const [none, babel, oxc] = runs;
const summary = {
  loaded: Object.fromEntries(runs.map(r => [r.compiler, r.loaded])),
  errors: Object.fromEntries(runs.map(r => [r.compiler, r.errors])),
  babelBehavesLikeUncompiled: babel.loaded && same(none, babel),
  oxcBehavesLikeUncompiled: oxc.loaded && same(none, oxc),
  sameRemoteOutput: outputs['remote-babel'] === outputs['remote-oxc'],
  sameHostOutput: outputs['host-babel'] === outputs['host-oxc'],
  // Control: compiled output must differ from uncompiled, otherwise nothing was compiled.
  compilerRan: outputs['remote-none'] !== outputs['remote-babel'] && outputs['remote-none'] !== outputs['remote-oxc'],
};
save('behaviour', { summary, outputs, steps: none.steps });
console.log(JSON.stringify(summary, null, 2));
if (!none.loaded || !summary.compilerRan) throw new Error('control failed');
