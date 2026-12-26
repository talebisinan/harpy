import { expect, test } from "bun:test";

test("the replace-all benchmark runs in a browser without DevTools sessions", async () => {
  const directory = `${import.meta.dir}/../../benchmarks/replace-all`;
  const run = Bun.spawn([process.execPath, "--preload", `${import.meta.dir}/no-devtools.ts`, `${directory}/measure.ts`, "for-page", "100"], { stderr: "pipe" });
  const [output, errors, code] = await Promise.all([new Response(run.stdout).text(), new Response(run.stderr).text(), run.exited]);
  expect(output).toContain("100 rows  for-page");
  expect(code, errors).toBe(0);
}, 60_000);
