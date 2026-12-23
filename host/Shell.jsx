import { useState } from 'react';

export function Shell({ RemoteApp }) {
  const [mounted, setMounted] = useState(true);
  const [label, setLabel] = useState('first');

  return (
    <main>
      <button onClick={() => setMounted(value => !value)}>toggle remote</button>
      <button onClick={() => setLabel('second')}>change label</button>
      {mounted && <RemoteApp label={label} />}
    </main>
  );
}
