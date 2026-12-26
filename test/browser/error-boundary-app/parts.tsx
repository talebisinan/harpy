import { effect, ErrorBoundary, For, Show, VirtualList, type Child } from "@harpy/harpy";

export interface Data {
  readonly names: readonly string[] | null;
  readonly count: number;
}

export const initial: Data = { names: ["Ada", "Bob"], count: 0 };

interface PartsProps {
  state: () => Data;
  send: (name: "lose" | "restore" | "count") => void;
}

/** Every way to fail, each in a boundary of its own. */
export function Parts({ state, send }: PartsProps): Child {
  const names = () => state().names!;
  const nameAt = (position: number) => names()[position]!.toUpperCase();

  const Text = () => <b>{nameAt(0)}</b>;
  const AtOnce = () => {
    const name = nameAt(0);
    return <b>{name}</b>;
  };
  const Effect = () => {
    effect(() => void nameAt(0));
    return <b>effect</b>;
  };
  const row = (name: () => string) => <u>{name()} of {names().length}</u>;
  const rowAtOnce = (name: () => string) => {
    const total = names().length;
    return <u>{name()} of {total} for {nameAt(0)}</u>;
  };

  return (
    <main>
      <button class="lose" onClick={() => send("lose")}>Lose</button>
      <button class="restore" onClick={() => send("restore")}>Restore</button>
      <button class="count" onClick={() => send("count")}>{state().count}</button>
      <Part name="text"><i>before</i>, <Text />, <i>after</i></Part>
      <Part name="attribute"><b title={nameAt(0)}>attribute</b></Part>
      <Part name="effect"><Effect /></Part>
      <Part name="component"><i>before</i><Show when={state().count > 0} fallback="waiting"><AtOnce /></Show></Part>
      <Part name="list"><For each={names()} key={name => name}>{row}</For></Part>
      <Part name="virtual"><VirtualList each={["one", "two"]}>{rowAtOnce}</VirtualList></Part>
      <Part name="object"><i>before</i><Show when={state().count > 0} fallback="waiting">{{} as Child}</Show></Part>
      <section class="nested">
        <ErrorBoundary fallback="outer fallback">
          <i>outer</i>
          <ErrorBoundary fallback={() => { throw new Error("The fallback failed too"); }}><Text /></ErrorBoundary>
        </ErrorBoundary>
      </section>
      <section class="inner">
        <ErrorBoundary fallback="never shown"><i>outer</i><ErrorBoundary fallback="inner fallback"><Text /></ErrorBoundary></ErrorBoundary>
      </section>
    </main>
  );
}

function Part({ name, children }: { name: string; children?: Child }): Child {
  return (
    <section class={name}>
      <ErrorBoundary fallback={(error, retry) => <><em>{error.constructor.name}</em><button onClick={retry}>Retry</button></>}>
        {children}
      </ErrorBoundary>
    </section>
  );
}
