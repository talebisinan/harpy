import { DomApplier } from "@harpy/dom";
import { createState, For, mount } from "@harpy/harpy";
import { render } from "@harpy/jsx";
import { applyUpdates } from "@harpy/reactive";

interface Item {
  readonly id: number;
  readonly label: string | number | boolean | null;
}

function Badge({ text }: { text: string }) {
  return <b class="badge">{text}</b>;
}

/** Rows with everything that a build may get wrong, shown as the page or as a worker would. */
function start(container: Element, asBatches: boolean) {
  const items = createState<readonly Item[]>([]);
  const picked: unknown[] = [];
  const extra = { title: "spread" };
  const create = () => (
    <div>
      <ul>
        <For each={items} key={item => item.id}>
          {item => {
            const { id, label } = item();
            return (
              <li data-id={id} onClick={() => picked.push(id)}>
                <i>{label}</i>
                <em>{id % 2 === 0 ? "even" : null}</em>
                <s>{() => item().label}</s>
                <input value="fixed" checked={id === 2} />
                <Badge text={`#${id}`} />
                <u {...extra}>{id}</u>
                <q>{false}{0}</q>
                {id > 1 ? <strong>{id}</strong> : "first"}
                <svg viewBox="0 0 1 1"><circle r={id} />{id > 1 ? <rect width={id} /> : null}</svg>
                <ol><For each={[1, 2]} key={n => n}>{n => <li>{n}:{id}</li>}</For></ol>
              </li>
            );
          }}
        </For>
      </ul>
    </div>
  );
  if (asBatches) {
    let applier: DomApplier;
    const view = render(create, batch => applier.apply(batch, 0));
    applier = new DomApplier(container, message => void view.dispatch(message));
  } else {
    mount(create, container);
  }
  return { items, picked, applyUpdates };
}

export type Started = ReturnType<typeof start>;

interface Note {
  readonly id: number;
  readonly note: string | boolean | null;
}

/** Rows that differ in a live text alone, so all of them are copies of the same template. */
function startNotes(container: Element, asBatches: boolean) {
  const notes = createState<readonly Note[]>([]);
  const create = () => (
    <ul>
      <For each={notes} key={note => note.id}>
        {note => <li><span>{() => note().note}</span></li>}
      </For>
    </ul>
  );
  if (asBatches) {
    let applier: DomApplier;
    const view = render(create, batch => applier.apply(batch, 0));
    applier = new DomApplier(container, message => void view.dispatch(message));
  } else {
    mount(create, container);
  }
  return { notes, applyUpdates };
}

export type StartedNotes = ReturnType<typeof startNotes>;

/** A select whose options are written out, so that its value can only be set after theirs. */
function Choice({ value }: { value: string | (() => string) }) {
  return <select value={value}><option value="a">A</option><option value="b">B</option></select>;
}

/** Rows with elements behind conditions, as part of the row's own template or an ordinary element's. */
function startChoices(container: Element) {
  const chosen = "b";
  const live = createState("b");
  const extra = { title: "spread" };
  mount(() => (
    <div>
      <Choice value={chosen} />
      <Choice value={() => live()} />
      <select value="b"><option value="a">A</option><option value={chosen}>B</option></select>
      <ul>
        <For each={[1, 2, 3, 4, 5, 6]} key={n => n}>
          {n => {
            const id = n();
            const held = <s>held</s>;
            return (
              <li>
                {id % 2 !== 0 && <em>t<i>{id}</i></em>}
                {id % 3 !== 0 ? <b>{id}</b> : <u />}
                {id > 2 && held}
                <q {...extra}>{id > 3 && <em />}</q>
              </li>
            );
          }}
        </For>
      </ul>
    </div>
  ), container);
  applyUpdates();
}

export type StartChoices = typeof startChoices;

Object.assign(globalThis, { start, startNotes, startChoices });
