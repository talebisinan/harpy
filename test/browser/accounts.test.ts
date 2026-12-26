import { serveApp } from "@harpy/bun";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { addAccount, authenticate, changeRole, routes, signIn } from "../../examples/accounts/accounts.ts";
import { launchBrowser } from "./browser.ts";

const directory = new URL("../../examples/accounts", import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** Every test uses people of its own, because the example keeps its accounts in memory. */
async function start(...people: string[]) {
  for (const name of people) await addAccount(name, "member", name);
  const errors: unknown[] = [];
  const server = await serveApp({
    directory, authenticate, routes, port: 0, timeouts: { signIn: 100 }, onError: error => errors.push(error),
  });
  const open: (() => Promise<unknown>)[] = [];
  return {
    server, errors,
    async visit(name?: string): Promise<Page> {
      const context = await browser.newContext();
      open.push(() => context.close());
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error));
      await page.goto(server.url.href);
      if (name !== undefined) await enter(page, name);
      await page.locator("#news li").first().waitFor();
      return page;
    },
    async connectAgent(name?: string) {
      const token = name === undefined ? null : await signIn(name, name);
      const headers: Record<string, string> = token === null ? {} : { authorization: `Bearer ${token}` };
      const client = new Client({ name: "Helper", version: "1.0.0" });
      await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", server.url), { requestInit: { headers } }));
      open.push(() => client.close());
      return {
        tools: async () => (await client.listTools()).tools.map(tool => tool.name).sort(),
        async use(tool: string, input: Record<string, unknown> = {}) {
          const { content } = await client.callTool({ name: tool, arguments: input });
          return JSON.parse((content as { text: string }[])[0]!.text);
        },
      };
    },
    async [Symbol.asyncDispose]() {
      for (const close of open) await close();
      await server.stop(true);
    },
  };
}

async function enter(page: Page, name: string): Promise<void> {
  await page.fill("[name=name]", name);
  await page.fill("[name=password]", name);
  await page.click("text=Sign in");
  await page.locator("#notes input").waitFor();
}

async function addNote(page: Page, text: string): Promise<void> {
  await page.fill("#notes input", text);
  await page.click("#notes button");
}

const notes = (page: Page) => page.locator("#notes li").allTextContents();
const waitForNote = (page: Page, text: string) => page.locator("#notes li", { hasText: text }).waitFor();

test("visitors see only what is public, and everyone sees only their own notes", async () => {
  await using app = await start("eve", "bob");
  const visitor = await app.visit();
  await visitor.locator("#notes[data-harpy-forbidden]").waitFor({ state: "attached" });
  await visitor.locator("#admin[data-harpy-forbidden]").waitFor({ state: "attached" });
  expect(await visitor.locator("#notes").innerHTML()).toBe("");

  const [eve, eveAgain, bob] = [await app.visit("eve"), await app.visit("eve"), await app.visit("bob")];
  await addNote(eve, "Eve's plan");
  await waitForNote(eveAgain, "Eve's plan");
  await addNote(bob, "Bob's plan");
  await waitForNote(bob, "Bob's plan");
  await eve.reload();
  await waitForNote(eve, "Eve's plan");
  expect(await notes(eve)).toEqual(["Eve's plan"]);
  expect(await notes(eveAgain)).toEqual(["Eve's plan"]);
  expect(await notes(bob)).toEqual(["Bob's plan"]);

  const count = await bob.locator("#news li").count();
  await bob.click("#news button");
  await visitor.click("#news button");
  await Bun.sleep(100);
  expect(await bob.locator("#news li").count()).toBe(count);
  expect(app.errors).toEqual([]);
}, 20_000);

test("an agent has the rights of the user it works for, and asks only that person", async () => {
  await using app = await start("ida", "max");
  const [ida, max] = [await app.visit("ida"), await app.visit("max")];
  await addNote(ida, "Ida's");
  await addNote(max, "Max's");

  expect(await (await app.connectAgent()).tools()).toEqual(["news_post", "read_news"]);
  const agent = await app.connectAgent("ida");
  expect(await agent.tools()).toEqual(["news_post", "notes_add", "notes_removeAll", "read_news", "read_notes"]);
  expect(await agent.use("news_post", { payload: "Hi" })).toEqual({ status: "refused", reason: "You are not allowed to do this" });
  expect(await agent.use("notes_add", { id: "from-agent", text: "Helped" })).toMatchObject({ status: "done", state: [{ text: "Ida's" }, { text: "Helped" }] });
  await waitForNote(ida, "Helped");

  const removing = agent.use("notes_removeAll");
  await ida.locator("dialog.harpy-approval").waitFor();
  await Bun.sleep(100);
  expect(await max.locator("dialog.harpy-approval").count()).toBe(0);
  await ida.locator("dialog.harpy-approval").getByText("Allow", { exact: true }).click();
  expect(await removing).toEqual({ status: "done", state: [] });
  expect(await notes(max)).toEqual(["Max's"]);
  expect(app.errors).toEqual([]);
}, 20_000);

test("signing out in one tab and losing a right take effect in open pages", async () => {
  await using app = await start("kim");
  const page = await app.visit("kim");
  await addNote(page, "Private");
  await waitForNote(page, "Private");

  changeRole("kim", "admin");
  await page.getByText("Only admins see this.").waitFor();
  changeRole("kim", "member");
  await page.locator("#admin[data-harpy-forbidden]").waitFor({ state: "attached" });
  expect(await page.locator("#admin").innerHTML()).toBe("");

  await waitForNote(page, "Private");
  const other = await page.context().newPage();
  await other.goto(app.server.url.href);
  await other.click("text=Sign out");
  await page.locator("#notes[data-harpy-forbidden]").waitFor({ state: "attached" });
  expect(await page.content()).not.toContain("Private");
  expect(app.errors).toEqual([]);
}, 20_000);

test("a connection cannot take over somebody else's session", async () => {
  await using app = await start("sam", "tom");
  const greet = async (name: string, session: string | null) => {
    const socket = new WebSocket(new URL("/harpy/connect", app.server.url), {
      headers: { origin: app.server.url.origin, cookie: `session=${await signIn(name, name)}` },
    } as never);
    const greeting = new Promise<{ session: string; user: string; fresh: boolean }>(resolve =>
      socket.addEventListener("message", ({ data }) => resolve(JSON.parse(data)), { once: true }));
    socket.onopen = () => socket.send(JSON.stringify({ session, received: 0 }));
    return greeting;
  };
  const { session } = await greet("sam", null);
  expect(await greet("sam", session)).toMatchObject({ session, user: "sam", fresh: false });
  const stolen = await greet("tom", session);
  expect(stolen).toMatchObject({ user: "tom", fresh: true });
  expect(stolen.session).not.toBe(session);
});

test("agents are turned away where nothing is public", async () => {
  const batchApp = new URL("./batch-app", import.meta.url).pathname;
  const server = await serveApp({ directory: batchApp, authenticate: () => null, port: 0 });
  const response = await fetch(new URL("/mcp", server.url), { method: "POST", body: "{}" });
  expect(response.status).toBe(401);
  expect(response.headers.get("www-authenticate")).toBe("Bearer");
  await server.stop(true);
});
