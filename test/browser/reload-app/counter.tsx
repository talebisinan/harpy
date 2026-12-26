import type { Live } from "@harpy/harpy";
import { LABEL } from "./label.ts";

export function Counter({ name, count, onAdd }: { readonly name: string; readonly count: Live<number>; readonly onAdd: () => void }) {
  return (
    <section id={name}>
      <button onClick={onAdd}>{LABEL} {name}: {count()}</button>
      {Array.from({ length: 5 }, () => <p />)}
    </section>
  );
}
