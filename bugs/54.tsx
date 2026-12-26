// https://github.com/react/compiler/issues/54
export default function TypeWithSameName({ text }: { text: string }) {
  type Item = string;
  const Item: Item = text;
  return <p>{Item}</p>;
}

export const props = { text: 'ok' };
