// https://github.com/react/compiler/issues/55
export default function UnusedInTryCatch({ load }: { load(): void }) {
  let result;
  try {
    load();
    result = 1;
  } catch {
    result = 2;
  }
  return <p>ok</p>;
}

export const props = {
  load() {
    throw new Error('expected');
  },
};
