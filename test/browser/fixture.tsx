import { applyUpdates } from "@harpy/reactive";
import { createState, effect, For, mount, onCleanup, Show } from "@harpy/harpy";

/** A list whose rows have zero, one or several nodes, some of them conditional. */
function mountList(container: Element) {
  const items = createState<readonly number[]>([]);
  const visible = createState(true);
  const unmount = mount(
    () => (
      <>
        <i>before</i>
        <For each={items} key={n => n}>
          {n => [
            n() % 4 === 0 ? null : <b data-key={n}>{n}</b>,
            n() % 3 === 0 && <Show when={visible}><u data-key={n}>{n}</u></Show>,
          ]}
        </For>
        <svg viewBox="0 0 1 1"><circle r="1" /></svg>
      </>
    ),
    container,
  );
  return { items, visible, unmount, applyUpdates };
}

/** Everything here counts how often it was cleaned up, by reading that number and setting it. */
function mountCleanups(container: Element) {
  const round = createState(0);
  const cleaned = { effect: createState(0), component: createState(0), stopped: createState(0) };
  const runs = { effect: 0, content: 0, stopping: 0 };
  const countCleanup = (name: keyof typeof cleaned) => onCleanup(() => cleaned[name].set(cleaned[name]() + 1));

  const Part = () => {
    countCleanup("component");
    return <b>part</b>;
  };
  mount(() => {
    effect(() => {
      round();
      runs.effect++;
      countCleanup("effect");
    });
    let stop = () => {};
    effect(() => {
      round();
      runs.stopping++;
      stop();
      stop = effect(() => countCleanup("stopped"));
    });
    return (
      <>
        <button onClick={() => round.update(n => n + 1)}>Next</button>
        <p>{() => (runs.content++, round(), <Part />)}</p>
        <output>{() => `${cleaned.effect()} ${cleaned.component()} ${cleaned.stopped()}`}</output>
      </>
    );
  }, container);
  return runs;
}

Object.assign(globalThis, { mountList, mountCleanups });
