import { mkdirSync, writeFileSync } from 'node:fs';

/** RESULTS separates runs of different plugin builds, e.g. RESULTS=pr-1690. */
export function save(name, data) {
  const dir = new URL(`../results/${process.env.RESULTS ? `${process.env.RESULTS}/` : ''}`, import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${name}.json`, dir), `${JSON.stringify(data, null, 2)}\n`);
}
