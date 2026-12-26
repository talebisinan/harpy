import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { request as requestHttp } from "node:http";
import { serveApp } from "@harpy/bun";
import type { Browser } from "playwright-core";
import { authenticate as authenticateTeam } from "../../examples/programs/sign-in.ts";
import { launchBrowser } from "./browser.ts";

const folder = (path: string) => new URL(path, import.meta.url).pathname;
let browser: Browser;
/** Shared with log.feature.tsx, which runs in this process. */
const demoted: Set<string> = ((globalThis as any).demotedPrograms ??= new Set());
demoted.add("guest");

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

async function eventually(read: () => unknown, expected: unknown) {
  const deadline = Date.now() + 8000;
  while (!Bun.deepEquals(await read(), expected) && Date.now() < deadline) await Bun.sleep(10);
  expect(await read()).toEqual(expected);
}

/** An app where the token of a user is their id. Pages say it in a cookie. */
async function start() {
  const signedOut = new Set<string>();
  const errors: unknown[] = [];
  const server = await serveApp({
    directory: folder("program-app"), port: 0, timeouts: { signIn: 100 }, onError: error => errors.push(error),
    authenticate(request) {
      const [, id] = /(?:Bearer |id=)(\w+)/.exec(`${request.headers.get("authorization")} ${request.headers.get("cookie")}`) ?? [];
      return id === undefined || signedOut.has(id) ? null : { id };
    },
  });
  return {
    server, errors, signOut: (id: string) => void signedOut.add(id),
    async connect(id: string, path = "/notes-of-secret-path?as=phone") {
      const url = new URL(path, server.url).href.replace("http", "ws");
      // @ts-expect-error Bun can send headers, but the types here are those of browsers, which cannot.
      const socket = new WebSocket(url, { headers: { authorization: `Bearer ${id}` } });
      const heard: any[] = [];
      let code: number | null = null;
      socket.onmessage = ({ data }) => heard.push(JSON.parse(String(data).replace(/^([a-z]+)$/, '"$1"')));
      socket.onclose = event => { code = event.code; };
      await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error("refused")); });
      await eventually(() => heard.length, 1);
      return {
        socket, heard, code: () => code,
        async ask(name: string, text?: string) {
          const before = heard.length;
          socket.send(JSON.stringify({ name, text }));
          await eventually(() => heard.length, before + 1);
          return heard.at(-1);
        },
      };
    },
    /** What the server answers to somebody who wants to open a WebSocket. */
    knock: (path: string, headers: Record<string, string>) => new Promise<number>((resolve, reject) => {
      const knocking = requestHttp(new URL(path, server.url), {
        headers: {
          connection: "Upgrade", upgrade: "websocket", "sec-websocket-version": "13", "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==", ...headers,
        },
      });
      knocking.on("response", response => { response.resume(); resolve(response.statusCode!); });
      knocking.on("upgrade", (response, socket) => { socket.destroy(); resolve(response.statusCode!); });
      knocking.on("error", reject);
      knocking.end();
    }),
    async open(id: string) {
      const context = await browser.newContext();
      await context.addCookies([{ name: "id", value: id, url: server.url.href }]);
      const page = await context.newPage();
      await page.goto(server.url.href);
      await page.locator("li").first().waitFor();
      return page;
    },
    [Symbol.asyncDispose]: () => server.stop(true),
  };
}

test("a program reports to a page and gets its tasks, and the page says when nobody is there", async () => {
  await using server = await serveApp({ directory: folder("../../examples/programs"), port: 0, authenticate: authenticateTeam });
  const page = await browser.newPage();
  await page.goto(server.url.href);
  const ask = async (title: string) => {
    await page.getByLabel("New task").fill(title);
    await page.getByRole("button").click();
  };
  await ask("Anybody?");
  await page.getByText("Nobody from the team is here right now").waitFor();
  const address = new URL("/team", server.url).href.replace("http", "ws");
  const worker = Bun.spawn([process.execPath, folder("../../examples/programs/worker.ts"), address, "Ada"], { stdout: "ignore" });
  await page.locator("li.done", { hasText: "Ada Fix the kitchen tap" }).waitFor();
  await ask("Change a lock");
  await page.locator("li.done", { hasText: "Ada Change a lock" }).waitFor();
  worker.kill();
  await worker.exited;
  await ask("Still there?");
  await page.getByText("Nobody from the team is here right now").waitFor();
  await page.close();
}, 30_000);

test("a program acts for its user, within the rules for agents", async () => {
  await using app = await start();
  const page = await app.open("ann");
  const ann = await app.connect("ann");
  const ben = await app.connect("ben");
  await eventually(() => ann.heard, [{ hello: "ann", as: "phone", notes: 1 }]);
  expect(await ann.ask("add", "tea")).toEqual({ status: "done" });
  await eventually(() => page.locator("li").allTextContents(), ["Notes of ann", "tea"]);

  expect((await ann.ask("wipe")).reason).toContain("Only people can send");
  expect((await ann.ask("correct")).reason).toBe("You are not allowed to do this");
  // Not even through a feature that lets the program in.
  expect((await ann.ask("add", "log")).reason).toBe("You are not allowed to do this");
  const admin = await app.connect("admin");
  expect(await admin.ask("correct")).toEqual({ status: "done" });
  expect(await admin.ask("add", "log")).toEqual({ status: "done" });

  const clearing = ann.ask("clear");
  await page.getByText("Program at /notes-of-secret-path").waitFor();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  expect(await clearing).toEqual({ status: "done" });
  await eventually(() => page.locator("li").count(), 0);

  await page.getByRole("button", { name: "Say" }).click();
  await eventually(() => ann.heard.at(-1), "hurry");
  expect(ben.heard).toEqual([{ hello: "ben", as: "phone", notes: 1 }]);
  ann.socket.close();
  await eventually(() => page.locator("li").allTextContents(), ["A program left"]);
  expect(app.errors).toEqual([]);
  await page.context().close();
}, 30_000);

