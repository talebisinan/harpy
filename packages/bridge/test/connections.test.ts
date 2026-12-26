import { afterEach, expect, spyOn, test } from "bun:test";
import type { ServerWebSocket } from "bun";
import { z } from "zod";
import { FeatureHost } from "../src/host.ts";
import { FeatureStore, type StoreOptions } from "../src/feature-store.ts";
import { defineFeature, openEventSource, openWebSocket, runOn, type FeatureDefinition } from "../src/index.ts";
import { Scope } from "@harpy/reactive";

const cleanups: (() => unknown)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

async function eventually(read: () => unknown, expected: unknown) {
  const deadline = Date.now() + 3000;
  while (!Bun.deepEquals(await read(), expected) && Date.now() < deadline) await Bun.sleep(5);
  expect(await read()).toEqual(expected);
}

/** A WebSocket server that remembers what it heard, and can drop everybody. */
function serveSockets(port = 0) {
  const sockets = new Set<ServerWebSocket<unknown>>();
  const heard: unknown[] = [];
  const urls: string[] = [];
  const server = Bun.serve({
    port,
    fetch(request, server) {
      urls.push(new URL(request.url).search);
      return server.upgrade(request) ? undefined : new Response("no", { status: 400 });
    },
    websocket: {
      open: socket => void sockets.add(socket),
      message: (_, data) => void heard.push(data),
      close: socket => void sockets.delete(socket),
    },
  });
  const stop = () => server.stop(true);
  cleanups.push(stop);
  return {
    url: `ws://localhost:${server.port}/live`, port: server.port!, sockets, heard, urls, stop,
    say: (data: unknown) => sockets.forEach(socket => socket.send(typeof data === "string" ? data : JSON.stringify(data))),
    drop: () => sockets.forEach(socket => socket.close()),
  };
}

function closeLater<C extends { close(): void }>(connection: C): C {
  cleanups.push(() => connection.close());
  return connection;
}

function open(feature: FeatureDefinition<any>, options: StoreOptions = {}, user: { id: string } | null = null) {
  const errors: string[] = [];
  const store = new FeatureStore(new Map([[feature.name, feature]]), { onError: error => errors.push((error as Error).message), ...options });
  const running = store.open(feature.name, user);
  if (running instanceof Promise) throw new Error("Not loaded yet");
  cleanups.push(() => running.disconnect());
  return { store, running, errors };
}

test("a callback gets JSON as values, other text as it is, and bytes", async () => {
  const server = serveSockets();
  const got: unknown[] = [];
  const socket = closeLater(openWebSocket(server.url, data => void got.push(data)));
  expect(socket.status()).toBe("connecting");
  await eventually(() => socket.status(), "open");
  server.say({ id: 1 });
  server.say("hello");
  server.sockets.forEach(socket => socket.send(new Uint8Array([1, 2])));
  await eventually(() => got.length, 3);
  expect(got.slice(0, 2)).toEqual([{ id: 1 }, "hello"]);
  expect(new Uint8Array(got[2] as ArrayBuffer)).toEqual(new Uint8Array([1, 2]));
});

test("messages wait until the connection is open, and arrive in order", async () => {
  const server = serveSockets();
  const socket = closeLater(openWebSocket(server.url, {}));
  socket.send({ n: 1 });
  socket.send("two");
  await eventually(() => server.heard, ['{"n":1}', "two"]);
  socket.close();
  expect(() => socket.send("three")).toThrow("closed");
});

test("a lost connection comes back, with a new address and what was sent meanwhile", async () => {
  const server = serveSockets();
  const events: string[] = [];
  let token = 0;
  const socket = closeLater(openWebSocket(async () => `${server.url}?token=${++token}`, {
    onOpen: () => void events.push("open"),
    onMessage: data => void events.push(data),
    onClose: () => void events.push("close"),
  }));
  await eventually(() => server.sockets.size, 1);
  server.drop();
  await eventually(() => events, ["open", "close"]);
  expect(socket.status()).toBe("connecting");
  socket.send("missed me?");
  await eventually(() => server.heard, ["missed me?"]);
  server.say("yes");
  await eventually(() => events, ["open", "close", "open", "yes"]);
  expect(server.urls).toEqual(["?token=1", "?token=2"]);
});

