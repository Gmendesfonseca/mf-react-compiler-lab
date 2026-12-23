import * as React from 'react';
import * as CompilerRuntime from 'react/compiler-runtime';
import * as JsxRuntime from 'react/jsx-runtime';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import { createInstance } from '@module-federation/runtime';
import { createRemoteAppComponent } from '@module-federation/bridge-react/base';
import { Shell } from './Shell.jsx';

// ?remote=<compiler>[-shared-runtime|-fallback]  which remote build to load
// ?entry=<url>            a remote on another origin, such as its dev server
// ?share=react,runtime    what the host provides; "react" is the React family, "runtime" is react/compiler-runtime
const query = new URLSearchParams(location.search);
const remote = query.get('remote') ?? 'none';
const share = new Set((query.get('share') ?? 'react').split(','));

const provide = lib => ({
  version: React.version,
  lib: () => lib,
  shareConfig: { singleton: true, eager: true, requiredVersion: '^19.2.0' },
});

// No federation plugin in this build: the host is runtime-only and hands its own instances to the remote.
const federation = createInstance({
  name: 'host',
  remotes: [{ name: 'remote', entry: query.get('entry') ?? `/remote-${remote}/mf-manifest.json` }],
  shareStrategy: 'loaded-first',
  shared: {
    ...(share.has('react') && {
      react: provide(React),
      'react/jsx-runtime': provide(JsxRuntime),
      'react-dom': provide(ReactDOM),
      'react-dom/client': provide(ReactDOMClient),
    }),
    ...(share.has('runtime') && { 'react/compiler-runtime': provide(CompilerRuntime) }),
  },
});

if (query.has('leak')) window.__leak = [];
window.__hostUseState = React.useState;

const RemoteApp = createRemoteAppComponent({
  loader: () => federation.loadRemote('remote/export-app'),
  loading: <p>loading remote</p>,
  fallback: ({ error }) => <pre data-testid="remote-error">{String(error?.message ?? error)}</pre>,
});

ReactDOMClient.createRoot(document.getElementById('root')).render(<Shell RemoteApp={RemoteApp} />);
