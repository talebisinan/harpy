import { afterAll, beforeAll, expect, test } from "bun:test";
import { serveApp } from "@harpy/bun";
import type { ServerWebSocket } from "bun";
import type { Browser, Page } from "playwright-core";
import { startTeam } from "../../examples/live/team.ts";
import { launchBrowser } from "./browser.ts";
import { PORT } from "./connection-app/address.ts";

const folder = (path: string) => new URL(path, import.meta.url).pathname;
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(() => browser?.close());

/** Answers what it hears in capitals, and knows who is connected by their path. */
function serveSockets() {
  const sockets = new Set<ServerWebSocket<string>>();
  const server = Bun.serve<string>({
    port: PORT,
    fetch: (request, server) => (server.upgrade(request, { data: new URL(request.url).pathname.slice(1) }) ? undefined : new Response("no")),
    websocket: {
      open: socket => void sockets.add(socket),
      message: (socket, text) => void socket.send(String(text).toUpperCase()),
      close: socket => void sockets.delete(socket),
    },
  });
  return {
    connected: () => [...sockets].map(({ data }) => data).sort(),
    say: (text: string) => sockets.forEach(socket => socket.send(text)),
    drop: () => sockets.forEach(socket => socket.close()),
    [Symbol.dispose]: () => void server.stop(true),
  };
}

async function open(url: string) {
  const errors: string[] = [];
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(url);
  return { page, errors };
}

async function eventually(read: () => unknown, expected: unknown) {
  const deadline = Date.now() + 8000;
  while (!Bun.deepEquals(await read(), expected) && Date.now() < deadline) await Bun.sleep(10);
  expect(await read()).toEqual(expected);
}

const PLACES = ["background", "page", "server", "both"];
const everywhere = (text: string) => PLACES.map(() => text);
const shown = (page: Page) => () => Promise.all(PLACES.map(place => page.locator(`[data-harpy-feature=${place}] button`).textContent()));

test("a feature gets and sends messages in every place, also after the connection was lost", async () => {
  using sockets = serveSockets();
  const serverErrors: unknown[] = [];
  await using server = await serveApp({ directory: folder("connection-app"), port: 0, onError: error => serverErrors.push(error) });
  const { page, errors } = await open(server.url.href);
  // One connection each: the browser's copy of a feature that also runs on the server has none.
  await eventually(sockets.connected, ["background", "both", "page", "server", "view"]);
  sockets.say("one");
  await eventually(shown(page), everywhere("one"));
  for (const place of PLACES) await page.locator(`[data-harpy-feature=${place}] button`).click();
  await eventually(shown(page), everywhere("one HELLO"));

  sockets.drop();
  await eventually(sockets.connected, []);
  await eventually(sockets.connected, ["background", "both", "page", "server", "view"]);
  sockets.say("two");
  await eventually(shown(page), everywhere("one HELLO two"));
  expect(errors).toEqual([]);
  expect(serverErrors).toEqual([]);
  await page.close();
}, 30_000);

test("a view's connections follow it, and events come from the app's own routes", async () => {
  using sockets = serveSockets();
  let listeners = 0;
  const events = () => {
    listeners++;
    const { readable, writable } = new TransformStream<string, string>();
    const writer = writable.getWriter();
    writer.write('data: "a"\n\nevent: news\ndata: b\n\n').catch(() => {});
    writer.closed.catch(() => listeners--);
    return new Response(readable.pipeThrough(new TextEncoderStream()), { headers: { "content-type": "text/event-stream" } });
  };
  await using server = await serveApp({ directory: folder("connection-app"), port: 0, routes: { "/events": events } });
  const { page, errors } = await open(server.url.href);
  const view = page.locator("[data-harpy-feature=view]");
  await eventually(() => view.locator("p").textContent(), "open message:a news:b");
  expect(listeners).toBe(1);
  await view.getByRole("button").click();
  await eventually(() => sockets.connected().includes("view"), false);
  await eventually(() => listeners, 0);
  await view.getByRole("button").click();
  await eventually(() => view.locator("p").textContent(), "open message:a news:b");
  expect(errors).toEqual([]);
  await page.close();
}, 30_000);

test("the example shows what a repair team does, gives it a task and comes back after a restart", async () => {
  const first = startTeam({ port: 3001, pace: 50 });
  await using server = await serveApp({ directory: folder("../../examples/live"), port: 0 });
  const { page, errors } = await open(server.url.href);
  await eventually(() => page.locator("li.done").count(), 4);
  await eventually(() => page.title(), "Dan is done: Repair the heating");
  await page.getByLabel("New task").fill("Clean the gutter");
  await page.getByRole("button").click();
  await page.locator("li.done", { hasText: "Clean the gutter" }).waitFor();
  if (process.env.HARPY_SCREENSHOT) await page.screenshot({ path: process.env.HARPY_SCREENSHOT });
  await first.stop();
  await eventually(() => page.getByRole("status").textContent(), "Connecting…");
  // Said while nobody listens, and delivered once somebody does.
  await page.getByLabel("New task").fill("Welcome back");
  await page.getByRole("button").click();
  const second = startTeam({ port: 3001, pace: 50 });
  await eventually(() => page.getByRole("status").textContent(), "Connected");
  await page.locator("li.done", { hasText: "Welcome back" }).waitFor();
  expect(errors).toEqual([]);
  await second.stop();
}, 30_000);
