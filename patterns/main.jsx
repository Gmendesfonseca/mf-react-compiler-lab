import { createRoot } from 'react-dom/client';
import { useForm, useWatch } from 'react-hook-form';

const FIELDS = ['watch', 'optedOut', 'useWatch'];

function Choice({ id, value, form }) {
  return (
    <p>
      <button onClick={() => form.setValue(id, 'picked')}>{id}</button>
      <output data-testid={id}>{value}</output>
    </p>
  );
}

// `form` keeps the same identity between renders, so the compiler caches what `form.watch()` returned.
function Watch({ form }) {
  return <Choice id="watch" value={form.watch('watch')} form={form} />;
}
function WatchOptedOut({ form }) {
  'use no memo';
  return <Choice id="optedOut" value={form.watch('optedOut')} form={form} />;
}
function UseWatch({ form }) {
  return <Choice id="useWatch" value={useWatch({ control: form.control, name: 'useWatch' })} form={form} />;
}

function BothOptedOut({ form }) {
  'use no memo';
  return <Choice id="bothOptedOut" value={form.watch('bothOptedOut')} form={form} />;
}
// The parent must opt out too: a compiled parent does not re-render a child whose props are unchanged.
function OptedOutPage() {
  'use no memo';
  const form = useForm({ defaultValues: { bothOptedOut: 'empty' } });
  return <BothOptedOut form={form} />;
}

function Page() {
  const form = useForm({ defaultValues: Object.fromEntries(FIELDS.map(id => [id, 'empty'])) });
  return (
    <>
      <OptedOutPage />
      <Watch form={form} />
      <WatchOptedOut form={form} />
      <UseWatch form={form} />
    </>
  );
}

createRoot(document.getElementById('root')).render(<Page />);
