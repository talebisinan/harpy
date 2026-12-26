import { createState, For } from "@harpy/harpy";

/** Stands for any slow computation an app has to do before it can show a result. */
function computeTotals(groups: number): { id: number; total: number }[] {
  const totals = new Float64Array(groups);
  let value = 1;
  for (let i = 0; i < 60_000_000; i++) {
    value = (value * 16807) % 2147483647;
    totals[i % groups]! += value % 100;
  }
  return Array.from(totals, (total, id) => ({ id, total }));
}

export function Report() {
  const rows = createState<{ id: number; total: number }[]>([]);
  return (
    <section>
      <button onClick={() => rows.set(computeTotals(200))}>Compute</button>
      <ol><For each={rows} key={row => row.id}>{row => <li>{() => row().total}</li>}</For></ol>
    </section>
  );
}
