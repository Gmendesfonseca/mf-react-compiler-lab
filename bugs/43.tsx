// https://github.com/react/compiler/issues/43
function useEvent<T>(callback: T) {
  return callback;
}

export default function OptionalChainMethod({ items }: { items: { run(): void }[] }) {
  const onClick = useEvent(() => items?.[0].run());
  return <button onClick={onClick}>ok</button>;
}

export const props = { items: [] };
