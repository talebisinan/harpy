import { expect, test } from "bun:test";
import { prepareJsx } from "../src/prepared-jsx.ts";

const prepare = (source: string) => prepareJsx("/app/x.tsx", source);

test("writes the fixed parts once and lists the values of each copy", () => {
  expect(prepare('const Row = () => <p class="a" id={id}>\n  Hi {name}<b>{n}</b><Card /></p>;')).toBe(
    'const Row = () => ({ kind: "prepared", form: harpyForm0_ ??= harpyBuild0_(), values: [id, \nname, n, <Card />, ] });\n' +
      'var harpyForm0_;\nfunction harpyBuild0_() { return <p class="a" id={0}>\n  Hi {1}<b>{2}</b>{3}</p>; }',
  );
});

test("keeps every line where it was", () => {
  const source = "const a = <ul\n  id={id}\n>\n  {/* why */}\n  <li>{\n    n\n  }</li>\n</ul>;\nthrow 1;";
  expect(prepare(source).split("\n").indexOf("throw 1;")).toBe(source.split("\n").indexOf("throw 1;"));
});

test("leaves spread props, `key` and other doubtful elements as they are", () => {
  for (const jsx of [
    "<p {...rest} />",
    "<p key={id}>a</p>",
    "<p children={x} />",
    "<p>{...many}</p>",
    "<p a={1} a={2} />",
    "<p icon=<b /> />",
    "<Card title={t}>a</Card>",
    "<a.b />",
    "<p key={id}><b>{n}</b></p>",
  ]) {
    const code = prepare(jsx);
    // An element in an attribute of an ordinary one is still prepared on its own.
    if (jsx !== "<p icon=<b /> />") expect(code).toBe(jsx);
    else expect(code).toStartWith("<p icon={({ kind:");
  }
});

test("prepares elements inside components and expressions", () => {
  const code = prepare("<Card>{on && <b>{x}</b>}<i /></Card>");
  expect(code).toStartWith("<Card>{on && ({ kind:");
  expect(code).toContain("}{({ kind:");
});

test("leaves JSX for another library alone", () => {
  const source = "/** @jsxImportSource react */\nconst a = <p>{n}</p>;";
  expect(prepare(source)).toBe(source);
});
