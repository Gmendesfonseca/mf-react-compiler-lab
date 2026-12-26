import { useVirtualizer } from '@tanstack/react-virtual';
import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { FormProvider, useForm, useFormContext, useFormState, useWatch } from 'react-hook-form';

// Each pattern shows "empty" until its button changes the source, then must show "picked".
function Shown({ id, value, onPick }) {
  return (
    <p>
      <button onClick={onPick}>{id}</button>
      <output data-testid={id}>{value}</output>
    </p>
  );
}
const useNameForm = () => useForm({ defaultValues: { name: 'empty' } });
const pick = form => () => form.setValue('name', 'picked');
const fail = form => () => form.setError('name', { message: 'picked' });

// Children that receive the form.
function Watch({ id, form }) {
  return <Shown id={id} value={form.watch('name')} onPick={pick(form)} />;
}
function WatchOptedOut({ id, form }) {
  'use no memo';
  return <Shown id={id} value={form.watch('name')} onPick={pick(form)} />;
}
function UseWatch({ id, form }) {
  const value = useWatch({ control: form.control, name: 'name' });
  return <Shown id={id} value={value} onPick={pick(form)} />;
}
function FormError({ id, form }) {
  return <Shown id={id} value={form.formState.errors.name?.message ?? 'empty'} onPick={fail(form)} />;
}
function UseFormState({ id, form }) {
  const { errors } = useFormState({ control: form.control });
  return <Shown id={id} value={errors.name?.message ?? 'empty'} onPick={fail(form)} />;
}
function WatchFromProp({ id }) {
  const form = useNameForm();
  return <Watch id={id} form={form} />;
}
function WatchFromPropOptedOut({ id }) {
  const form = useNameForm();
  return <WatchOptedOut id={id} form={form} />;
}
function WatchFromPropBothOptedOut({ id }) {
  'use no memo';
  const form = useNameForm();
  return <WatchOptedOut id={id} form={form} />;
}
function UseWatchFromProp({ id }) {
  const form = useNameForm();
  return <UseWatch id={id} form={form} />;
}
function ErrorFromProp({ id }) {
  const form = useNameForm();
  return <FormError id={id} form={form} />;
}
function UseFormStateFromProp({ id }) {
  const form = useNameForm();
  return <UseFormState id={id} form={form} />;
}

// The form used where it is created, through a custom hook, and through context.
function WatchSameComponent({ id }) {
  const form = useForm({ defaultValues: { name: 'empty' } });
  return <Shown id={id} value={form.watch('name')} onPick={pick(form)} />;
}
function useOwnForm() {
  const form = useNameForm();
  return { form, watch: form.watch, errors: form.formState.errors };
}
function WatchFromCustomHook({ id }) {
  const { form, watch } = useOwnForm();
  return <Shown id={id} value={watch('name')} onPick={pick(form)} />;
}
function ErrorFromCustomHook({ id }) {
  const { form, errors } = useOwnForm();
  return <Shown id={id} value={errors.name?.message ?? 'empty'} onPick={fail(form)} />;
}
function ContextChild({ id }) {
  const form = useFormContext();
  return <Shown id={id} value={form.watch('name')} onPick={pick(form)} />;
}
function WatchFromContext({ id }) {
  const form = useNameForm();
  return (
    <FormProvider {...form}>
      <ContextChild id={id} />
    </FormProvider>
  );
}

// TanStack Virtual keeps one mutable virtualizer object, like the form.
function useRows() {
  const box = useRef(null);
  const virtualizer = useVirtualizer({ count: 1000, getScrollElement: () => box.current, estimateSize: () => 20 });
  return { box, virtualizer };
}
const scrolled = items => (items[0]?.index > 100 ? 'picked' : 'empty');
const box = ref => <div ref={ref} style={{ height: 100, overflow: 'auto' }}><div style={{ height: 20000 }} /></div>;
function VirtualRows({ id, virtualizer }) {
  return <Shown id={id} value={scrolled(virtualizer.getVirtualItems())} onPick={() => virtualizer.scrollToIndex(500)} />;
}
function VirtualFromProp({ id }) {
  const rows = useRows();
  return <>{box(rows.box)}<VirtualRows id={id} virtualizer={rows.virtualizer} /></>;
}
function VirtualSameComponent({ id }) {
  const ref = useRef(null);
  const virtualizer = useVirtualizer({ count: 1000, getScrollElement: () => ref.current, estimateSize: () => 20 });
  const value = scrolled(virtualizer.getVirtualItems());
  return <>{box(ref)}<Shown id={id} value={value} onPick={() => virtualizer.scrollToIndex(500)} /></>;
}

// A store whose getter never changes identity, as in Zustand's `get`.
const listeners = new Set();
let stored = 'empty';
const store = {
  get: () => stored,
  set(value) {
    stored = value;
    for (const listener of listeners) listener();
  },
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
function useStore() {
  const value = useSyncExternalStore(store.subscribe, store.get);
  return { value, get: store.get };
}
function StoreGetter({ id }) {
  const { get } = useStore();
  return <Shown id={id} value={get()} onPick={() => store.set('picked')} />;
}
function StoreValue({ id }) {
  const { value } = useStore();
  return <Shown id={id} value={value} onPick={() => store.set('picked')} />;
}
// The URL, which React does not track either.
function useSearch() {
  const search = window.location.search;
  return useMemo(() => new URLSearchParams(search), [search]);
}
function LocationRead({ id }) {
  const [, render] = useState(0);
  const params = useSearch();
  const onPick = () => {
    history.replaceState(null, '', '?picked');
    render(count => count + 1);
  };
  return <Shown id={id} value={params.has('picked') ? 'picked' : 'empty'} onPick={onPick} />;
}

// Browser storage, read on every render and copied into state.
function StorageRead({ id }) {
  const [, render] = useState(0);
  const value = localStorage.getItem('name') ?? 'empty';
  const onPick = () => {
    localStorage.setItem('name', 'picked');
    render(count => count + 1);
  };
  return <Shown id={id} value={value} onPick={onPick} />;
}
function StorageInState({ id }) {
  const [value, setValue] = useState(() => localStorage.getItem('other') ?? 'empty');
  const onPick = () => {
    localStorage.setItem('other', 'picked');
    setValue('picked');
  };
  return <Shown id={id} value={value} onPick={onPick} />;
}

const patterns = {
  watchSameComponent: WatchSameComponent,
  watchFromProp: WatchFromProp,
  watchFromPropOptedOut: WatchFromPropOptedOut,
  watchFromPropBothOptedOut: WatchFromPropBothOptedOut,
  watchFromCustomHook: WatchFromCustomHook,
  watchFromContext: WatchFromContext,
  useWatchFromProp: UseWatchFromProp,
  errorFromProp: ErrorFromProp,
  errorFromCustomHook: ErrorFromCustomHook,
  useFormStateFromProp: UseFormStateFromProp,
  virtualSameComponent: VirtualSameComponent,
  virtualFromProp: VirtualFromProp,
  storeGetter: StoreGetter,
  storeValue: StoreValue,
  locationRead: LocationRead,
  storageRead: StorageRead,
  storageInState: StorageInState,
};

createRoot(document.getElementById('root')).render(
  Object.entries(patterns).map(([id, Pattern]) => <Pattern key={id} id={id} />),
);
