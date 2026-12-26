import { createState, For } from "@harpy/harpy";
import { buildRows, type Row } from "./rows.ts";

/** The js-framework-benchmark page, written the way an ordinary Harpy app would be. */
export function Table() {
  const rows = createState<readonly Row[]>([]);
  const selected = createState<number | null>(null);

  const updateEveryTenth = () =>
    rows.update(all => all.map((row, i) => (i % 10 === 0 ? { ...row, label: `${row.label} !!!` } : row)));
  const swap = () =>
    rows.update(all => (all.length > 998 ? all.with(1, all[998]!).with(998, all[1]!) : all));
  const remove = (id: number) => rows.update(all => all.filter(row => row.id !== id));

  return (
    <div class="container">
      <div class="jumbotron">
        <div class="row">
          <div class="col-md-6"><h1>Harpy</h1></div>
          <div class="col-md-6">
            <div class="row">
              <Button id="run" text="Create 1,000 rows" onPress={() => rows.set(buildRows(1_000))} />
              <Button id="runlots" text="Create 10,000 rows" onPress={() => rows.set(buildRows(10_000))} />
              <Button id="add" text="Append 1,000 rows" onPress={() => rows.update(all => [...all, ...buildRows(1_000)])} />
              <Button id="update" text="Update every 10th row" onPress={updateEveryTenth} />
              <Button id="clear" text="Clear" onPress={() => rows.set([])} />
              <Button id="swaprows" text="Swap Rows" onPress={swap} />
            </div>
          </div>
        </div>
      </div>
      <table class="table table-hover table-striped test-data">
        <tbody>
          <For each={rows} key={row => row.id}>
            {row => {
              const { id } = row();
              return (
                <tr class={() => (selected.is(id) ? "danger" : null)}>
                  <td class="col-md-1">{id}</td>
                  <td class="col-md-4"><a onClick={() => selected.set(id)}>{() => row().label}</a></td>
                  <td class="col-md-1">
                    <a onClick={() => remove(id)}><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a>
                  </td>
                  <td class="col-md-6" />
                </tr>
              );
            }}
          </For>
        </tbody>
      </table>
      <span class="preloadicon glyphicon glyphicon-remove" aria-hidden="true" />
    </div>
  );
}

function Button({ id, text, onPress }: { id: string; text: string; onPress: () => void }) {
  return (
    <div class="col-sm-6 smallpad">
      <button type="button" class="btn btn-primary btn-block" id={id} onClick={onPress}>{text}</button>
    </div>
  );
}
