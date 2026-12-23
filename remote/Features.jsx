import {
  Component,
  Suspense,
  forwardRef,
  lazy,
  memo,
  useDeferredValue,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { createPortal } from 'react-dom';

const store = {
  value: 0,
  listeners: new Set(),
  subscribe: listener => (store.listeners.add(listener), () => store.listeners.delete(listener)),
  increment: () => (store.value++, store.listeners.forEach(listener => listener())),
};
const Lazy = lazy(() => import('./Lazy.jsx'));
const Row = memo(function Row({ row, onPick }) {
  return <li onClick={() => onPick(row.id)}>{row.name.toUpperCase()}</li>;
});
const Field = forwardRef(function Field(_, ref) {
  const input = useRef(null);
  useImperativeHandle(ref, () => ({ fill: text => (input.current.value = text) }), []);
  return <input ref={input} aria-label="field" />;
});

class Boundary extends Component {
  state = { message: null };
  static getDerivedStateFromError = error => ({ message: error.message });
  render = () => (this.state.message ? <p data-testid="boundary">{this.state.message}</p> : this.props.children);
}
function Broken({ broken }) {
  if (broken) throw new Error('caught');
  return null;
}
// Breaks the Rules of React on purpose: both compilers must skip it and leave it working.
function WritesRefInRender() {
  const renders = useRef(0);
  renders.current++;
  return <span data-testid="ref-in-render">{renders.current > 0 ? 'ok' : 'bad'}</span>;
}

export function Features() {
  const [count, dispatch] = useReducer((state, step) => state + step, 0);
  const external = useSyncExternalStore(store.subscribe, () => store.value);
  const [picked, setPicked] = useState(null);
  const [isPending, startTransition] = useTransition();
  const deferred = useDeferredValue(picked);
  const [width, setWidth] = useState(null);
  const [broken, setBroken] = useState(false);
  const field = useRef(null);
  const box = useRef(null);
  const id = useId();
  useLayoutEffect(() => setWidth(box.current.offsetWidth), []);
  const rows = ['b', 'a', 'c'].map((name, index) => ({ id: index, name })).sort((x, y) => (x.name < y.name ? -1 : 1));

  return (
    <section ref={box} data-testid="features" aria-labelledby={id}>
      <h2 id={id}>features</h2>
      <button onClick={() => dispatch(2)}>reduce</button>
      <button onClick={store.increment}>external</button>
      <button onClick={() => field.current.fill('filled')}>fill</button>
      <button onClick={() => setBroken(true)}>break</button>
      <ul>
        {rows.map(row => (
          <Row key={row.id} row={row} onPick={next => startTransition(() => setPicked(next))} />
        ))}
      </ul>
      <Field ref={field} />
      <p data-testid="values">{JSON.stringify({ count, external, deferred, isPending, measured: width > 0 })}</p>
      <WritesRefInRender />
      <Suspense fallback="loading">
        <Lazy count={count} />
      </Suspense>
      <Boundary>
        <Broken broken={broken} />
      </Boundary>
      {createPortal(<p data-testid="portal">{count}</p>, document.body)}
    </section>
  );
}