test("it connects once a server that was not there at first is up", async () => {
  const { port, url, stop } = serveSockets();
  await stop();
  const socket = closeLater(openWebSocket(url, {}));
  await Bun.sleep(100);
  expect(socket.status()).toBe("connecting");
  serveSockets(port);
  await eventually(() => socket.status(), "open");
});

test("data that does not fit and callbacks that fail are reported, and end nothing", async () => {
  const report = spyOn(globalThis, "reportError").mockImplementation(() => {});
  cleanups.push(() => report.mockRestore());
  const server = serveSockets();
  const names: string[] = [];
  const socket = closeLater(openWebSocket(server.url, {
    schema: z.object({ name: z.string() }),
    onMessage: async ({ name }) => {
      if (name === "bad") throw new Error("cannot handle this");
      names.push(name);
    },
  }));
  await eventually(() => socket.status(), "open");
  for (const name of [5, "bad", "good"]) server.say({ name });
  await eventually(() => names, ["good"]);
  const reasons = report.mock.calls.map(([error]) => (error as Error).message);
  expect(reasons.length).toBe(2);
  expect(reasons[0]).toContain("does not fit its schema (name)");
  expect(reasons[1]).toBe("cannot handle this");
});

test("a connection in a view ends with it, and one that is only drawn never starts", async () => {
  const server = serveSockets();
  const drawn = new Scope(null);
  drawn.run(() => openWebSocket(server.url, {}));
  drawn.dispose();
  const view = new Scope(null);
  const socket = view.run(() => openWebSocket(server.url, {}));
  await eventually(() => server.sockets.size, 1);
  expect(server.urls.length).toBe(1);
  view.dispose();
  expect(socket.status()).toBe("closed");
  await eventually(() => server.sockets.size, 0);
});

test("an address that can never work is reported and not tried again", async () => {
  const report = spyOn(globalThis, "reportError").mockImplementation(() => {});
  cleanups.push(() => report.mockRestore());
  const socket = openWebSocket("/live", {});
  await eventually(() => socket.status(), "closed");
  expect((report.mock.calls[0]![0] as Error).message).toContain("needs a host");
});

const Task = z.object({ id: z.string(), title: z.string() });

test("a feature turns what arrives into its own messages, and answers after others", async () => {
  const server = serveSockets();
  const { running, errors } = open(runOn.server(
    defineFeature("team")
      .state([] as readonly z.infer<typeof Task>[])
      .action("add", { description: "Add", inputSchema: Task, authorize: () => false }, (tasks, task) => [...tasks, task])
      .action("tell", { description: "Tell the team", inputSchema: z.string() })
      .webSocket(server.url, (task, { send }) => send("add", task))
      .after("tell", (text, { socket }) => socket.send({ text })),
  ));
  await eventually(() => server.sockets.size, 1);
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  cleanups.push(() => warn.mockRestore());
  server.say({ id: "1", title: "Measure" });
  server.say({ id: 2 });
  server.say({ id: "3", title: "Repair" });
  await eventually(() => running.state(), [{ id: "1", title: "Measure" }, { id: "3", title: "Repair" }]);
  expect(warn.mock.calls[0]![0]).toContain('a connection of "team" refused');
  const surroundings = { sendFor: () => async () => ({ status: "done" as const }), ask: async () => "unanswered" as const };
  const person = { kind: "person", user: null } as const;
  expect((await running.perform(person, [{ name: "add", payload: { id: "4", title: "x" } }], surroundings)).status).toBe("refused");
  await running.perform(person, [{ name: "tell", payload: "hurry" }], surroundings);
  await eventually(() => server.heard, ['{"text":"hurry"}']);
  expect(errors).toEqual([]);
});

test("each user has a connection of their own, which ends when nobody uses it, even if data keeps coming", async () => {
  const server = serveSockets();
  const { running } = open(
    runOn.server(defineFeature("inbox")
      .state((user: { id: string }) => user.id.length)
      .action("count", "Count", n => n + 1)
      .webSocket(user => `${server.url}?user=${user!.id}`, (_, { send }) => send("count"))),
    { keepStateFor: 100 }, { id: "ann" });
  await eventually(() => server.urls, ["?user=ann"]);
  const talking = setInterval(() => server.say("hi"), 10);
  cleanups.push(() => clearInterval(talking));
  await eventually(() => server.sockets.size, 0);
  expect(running.state()).toBeGreaterThan(3);
});

