import { serveApp, type ServeOptions } from "@harpy/bun";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Browser, Page } from "playwright-core";
import { addAccount, authenticate, routes, signIn } from "../../examples/accounts/accounts.ts";
import { launchBrowser } from "./browser.ts";

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
}, 20_000);
afterAll(() => browser?.close());

async function start(app: string, options: Partial<ServeOptions> = {}) {
  const directory = new URL(app, import.meta.url).pathname;
  const errors: unknown[] = [];
  const server = await serveApp({ directory, port: 0, debug: true, onError: error => errors.push(error), ...options });
  const open: (() => Promise<unknown>)[] = [];
  return {
    server, errors,
    async visit(): Promise<Page> {
      const context = await browser.newContext();
      open.push(() => context.close());
      const page = await context.newPage();
      page.on("pageerror", error => errors.push(error));
      await page.goto(server.url.href);
      return page;
    },
    async connectAgent(name: string, token?: string) {
      const client = new Client({ name, version: "1" });
      const requestInit = token === undefined ? {} : { headers: { authorization: `Bearer ${token}` } };
      await client.connect(new StreamableHTTPClientTransport(new URL("/mcp", server.url), { requestInit }));
      open.push(() => client.close());
      return client;
    },
    async [Symbol.asyncDispose]() {
      for (const close of open) await close();
      await server.stop(true);
    },
  };
}

const openView = (page: Page) => page.getByRole("button", { name: "Messages", exact: true }).click();
const view = (page: Page) => page.getByRole("region", { name: "Messages" });
/** The line of a message, the latest one if there are several. */
const line = (page: Page, name: string) => view(page).locator("ol > li", { hasText: name }).first();

async function enter(page: Page, name: string): Promise<void> {
  await page.fill("[name=name]", name);
  await page.fill("[name=password]", name);
  await page.click("text=Sign in");
  await page.locator("#notes input").waitFor();
}

test("shows messages from people and agents with what they changed, also from before it was opened", async () => {
  await using app = await start("../../examples/agents");
  const page = await app.visit();
  await page.click(".add");
  await page.locator("li", { hasText: "Tea" }).waitFor();
  await openView(page);
  const added = line(page, "basket.addItem");
  await added.getByText("this page").waitFor();
  await added.getByText("done", { exact: true }).waitFor();
  await added.locator("summary").click();
  await added.getByText("Ran in the background").waitFor();
  expect(await added.locator("pre").textContent()).toContain('name: "Tea"');
  expect(await added.locator("ins").textContent()).toContain('name: "Tea"');

  // While it is open, new messages appear by themselves, with those that a message sends on.
  await page.click(".order");
  await line(page, "orders.place").getByText("done", { exact: true }).waitFor();
  await line(page, "basket.clear").getByText("removed").waitFor();
  const agent = await app.connectAgent("planner");
  await agent.callTool({ name: "orders_place", arguments: { names: ["Milk"] } });
  await line(page, "Milk").getByText("agent planner").waitFor();

  // It stays open after a reload.
  await page.reload();
  await line(page, "Milk").waitFor();
  await view(page).getByLabel("Filter messages").fill("no such message");
  await view(page).getByText("Nothing matches the filter").waitFor();
  await view(page).getByLabel("Filter messages").fill("orders");
  await line(page, "Milk").waitFor();
  await view(page).getByRole("button", { name: "Clear" }).click();
  await view(page).getByText("No messages yet").waitFor();
  await view(page).getByRole("button", { name: "Close" }).click();
  await view(page).waitFor({ state: "detached" });
  expect(app.errors).toEqual([]);
}, 30_000);

