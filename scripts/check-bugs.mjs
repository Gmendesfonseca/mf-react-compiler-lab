// Question 7: which reported compiler bugs crash a component? No Module Federation here.
import { build } from 'vite';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { COMPILERS, reactPlugins } from '../compiler.mjs';
import { save } from './results.mjs';

// Issue numbers in react/compiler. Once a fix is released, set it to false and the bug coming back fails this check.
const open = { 43: true, 54: true, 55: true };
const root = new URL('../', import.meta.url).pathname;

async function render(issue, compiler) {
  const outDir = `${root}dist/bugs/${compiler}`;
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: reactPlugins(compiler),
    build: {
      outDir,
      emptyOutDir: false,
      minify: false,
      lib: { entry: `bugs/${issue}.tsx`, formats: ['es'], fileName: () => `${issue}.mjs` },
      rolldownOptions: { external: /^react/ },
    },
  });
  const { default: Component, props } = await import(`${outDir}/${issue}.mjs`);
  try {
    return renderToString(createElement(Component, props)).includes('ok') ? 'works' : 'wrong output';
  } catch (error) {
    return error.message;
  }
}

const results = {};
for (const issue of Object.keys(open)) {
  results[issue] = {};
  for (const compiler of COMPILERS) results[issue][compiler] = await render(issue, compiler);
}
save('bugs', results);
console.table(results);
if (Object.values(results).some(({ none }) => none !== 'works')) throw new Error('control failed: broken without a compiler');
const returned = Object.keys(open).filter(issue => !open[issue] && results[issue].oxc !== 'works');
if (returned.length) throw new Error(`fixed bugs are back: ${returned.join(', ')}`);