test("a feature on the server can reach the others there", async () => {
  const server = serveSockets();
  const Log = runOn.server(defineFeature("log").state(0).action("count", "Count", n => n + 1));
  const Source = runOn.server(defineFeature("source").webSocket(server.url, (_, { send }) => send(Log, "count")));
  const store = new FeatureStore(new Map<string, FeatureDefinition<any>>([[Log.name, Log], [Source.name, Source]]));
  const source = await store.open("source", null);
  cleanups.push(() => source.disconnect());
  await eventually(() => server.sockets.size, 1);
  server.say("one");
  server.say("two");
  await eventually(async () => (await store.open("log", null)).state(), 2);
});

test("to a server, what a connection in the browser sends comes from the person", async () => {
  const posted: any[] = [];
  const host = new FeatureHost(new FeatureStore(new Map()), message => posted.push(message), () => {});
  void host.sendFor({ kind: "feature", name: "a", user: null })({ kind: "feature", name: "b", place: "server" } as FeatureDefinition<any>, "go");
  expect(posted[0].sender).toEqual({ kind: "person", user: null });
});

/** Answers each request with the next of `answers`. */
function serveEvents(...answers: ((request: Request) => Response)[]) {
  const ids: (string | null)[] = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      ids.push(request.headers.get("last-event-id"));
      return (answers.shift() ?? (() => new Response(null, { status: 204 })))(request);
    },
  });
  cleanups.push(() => server.stop(true));
  return { url: server.url.href, ids };
}
const events = (text: string) => () => new Response(text, { headers: { "content-type": "text/event-stream; charset=utf-8" } });

test("server-sent events of every name arrive, and it continues after the last one until the server is done", async () => {
  const server = serveEvents(
    events('retry: 10\n\nid: 7\ndata: {"n":1}\n\nevent: progress\ndata: half\ndata: way\n\ndata: cut o'),
    () => new Response("busy", { status: 503 }),
    events("data: again\n\n"),
  );
  const got: unknown[] = [];
  const source = closeLater(openEventSource(server.url, {
    onOpen: () => void got.push("open"),
    onMessage: (data, { type, lastEventId }) => void got.push([type, data, lastEventId]),
    onClose: () => void got.push("close"),
  }));
  await eventually(() => source.status(), "closed");
  expect(got).toEqual([
    "open", ["message", { n: 1 }, "7"], ["progress", "half\nway", "7"], "close", "open", ["message", "again", "7"], "close",
  ]);
  expect(server.ids).toEqual([null, "7", "7", "7"]);
});

test("an answer that is no event stream is reported without its query, and not asked for again", async () => {
  const report = spyOn(globalThis, "reportError").mockImplementation(() => {});
  cleanups.push(() => report.mockRestore());
  const server = serveEvents(() => new Response("<html>"), () => new Response("gone", { status: 404 }));
  for (const [expected, n] of [["does not send events", 0], ["status 404", 1]] as const) {
    const source = openEventSource(`${server.url}?token=secret`, () => {});
    await eventually(() => source.status(), "closed");
    const { message } = report.mock.calls[n]![0] as Error;
    expect(message).toContain(expected);
    expect(message).not.toContain("secret");
  }
});

test("a feature listens to server-sent events", async () => {
  const server = serveEvents(events("event: add\ndata: 2\n\nevent: add\ndata: 3\n\n"));
  const { running } = open(
    defineFeature("sum")
      .state(0)
      .action("add", { description: "Add", inputSchema: z.number() }, (sum, n) => sum + n)
      .eventSource(server.url, (n, { type, send }) => { if (type === "add") void send("add", n); }),
  );
  await eventually(() => running.state(), 5);
});

test("a feature has at most one WebSocket", () => {
  expect(() => defineFeature("a").webSocket("ws://a", {}).webSocket("ws://b", {})).toThrow("already has a WebSocket");
});
