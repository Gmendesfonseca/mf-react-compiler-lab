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

## Still to measure

- [ ] A second copy of React or broken hooks in larger component trees
- [ ] Dev server with a cold and a warm Vite cache, and hot reload
- [ ] Memory after mounting and unmounting the remote many times
- [ ] Output and behaviour differences between Babel and Oxc

## Run it

```sh
npm install
npx playwright install chromium-headless-shell
npm run build
npm run check:load
```

`check:load` includes a control: a host that shares nothing must fail to load the remote. Set `CHROMIUM_PATH` to use a
browser you already have.

Versions are pinned in [`package.json`](./package.json): `@module-federation/vite` 1.26.2, Vite 8.4.5, React 19.2.9,
`babel-plugin-react-compiler` 1.0.0, `oxc-transform-react` 0.164.0.
