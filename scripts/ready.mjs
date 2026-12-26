// Is this combination ready for remotes compiled with Oxc? Reads what the checks saved and fails if any answer is no.
import { readFileSync } from 'node:fs';

const read = name =>
  JSON.parse(readFileSync(new URL(`../results/${process.env.RESULTS ?? ''}/${name}.json`, import.meta.url), 'utf8'));
const version = name =>
  JSON.parse(readFileSync(new URL(`../node_modules/${name}/package.json`, import.meta.url), 'utf8')).version;

const load = read('load').filter(row => row.remote === 'oxc');
const { summary } = read('behaviour');
const dev = read('dev').find(row => row.compiler === 'oxc');
const answers = {
  'loads in every host': load.length > 0 && load.every(row => row.loaded && row.sameReact && row.stateWorks),
  'behaves as uncompiled': summary.oxcBehavesLikeUncompiled,
  'works in the dev server': [dev.cold, dev.warm].every(run => run.loaded && run.sameReact),
  'hot reload keeps state': Boolean(dev.hotReload?.editShown && dev.hotReload.stateKept),
};

const packages = ['@module-federation/vite', 'vite', '@vitejs/plugin-react', 'oxc-transform-react', 'react'];
console.log(packages.map(name => `${name} ${version(name)}`).join('\n'));
console.table(answers);
if (Object.values(answers).includes(false)) throw new Error('not ready');
