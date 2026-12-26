import { createState } from "@harpy/harpy";
import { fail, work } from "./heavy.background.ts";

export function User() {
  const result = createState("");
  const show = (task: Promise<unknown>) =>
    void task.then(value => result.set(JSON.stringify(value)), (error: Error) => result.set(`${error.name}: ${error.message}`));
  return (
    <section>
      <button onClick={() => show(work(300, [{ id: 1 }, { id: 2 }]))}>One</button>
      <button onClick={() => show(Promise.all(Array.from({ length: 6 }, () => work(100, []))))}>Many</button>
      <button onClick={() => show(fail("too large"))}>Fail</button>
      <button onClick={() => show(work(1, (() => []) as never))}>Misuse</button>
      <p class="result">{result}</p>
    </section>
  );
}