test("shows a message that ran in the browser and on the server once, and why one was refused", async () => {
  await using app = await start("../../examples/tasks", { authenticate: () => ({ id: "debug-tasks" }) });
  const page = await app.visit();
  await page.locator("form").waitFor();
  await openView(page);
  await page.getByLabel("New task").fill("Buy tea");
  await page.getByRole("button", { name: "Add" }).click();
  const added = line(page, "tasks.add");
  await added.getByText("done", { exact: true }).waitFor();
  await added.locator("summary").click();
  await added.getByText("Ran in the browser and on the server").waitFor();
  expect(await view(page).locator("ol > li").count()).toBe(1);
  await page.getByLabel("Done: Buy tea").click();
  await line(page, "tasks.update").getByText("done: false → true").waitFor();
  await page.getByLabel("New task").fill("");
  await page.getByRole("button", { name: "Add" }).click();
  await line(page, "refused").getByText("Say what to do").first().waitFor();
  expect(app.errors).toEqual([]);
}, 30_000);

test("shows what a server took back, what a feature on the page did, and what broke", async () => {
  await using app = await start("debug-app");
  const page = await app.visit();
  await page.locator(".vote").waitFor();
  await openView(page);
  await page.click(".vote");
  const vote = line(page, "votes.vote");
  await vote.getByText("refused", { exact: true }).waitFor();
  await vote.locator("summary").click();
  await vote.getByText("took them back").waitFor();
  expect(await vote.locator("li").textContent()).toBe("state01");

  await page.click(".increase");
  const increased = line(page, "counter.increase");
  await increased.getByText("count: 0 → 1").waitFor();
  await increased.locator("summary").click();
  await increased.getByText("Ran on the page").waitFor();
  expect(app.errors).toEqual([]);
  await page.click(".break");
  await line(page, "counter.break").getByText("Broken on purpose").first().waitFor();
}, 30_000);

for (const [place, where] of [["page", "on the page"], ["background", "in the background"], ["server", "on the server"]] as const) {
  test(`shows errors in views next to the messages (${place})`, async () => {
    await using app = await start("debug-app");
    const [page, other] = [await app.visit(), await app.visit()];
    const logged: string[] = [];
    page.on("console", message => logged.push(message.text()));
    for (const each of [page, other]) {
      await each.locator(`#${place} .lose`).waitFor();
      await openView(each);
    }
    await page.click(`#${place} .fail-now`);
    await line(page, "Handler failed at once").getByText("error", { exact: true }).waitFor();
    await page.click(`#${place} .fail-later`);
    const later = line(page, "Handler failed later");
    await later.locator("summary").click();
    await later.getByText(`Failed ${where}. It came from an event handler`).waitFor();
    await later.locator("pre", { hasText: "Handler failed later" }).waitFor();
    expect(await view(other).locator("[data-status=error]").count()).toBe(0);

    await page.click(`#${place} .lose`);
    await page.locator(`#${place} i`, { hasText: "fallback" }).waitFor();
    const caught = view(page).locator("ol > [data-status=caught]");
    await caught.locator("summary").click();
    await caught.getByText("An <ErrorBoundary> shows its fallback instead").waitFor();
    // Two parts of the view failed, and each is there once.
    await view(page).getByLabel("Filter messages").fill(`fragile-${place} view`);
    await view(page).getByText("No <ErrorBoundary> caught it").waitFor({ state: "attached" });
    expect(await view(page).locator("ol > li").count()).toBe(4);
    // Errors go on to where they would go without the view.
    for (const text of ["Handler failed at once", "Handler failed later"]) {
      expect([...app.errors, ...logged].some(error => String(error).includes(text))).toBe(true);
    }
  }, 30_000);
}

test("a handler that fails after a pause is reported, and the server goes on", async () => {
  await using app = await start("debug-app", { debug: false });
  const page = await app.visit();
  await page.click("#server .fail-later");
  await page.click("#server .lose");
  await page.locator("#server i", { hasText: "fallback" }).waitFor();
  expect(app.errors.map(String)).toContain("Error: Handler failed later");
}, 30_000);

