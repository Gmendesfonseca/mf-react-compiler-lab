// Question 6: which source patterns break once compiled? No Module Federation here.
import { build, preview } from 'vite';
import { chromium } from 'playwright';
import { COMPILERS, reactPlugins } from '../compiler.mjs';
import { save } from './results.mjs';

const root = new URL('../patterns/', import.meta.url).pathname;
const FORMS = ['watch', 'optedOut', 'bothOptedOut', 'useWatch'];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });

/** A `.d.ts` file imported as text. */
async function rawDeclaration(compiler) {
  try {
    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: reactPlugins(compiler),
      build: { write: false, lib: { entry: 'raw.js', formats: ['es'] } },
    });
    return 'works';
  } catch (error) {
    return /MISSING_EXPORT/.test(error.message) ? 'content removed' : error.message.slice(0, 200);
  }
}

async function run(compiler) {
  const config = { root, configFile: false, logLevel: 'silent', build: { outDir: `../dist/patterns-${compiler}`, emptyOutDir: true } };
  await build({ ...config, plugins: reactPlugins(compiler) });
  const server = await preview({ ...config, preview: { port: 0 } });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const row = { compiler };
  for (const id of FORMS) {
    await page.getByRole('button', { name: id, exact: true }).click();
    await page.waitForTimeout(100);
    row[id] = await page.getByTestId(id).textContent();
  }
  await page.close();
  await server.close();
  return { ...row, rawDeclaration: await rawDeclaration(compiler) };
}

const rows = [];
for (const compiler of COMPILERS) rows.push(await run(compiler));
await browser.close();
save('patterns', rows);
console.table(rows);
if (FORMS.some(id => rows[0][id] !== 'picked') || rows[0].rawDeclaration !== 'works') throw new Error('control failed: broken without a compiler');
