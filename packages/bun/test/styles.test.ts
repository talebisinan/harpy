import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { joinStyles, linkStyles } from "../src/styles.ts";

test("joins what a stylesheet imports, once and unchanged", async () => {
  const directory = await mkdtemp(join(tmpdir(), "harpy-"));
  try {
    await Bun.write(join(directory, "a.css"), '@layer x, y; /* first */\n@import "./b.css";\n@import "https://fonts.example/f.css";\n.a { color: light-dark(red, blue); }');
    await Bun.write(join(directory, "b.css"), '@import "./a.css"; .b { top: 0; }');
    expect(await joinStyles([join(directory, "a.css"), join(directory, "b.css")]))
      .toBe('@import "https://fonts.example/f.css";\n@layer x, y;\n.b { top: 0; }\n.a { color: light-dark(red, blue); }');
  } finally {
    await rm(directory, { recursive: true });
  }
});

test("links the styles first, unless the page does", () => {
  const link = '<link rel="stylesheet" href="/harpy/page.css" />';
  expect(linkStyles("<!doctype html><head lang><style></style>")).toBe(`<!doctype html><head lang>\n    ${link}<style></style>`);
  expect(linkStyles("<!doctype html><p>")).toBe(`<!doctype html>\n    ${link}<p>`);
  expect(linkStyles(`<head><style></style>${link}`)).toBe(`<head><style></style>${link}`);
});
