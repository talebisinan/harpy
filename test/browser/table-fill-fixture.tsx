import { DomApplier } from "@harpy/dom";
import { createState, For, mount } from "@harpy/harpy";
import { render, type Child } from "@harpy/jsx";
import { applyUpdates } from "@harpy/reactive";

function show(create: () => Child, container: Element, asBatches: boolean): void {
  if (!asBatches) return void mount(() => create(), container);
  let applier: DomApplier;
  const view = render(create, batch => applier.apply(batch, 0));
  applier = new DomApplier(container, message => void view.dispatch(message));
  // The first screen is in the first batch.
  applyUpdates();
}

const Cell = ({ text }: { text: string }) => (
  <tr>
    <td>{text}</td>
  </tr>
);

/** A table with rows before and after its body, and one inside a row of that body with a foot of its own. */
function startNested(container: Element, asBatches: boolean) {
  const rows = createState<readonly number[]>([]);
  show(() => (
    <table>
      <thead><For each={rows} key={n => n}>{n => <Cell text={`head ${n()}`} />}</For></thead>
      <tbody>
        <For each={rows} key={n => n}>
          {n => (
            <tr>
              <td>
                <table>
                  <tbody><For each={[1, 2]} key={i => i}>{i => <Cell text={`inner ${n()}.${i()}`} />}</For></tbody>
                  <tfoot><For each={[1]} key={i => i}>{() => <Cell text={`inner foot ${n()}`} />}</For></tfoot>
                </table>
              </td>
            </tr>
          )}
        </For>
      </tbody>
      <tfoot><For each={rows} key={n => n}>{n => <Cell text={`foot ${n()}`} />}</For></tfoot>
    </table>
  ), container, asBatches);
  return { rows, applyUpdates };
}

/** A table body that scrolls by itself. */
function startScrolling(container: Element, asBatches: boolean) {
  const rows = createState<readonly number[]>([]);
  show(() => (
    <table>
      <tbody style="display: block; height: 100px; overflow: auto">
        <For each={rows} key={n => n}>{n => <Cell text={`row ${n()}`} />}</For>
      </tbody>
    </table>
  ), container, asBatches);
  return { rows, applyUpdates };
}

/** Rows of which the one for 3 cannot be made, with nothing to catch that. */
function startFailing(container: Element, asBatches: boolean) {
  const rows = createState<readonly number[]>([]);
  const title = createState("before");
  show(() => (
    <div>
      <h1>{title}</h1>
      <table>
        <thead><tr><th>head</th></tr></thead>
        <tbody>
          <For each={rows} key={n => n}>
            {n => {
              if (n() === 3) throw new Error("no row for 3");
              return <Cell text={`row ${n()}`} />;
            }}
          </For>
        </tbody>
        <tfoot><tr><td>foot</td></tr></tfoot>
      </table>
    </div>
  ), container, asBatches);
  return { rows, title, applyUpdates };
}

/** Rows with a custom element, which notes how many of its kind are in the page as each of them joins it. */
function startElements(container: Element, asBatches: boolean) {
  const joined: number[] = [];
  customElements.define("row-probe", class extends HTMLElement {
    connectedCallback(): void {
      joined.push(document.querySelectorAll("tbody row-probe").length);
    }
  });
  // A tag of one's own, which JSX has no type for.
  const Probe = "row-probe" as unknown as () => null;
  const rows = createState<readonly number[]>([]);
  show(() => (
    <table>
      <tbody><For each={rows} key={n => n}>{() => <tr><td><Probe /></td></tr>}</For></tbody>
    </table>
  ), container, asBatches);
  return { rows, joined, applyUpdates };
}

/** Rows that note whether the document has their table body as each of them is made. */
function startLooking(container: Element, asBatches: boolean) {
  const found: boolean[] = [];
  const rows = createState<readonly number[]>([]);
  show(() => (
    <table>
      <tbody id="looked-for">
        <For each={rows} key={n => n}>
          {n => {
            if (!asBatches) found.push(document.getElementById("looked-for") !== null);
            return <Cell text={`row ${n()}`} />;
          }}
        </For>
      </tbody>
    </table>
  ), container, asBatches);
  return { rows, found, applyUpdates };
}

const views = { startNested, startScrolling, startFailing, startElements, startLooking };

export type Views = typeof views;

Object.assign(globalThis, { views });
