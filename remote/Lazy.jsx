import { useState } from 'react';

export default function Lazy({ count }) {
  const [first] = useState(count);
  return <p data-testid="lazy">{`${first}/${count}`}</p>;
}
