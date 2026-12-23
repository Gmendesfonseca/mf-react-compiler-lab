import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Features } from './Features.jsx';

const Theme = createContext('light');

function Total({ items }) {
  const theme = useContext(Theme);
  const total = useMemo(() => items.reduce((sum, item) => sum + item, 0), [items]);
  return <output data-testid="total" data-theme={theme}>{total}</output>;
}

export function App({ label }) {
  const [items, setItems] = useState([1]);

  useEffect(() => {
    window.__remoteUseState = useState;
    // Control for the memory check: keep every mount alive on purpose.
    window.__leak?.push(new Array(5000).fill(items));
  }, []);

  return (
    <Theme value="dark">
      <h1 data-testid="label">{label}</h1>
      <button onClick={() => setItems(current => [...current, current.length + 1])}>add</button>
      <Total items={items} />
      <Features />
    </Theme>
  );
}
