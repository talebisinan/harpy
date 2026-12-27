import { createState, For, type Live } from "@harpy/harpy";
import { buildRows, type Row } from "./rows.ts";

const TAGS = ["new", "sale", "popular", "fragile", "heavy", "used"];

interface TaggedRow extends Row {
  readonly tags: readonly string[];
}

const buildTagged = (count: number): TaggedRow[] =>
  buildRows(count).map(row => ({ ...row, tags: [0, 2, 4].map(step => TAGS[(row.id + step) % TAGS.length]!) }));

/**
 * A second page with a row that harpy was not tuned on: a component and a nested list in it, more live parts and
 * more cells. The official runner finds what it clicks and reads in the same places as in table.tsx.
 */
export function TaggedTable() {
  const rows = createState<readonly TaggedRow[]>([]);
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
              <Button id="run" text="Create 1,000 rows" onPress={() => rows.set(buildTagged(1_000))} />
              <Button id="runlots" text="Create 10,000 rows" onPress={() => rows.set(buildTagged(10_000))} />
              <Button id="add" text="Append 1,000 rows" onPress={() => rows.update(all => [...all, ...buildTagged(1_000)])} />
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
                  <td class="col-md-3"><a onClick={() => selected.set(id)}>{() => row().label}</a></td>
                  <td class="col-md-1">
                    <a onClick={() => remove(id)}><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a>
                  </td>
                  <td class="col-md-2"><Status row={row} /></td>
                  <td class="col-md-3">
                    <For each={() => row().tags} key={tag => tag}>
                      {tag => <span class="label label-default">{tag}</span>}
                    </For>
                  </td>
                  <td class="col-md-1">{() => row().label.length}</td>
                  <td class="col-md-1" />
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

function Status({ row }: { row: Live<TaggedRow> }) {
  const changed = () => row().label.endsWith("!!!");
  return (
    <span class={() => (changed() ? "label label-warning" : "label label-info")} title={() => row().label}>
      {() => (changed() ? "changed" : "as created")}
    </span>
  );
}

function Button({ id, text, onPress }: { id: string; text: string; onPress: () => void }) {
  return (
    <div class="col-sm-6 smallpad">
      <button type="button" class="btn btn-primary btn-block" id={id} onClick={onPress}>{text}</button>
    </div>
  );
}
