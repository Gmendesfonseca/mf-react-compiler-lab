import { createContext, useContext, useEffect, useMemo, useState } from 'react';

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
  }, []);

  return (
    <Theme value="dark">
      <h1 data-testid="label">{label}</h1>
      <button onClick={() => setItems(current => [...current, current.length + 1])}>add</button>
      <Total items={items} />
    </Theme>
  );
}
