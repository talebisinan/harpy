import { ErrorBoundary, type Child } from "@harpy/harpy";

interface FragileProps {
  readonly state: () => { readonly name: string | null };
  readonly send: (message: "lose") => unknown;
}

/** Fails inside and outside of a boundary once the name is lost, and in its handlers. */
export function Fragile({ state, send }: FragileProps): Child {
  return (
    <>
      <ErrorBoundary fallback={<i>fallback</i>}><b>{state().name!.toUpperCase()}</b></ErrorBoundary>
      <u>{state().name!.length}</u>
      <button class="lose" onClick={() => send("lose")}>Lose</button>
      <button class="fail-now" onClick={() => { throw new Error("Handler failed at once"); }}>Fail now</button>
      <button class="fail-later" onClick={async () => {
        await Promise.resolve();
        throw new Error("Handler failed later");
      }}>Fail later</button>
    </>
  );
}

export const initial: { readonly name: string | null } = { name: "Ada" };
