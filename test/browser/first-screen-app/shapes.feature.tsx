import { createState, defineFeature, For, runOn, Show } from "@harpy/harpy";

/** One of everything that HTML treats in its own way. */
export const Shapes = runOn.server(defineFeature("shapes")
  .authorize(() => true)
  .state(["<script>alert(1)</script>", "a & b", "\"quoted\" 'text'", "</textarea>"] as readonly string[])
  .action("add", "Add one", items => [...items, "new"])
  .render(({ state, send }) => {
    const clicks = createState(0);
    return (
      <>
        <input name="note" /><a href="#there">There</a>
        <ul title={state()[0]}><For each={state} key={item => item}>{item => <li>{item}{" "}{state().length}</li>}</For></ul>
        <button class="add" onClick={() => void send("add")}>Add</button>
        <button class="count" onClick={() => clicks.update(n => n + 1)}>{clicks}</button>
        <input value={'"typed" <b>'} /><input type="checkbox" checked />
        <textarea value={"\nline </textarea><img src=x>"} />
        <select value="two"><option value="one">1</option><option value="two">2</option></select>
        <pre>{"\n  indented"}</pre>
        <table><tbody><tr><td>cell</td></tr></tbody></table>
        <svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>
        <Show when={false} fallback="nothing">something</Show><br />
      </>
    );
  }));
