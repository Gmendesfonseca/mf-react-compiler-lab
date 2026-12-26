# mf-react-compiler-lab

What happens when React Compiler meets Module Federation: a runtime-only host and a remote built with
[`@module-federation/vite`](https://github.com/module-federation/vite), each built with no compiler, with the Babel
plugin, and with the Rust port ([`oxc-transform-react`](https://www.npmjs.com/package/oxc-transform-react)).

- **Host**: no federation plugin. It uses `@module-federation/runtime` and provides its own React.
- **Remote**: mounted through `@module-federation/bridge-react`. React is a singleton with `import: false`, so the
  remote ships no fallback copy.

## Finding 1: a compiled remote crashes when React is shared with `import: false`

Same result with Babel and Oxc, and with all three host builds. Raw data: [`results/load.json`](./results/load.json).

| Remote's `shared` | Host provides | Not compiled | Compiled (Babel or Oxc) |
| --- | --- | --- | --- |
| React family, `import: false` | React family | works | `Cannot read properties of null (reading 'useMemoCache')` |
| React family, `import: false` | React family + `react/compiler-runtime` | works | same crash |
| React family + `react/compiler-runtime`, `import: false` | React family | works | `Y is not a function` (minified) |
| React family + `react/compiler-runtime`, `import: false` | React family + `react/compiler-runtime` | works | **works** |
| React family with fallbacks (plugin default) | React family | works | works |

"Works" means the remote renders, keeps state, reads context, receives new props from the host, and uses the same
React instance as the host.

**Why.** The compiler adds `import { c } from 'react/compiler-runtime'`. With `import: false` on `react`, the plugin does
not treat that subpath as shared, so the build bundles it together with a private copy of React. The host's renderer
never sets the dispatcher on that copy, so the first compiled component throws. The build prints no warning.

**Workaround.** Share `react/compiler-runtime` on both sides. If the host does not provide it, the remote still builds
and then fails in the browser.

**Status.** Reported as [module-federation/vite#1687](https://github.com/module-federation/vite/issues/1687) and fixed by
[#1690](https://github.com/module-federation/vite/pull/1690), released in 1.26.3 on 2026-12-26.
**Use 1.26.3 or later.** This repo stays pinned to 1.26.2 to keep the crash reproducible.

## With the fix

Measured with packages built locally from the PR's commit `3b4b6386` ([`results/pr-1690`](./results/pr-1690)) and from the
plugin's `main` at `26fe36b8` ([`results/main-26fe36b8`](./results/main-26fe36b8)), then with the published 1.26.3
([`results/release-1.26.3`](./results/release-1.26.3)). All three gave the same answers.

| Question | 1.26.2 | With #1690 |
| --- | --- | --- |
| Compiled remote loads without sharing `react/compiler-runtime` | crashes | works |
| Hooks, context, Suspense, portals, transitions and error boundaries behave as uncompiled | does not load | same |
| Dev server, cold and warm Vite cache | does not load | works, one React |
| Hot reload of a remote file (`dev.remoteHmr: true`) | does not load | works, state kept |
| Heap growth per mount and unmount | does not load | about 0.9 kB, same as uncompiled |

- **Still fails, with or without the fix:** a remote that lists `react/compiler-runtime` as `import: false` while the host
  does not provide it. The error is `d is not a function` (minified), which does not name the missing share.
- **Babel and Oxc** behave the same in every check. The host output is identical. The remote output differs: Oxc moves two
  closures that capture variables into small factory functions, and Babel leaves them inline.
- **Heap growth** is uneven between runs and also there without a compiler, so it is not caused by it. The check detects a
  deliberate leak of 5,000 array items per mount.

## Finding 2: some source patterns break once compiled

These do not involve Module Federation. Raw data: [`results/patterns.json`](./results/patterns.json).

"Stale" means the component keeps showing the first value. Every pattern works without a compiler.

| Pattern | Babel | Oxc |
| --- | --- | --- |
| `form.watch()` in the component that calls `useForm()` | works (skipped) | works (skipped) |
| `form.watch()` on a `form` received as a prop | stale | stale |
| Same, with `'use no memo'` in the child only | stale | stale |
| Same, with `'use no memo'` in the child and the parent | works | works |
| `watch()` returned by a custom hook | stale | stale |
| `watch()` from `useFormContext()` | stale | stale |
| `form.formState.errors` from a prop or a custom hook | stale | stale |
| `useWatch({ control })`, `useFormState({ control })` | works | works |
| TanStack Virtual, in the component that calls `useVirtualizer()` | works (skipped) | works (skipped) |
| TanStack Virtual, `virtualizer` received as a prop | stale | stale |
| Store getter with a stable identity, `const { get } = useStore(); get()` | stale | stale |
| Reading the store's value with a selector or subscription | works | works |
| `window.location` or `localStorage` read while rendering | stale | stale |
| `localStorage` copied into state | works | works |
| Importing a `.d.ts` file with `?raw` | works | build fails, content removed |

**Why values go stale.** `form` and `virtualizer` are the same mutable object on every render, so the compiler caches what
their methods returned. Both compilers know these libraries and skip a component that calls `useForm()` or
`useVirtualizer()` directly, but they cannot see through a prop, a custom hook or context. In forms, subscribe with
`useWatch` and `useFormState`.

The same goes for a store getter, the URL and browser storage: the compiler assumes that a function with the same identity,
or a browser global, always answers the same. Subscribe to the value instead, or copy it into state.

**Why `.d.ts?raw` breaks.** `@vitejs/plugin-react` drops the query before calling Oxc. Oxc then sees a declaration file and
returns empty code. Reported as [vitejs/vite-plugin-react#1677](https://github.com/vitejs/vite-plugin-react/issues/1677).

## Finding 3: Oxc has open bugs that crash a component

Each case renders one small component from [`bugs`](./bugs). Raw data: [`results/bugs.json`](./results/bugs.json).

| Issue | Trigger | Babel | Oxc 0.164.0 |
| --- | --- | --- | --- |
| [#43](https://github.com/react/compiler/issues/43) | A function passed to a hook calls `items?.[0].run()` | works | `Cannot read properties of undefined (reading 'run')` |
| [#54](https://github.com/react/compiler/issues/54) | A variable with the same name as a type declared before it | works | `Item is not defined` |
| [#55](https://github.com/react/compiler/issues/55) | A variable assigned in both `try` and `catch`, never read | works | `result is not defined` |

These bugs were reported by other people. When a fix is released, mark the issue as fixed in
[`scripts/check-bugs.mjs`](./scripts/check-bugs.mjs), and the check fails if the bug comes back.

## Run it

```sh
npm install
npx playwright install chromium-headless-shell
npm run build
npm run check:load
npm run check:behaviour
npm run check:dev
npm run check:memory
npm run check:patterns
npm run check:bugs
```

`npm run ready` reads the saved load, behaviour and dev results and fails if a remote compiled with Oxc is not safe yet.
CI runs it on every PR with the plugin's `main` branch, and every Monday with the newest releases of the plugin and the
compilers too.

Set `RESULTS=<name>` to write to `results/<name>/`, for example when testing another build of the plugin.

Every check has a control that must fail or differ. For `check:load` it is a host that shares nothing. Set `CHROMIUM_PATH`
to use a browser you already have.

Versions are pinned in [`package.json`](./package.json): `@module-federation/vite` 1.26.2, Vite 8.4.5, React 19.2.9,
`babel-plugin-react-compiler` 1.0.0, `oxc-transform-react` 0.164.0.