test("a feature knows how many programs are there, and sends away those that may not connect any more", async () => {
  await using app = await start();
  const [ann, ben] = [await app.connect("ann", "/log"), await app.connect("ben", "/log")];
  await eventually(() => ann.heard, [1, 2]);
  demoted.add("ben");
  await eventually(ben.code, 1008);
  await eventually(() => ann.heard, [1, 2, 1]);
  expect(await app.knock("/log", { authorization: "Bearer ben" })).toBe(403);
  demoted.delete("ben");
});

test("only programs with the right to it get in, and other websites never", async () => {
  await using app = await start();
  const path = "/notes-of-secret-path";
  const ann = { authorization: "Bearer ann" };
  expect(await app.knock(path, {})).toBe(401);
  expect(await app.knock(path, ann)).toBe(101);
  // Everybody may see this feature, but not every program may connect to it.
  expect(await app.knock("/log", {})).toBe(401);
  expect(await app.knock("/log", { authorization: "Bearer guest" })).toBe(403);
  expect(await app.knock(path, { ...ann, origin: "https://evil.example" })).toBe(403);
  expect(await app.knock(path, { ...ann, host: "evil.example" })).toBe(403);
  expect(await app.knock(path, { ...ann, origin: app.server.url.origin })).toBe(101);
  // Anybody who only looks at the address gets what the app has there, which is nothing.
  expect((await fetch(new URL(path, app.server.url), { headers: ann })).status).toBe(404);
  const code = await Promise.all(["page", "worker"].map(name => fetch(new URL(`/harpy/${name}.js`, app.server.url)).then(answer => answer.text())));
  expect(code.join()).not.toContain("secret-path");
});

test("a program that signed out is sent away, and one that sends nonsense is not", async () => {
  await using app = await start();
  const [ann, ben] = [await app.connect("ann"), await app.connect("ben")];
  ann.socket.send("{ nonsense");
  await eventually(() => app.errors.length, 1);
  expect(String(app.errors[0])).toContain("does not fit its schema");
  expect(await ann.ask("add", "still here")).toEqual({ status: "done" });
  app.signOut("ann");
  await eventually(ann.code, 1008);
  expect(await ben.ask("add", "me too")).toEqual({ status: "done" });
});

test("many messages are handled in order", async () => {
  await using app = await start();
  const page = await app.open("ann");
  const ann = await app.connect("ann");
  const texts = Array.from({ length: 2000 }, (_, n) => `note ${n}`);
  for (const text of texts) ann.socket.send(JSON.stringify({ name: "add", text }));
  await eventually(() => ann.heard.length, 2001);
  await eventually(() => page.locator("li").allTextContents(), ["Notes of ann", ...texts]);
  await page.context().close();
}, 30_000);

test("the reasons why a program cannot connect are said at the start", async () => {
  const taken = serveApp({ directory: folder("program-app"), port: 0, authenticate: () => null, routes: { "/log": () => new Response() } });
  await expect(taken).rejects.toThrow("/log is one of the `routes`");
});

test("during development, programs are asked to come back when the server code changes", async () => {
  // In here, the app finds the packages of this repository.
  const directory = await mkdtemp(folder("tmp-app-"));
  await cp(folder("program-app"), directory, { recursive: true });
  await Bun.write(`${directory}/serve.ts`, `import { serveApp } from "@harpy/bun";
    const server = await serveApp({ directory: import.meta.dir, port: 0, authenticate: () => ({ id: "ann" }) });
    console.log("Open " + server.url);`);
  const running = Bun.spawn([process.execPath, "--hot", `${directory}/serve.ts`], { stdout: "pipe", stderr: "ignore" });
  try {
    let output = "";
    void running.stdout.pipeTo(new WritableStream({ write: chunk => { output += new TextDecoder().decode(chunk); } }));
    await eventually(() => /Open \S+/.test(output), true);
    const address = new URL("/notes-of-secret-path", /Open (\S+)/.exec(output)![1]).href.replace("http", "ws");
    const connect = () => {
      const heard: string[] = [];
      const codes: number[] = [];
      const socket = new WebSocket(address);
      socket.onmessage = ({ data }) => heard.push(String(data));
      socket.onclose = ({ code }) => codes.push(code);
      return { socket, heard, codes };
    };
    const before = connect();
    await eventually(() => before.heard, ['{"hello":"ann","as":null,"notes":1}']);
    before.socket.send('{"name":"add","text":"tea"}');
    await eventually(() => before.heard.length, 2);
    const file = Bun.file(`${directory}/notes.feature.tsx`);
    await file.write((await file.text()).replace("{ hello:", "{ again:"));
    await eventually(() => before.codes, [1001]);
    const after = connect();
    await eventually(() => after.heard, ['{"again":"ann","as":null,"notes":2}']);
    after.socket.close();
  } finally {
    running.kill();
    await running.exited;
    await rm(directory, { recursive: true });
  }
}, 30_000);
