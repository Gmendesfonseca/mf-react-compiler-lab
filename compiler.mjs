import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';

export const COMPILERS = ['none', 'babel', 'oxc'];

/** The React plugins for one compiler variant; everything else in the two builds stays identical. */
export function reactPlugins(compiler = process.env.COMPILER ?? 'none') {
  if (compiler === 'none') return [react()];
  if (compiler === 'babel') return [react(), babel({ presets: [reactCompilerPreset()] })];
  if (compiler === 'oxc') return [react({ compiler: true })];
  throw new Error(`unknown COMPILER "${compiler}", expected one of ${COMPILERS.join(', ')}`);
}