test("shows why a feature could not start, also from before it was opened", async () => {
  await using app = await start("failed-start-app", { routes: { "/items": () => new Response(null, { status: 503 }) } });
  globalThis.itemsOrigin = app.server.url.href;
  const page = await app.visit();
  for (const place of ["background", "page", "server", "both"]) {
    for (const [name, cause] of [["crash", "Crashed on purpose"], ["items", "There is no database"]] as const) {
      await page.getByRole("link", { name: `${place} ${name}`, exact: true }).click();
      await page.locator("main[data-harpy-failed]").waitFor({ state: "attached" });
      await openView(page);
      const failed = line(page, cause);
      await failed.locator("summary").click();
      await failed.getByText("The feature could not start").waitFor();
      // Pressing a link already loads the state. If that fails before the page shows, the page tries once more.
      const attempts = place === "both" && name === "items" ? 2 : 1;
      expect(await view(page).locator("ol > li", { hasText: cause }).count()).toBeLessThanOrEqual(attempts);
      await view(page).getByRole("button", { name: "Clear" }).click();
      await view(page).getByRole("button", { name: "Close" }).click();
    }
  }
}, 40_000);

test("nobody sees the private states of others, nor what others tried", async () => {
  for (const name of ["dana", "gus"]) await addAccount(name, name === "dana" ? "admin" : "member", name);
  await using app = await start("../../examples/accounts", { authenticate, routes });
  const [dana, gus, visitor] = [await app.visit(), await app.visit(), await app.visit()];
  await enter(dana, "dana");
  await enter(gus, "gus");
  for (const page of [dana, gus, visitor]) await openView(page);
  await dana.fill("#notes input", "Dana's secret");
  await dana.click("#notes button");
  await line(dana, "notes.add").getByText("done", { exact: true }).waitFor();
  const agent = await app.connectAgent("Helper", (await signIn("dana", "dana"))!);
  await agent.callTool({ name: "notes_add", arguments: { id: "n2", text: "Dana's second secret" } });
  await line(dana, "agent Helper").waitFor();

  await gus.click("#news button");
  await line(gus, "news.post").getByText("You are not allowed to do this").first().waitFor();
  await dana.click("#news button");
  await line(dana, "news.post").getByText("done", { exact: true }).waitFor();
  for (const page of [gus, visitor]) {
    // Everybody may see the news, so what changed there is no secret.
    const posted = line(page, "news.post");
    await posted.getByText("done", { exact: true }).waitFor();
    await posted.getByText("another user").waitFor();
    expect(await posted.locator("pre").count()).toBe(0);
    const everything = (await view(page).textContent())!;
    for (const secret of ["secret", "notes.", "dana", "Helper"]) expect([secret, everything.includes(secret)]).toEqual([secret, false]);
  }
  const refused = line(visitor, "refused");
  await refused.getByText("Only the sender can see why").first().waitFor();
  expect(await refused.textContent()).not.toContain("not allowed");
  expect(app.errors).toEqual([]);
}, 30_000);

test("without `debug`, the app has none of it, and a page cannot ask for records", async () => {
  await using app = await start("../../examples/agents", { debug: false });
  const page = await app.visit();
  await page.locator(".add").waitFor();
  expect(await page.locator("harpy-debug").count()).toBe(0);
  const scripts = await Promise.all(["page", "worker"].map(name => fetch(new URL(`/harpy/${name}.js`, app.server.url)).then(each => each.text())));
  for (const script of scripts) expect(script).not.toContain("hasMoreChanges");

  const socket = new WebSocket(new URL("/harpy/connect", app.server.url), { headers: { origin: app.server.url.origin } } as never);
  const heard: string[] = [];
  socket.addEventListener("message", ({ data }) => heard.push(String(data)));
  await new Promise(resolve => socket.addEventListener("open", resolve));
  socket.send(JSON.stringify({ session: null, received: 0 }));
  socket.send(JSON.stringify({ number: 1, message: { kind: "watch", isWatching: true } }));
  const agent = await app.connectAgent("planner");
  await agent.callTool({ name: "orders_place", arguments: { names: ["Milk"] } });
  await Bun.sleep(200);
  expect(heard.some(text => text.includes("confirmed"))).toBe(true);
  expect(heard.filter(text => text.includes("recorded"))).toEqual([]);
  socket.close();
  expect(app.errors).toEqual([]);
}, 30_000);

test("works only on this machine", async () => {
  await expect(start("../../examples/agents", { hostname: "0.0.0.0" })).rejects.toThrow("localhost");
});
