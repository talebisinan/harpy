import { expect, test } from "bun:test";
import { makeCallsLive } from "../src/live-expressions.ts";

const IMPORT = 'import { Show, For as Each } from "@harpy/harpy"; import * as ui from "@harpy/ui"; ';
const compile = (jsx: string) => makeCallsLive("/app/x.tsx", `${IMPORT}const a = ${jsx};`).slice(IMPORT.length + 10, -1);

test("calls in content and attributes become live", () => {
  expect(compile("<p>{count()}</p>")).toBe("<p>{() => (count())}</p>");
  expect(compile("<>{open() ? <b>{n()}</b> : null}</>")).toBe("<>{() => (open() ? <b>{() => (n())}</b> : null)}</>");
  expect(compile("<p class={row().kind} style={{ width: `${size()}px` }} />"))
    .toBe("<p class={() => (row().kind)} style={() => ({ width: `${size()}px` })} />");
  expect(compile("<Card>{total() as string}</Card>")).toBe("<Card>{() => (total() as string)}</Card>");
  expect(compile("<input prop:value={x()} data-a={y?.()} />")).toBe("<input prop:value={() => (x())} data-a={() => (y?.())} />");
  expect(compile("<p>{\n  a() // why\n}</p>")).toBe("<p>{\n  () => (a()) // why\n}</p>");
});

test("harpy's own components take live props, others get plain values", () => {
  expect(compile("<Show when={n() > 1}><Each each={all()} key={r => r.id()}>{r => r().x}</Each></Show>"))
    .toBe("<Show when={() => (n() > 1)}><Each each={() => (all())} key={r => r.id()}>{r => r().x}</Each></Show>");
  expect(compile("<ui.Tabs.Root value={tab()} />")).toBe("<ui.Tabs.Root value={() => (tab())} />");
  expect(compile("<Row item={item()} />")).toBe("<Row item={item()} />");
});

test("everything else stays as it is", () => {
  for (const jsx of [
    "<p>{count}{text.length}{() => count()}{[1, 2]}</p>",
    "<ui.Tabs.Root as={pick()} />",
    "<button onClick={makeHandler()} onclick={x()} />",
    "<p {...rest()} title='a()'>count()</p>",
    "<p>{open ? <b>{n}</b> : <i onClick={() => go()} />}</p>",
    "<p>{<b title={t} />}</p>",
  ]) expect(compile(jsx)).toBe(jsx);
  const waits = "async () => <p>{await load()}{f(await x)}{f() ? <b>{await y}</b> : 1}</p>";
  expect(compile(waits)).toBe(waits);
});
