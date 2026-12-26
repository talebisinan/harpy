import { expect, test } from "bun:test";
import type { HostMessage, NamedMessage, Outcome, User } from "@harpy/protocol";
import { z } from "zod";
import { BrowserCopy } from "../src/browser-copy.ts";
import { FeatureHost } from "../src/host.ts";
import { defineFeature, runOn, type FeatureDefinition } from "../src/index.ts";
import { FeatureStore } from "../src/feature-store.ts";

const ann = { id: "ann" };
const ben = { id: "ben" };
const ADD = { description: "Add", inputSchema: z.string() };
const add = (list: readonly string[], text: string) => [...list, text];

const storeOf = (feature: FeatureDefinition<any>, requiresSignIn = true, keepStateFor = 1000) =>
  new FeatureStore(new Map([[feature.name, feature]]), { requiresSignIn, keepStateFor });

function open(store: FeatureStore, user: User | null) {
  const posted: HostMessage[] = [];
  const errors: string[] = [];
  const host = new FeatureHost(store, message => posted.push(message), error => errors.push((error as Error).message), { user });
  const [feature] = store.names as [string];
  return {
    host, posted, errors,
    kinds: () => posted.map(({ kind }) => kind),
    /** Claims to be Ann, as a manipulated page could. */
    async send(...messages: NamedMessage[]): Promise<Outcome> {
      host.receive({ kind: "deliver", call: 1, feature, sender: { kind: "person", user: ann }, messages });
      await Bun.sleep(1);
      return posted.findLast(message => message.kind === "outcome")!.outcome;
    },
    async read() {
      host.receive({ kind: "read", call: 1, feature });
      await Bun.sleep(1);
      return JSON.parse(posted.findLast(message => message.kind === "reading")!.json);
    },
    async start() {
      host.receive({ kind: "start", view: 1, feature, url: "http://localhost/" });
      await Bun.sleep(1);
    },
  };
}

const refused = (reason: string) => ({ status: "refused", reason, message: 0 });

test("with sign-in, a feature that says nothing is closed to visitors in every way", async () => {
  const store = storeOf(runOn.both(defineFeature("list").state(["secret"] as readonly string[]).read(list => list).action("add", ADD, add)));
  const visitor = open(store, null);
  expect(await visitor.send({ name: "add", payload: "x" })).toEqual(refused("Sign in first") as Outcome);
  expect(await visitor.read()).toBeNull();
  await visitor.start();
  visitor.host.receive({ kind: "describe", call: 1, feature: "list" });
  visitor.host.receive({ kind: "follow", feature: "list", submitted: [] });
  visitor.host.receive({ kind: "submit", feature: "list", id: "1", sender: { kind: "person", user: ann }, messages: [{ name: "add", payload: "x" }] });
  await Bun.sleep(1);
  expect(JSON.stringify(visitor.posted)).not.toContain("secret");
  expect(visitor.kinds()).toEqual(["outcome", "reading", "forbidden", "described", "forbidden", "settled"]);
  expect(await open(store, ann).read()).toEqual(["secret"]);
});

test("rules hold without sign-in too, and only a clear yes counts", async () => {
  const guarded = (authorize: any) => storeOf(runOn.server(defineFeature("list").authorize(authorize).read(() => "seen")), false);
  expect(await open(guarded((user: User | null) => user !== null), null).read()).toBeNull();
  expect(await open(guarded(async () => false), ann).read()).toBeNull();
  expect(await open(guarded(async () => true), ann).read()).toBeNull();
  expect(await open(guarded(() => true), null).read()).toBe("seen");
});

test("a message can have a rule of its own, which sees the checked payload and the real user", async () => {
  const seen: unknown[] = [];
  const store = storeOf(runOn.server(defineFeature("list")
    .state([] as readonly string[])
    .read(list => list)
    .action("add", { ...ADD, authorize: (user, text) => text.startsWith(`${user?.id}:`) }, add)
    .after("add", (_, { sender }) => void seen.push(sender))));
  const page = open(store, ben);
  expect(await page.send({ name: "add", payload: "ann: hi" })).toEqual(refused("You are not allowed to do this") as Outcome);
  expect(await page.send({ name: "add", payload: "ben: hi" }, { name: "add", payload: "ann: hi" })).toMatchObject({ message: 1 });
  expect(await page.send({ name: "add", payload: "ben: hi" })).toEqual({ status: "done" });
  expect(await page.read()).toEqual(["ben: hi"]);
  expect(seen).toEqual([{ kind: "person", user: ben }]);
});

test("each user has a state of their own, shared between their pages and loaded once", async () => {
  const loads: string[] = [];
  const store = storeOf(runOn.server(defineFeature("list")
    .state(async user => {
      loads.push(user.id);
      if (loads.length === 1) throw new Error("The database is starting");
      return [`${user.id}'s`] as readonly string[];
    })
    .read(list => list)
    .action("add", ADD, add)
    .render(({ state }) => ({ kind: "element", tag: "p", props: { children: state } }) as never)));
  const first = open(store, ann);
  await first.start();
  expect(first.errors).toEqual(["The database is starting"]);
  const pages = [open(store, ann), open(store, ann), open(store, ben)];
  await Promise.all(pages.map(page => page.send({ name: "add", payload: "new" })));
  expect(await pages[0]!.read()).toEqual(["ann's", "new", "new"]);
  expect(await pages[1]!.read()).toEqual(["ann's", "new", "new"]);
  expect(await pages[2]!.read()).toEqual(["ben's", "new"]);
  expect(loads).toEqual(["ann", "ann", "ben"]);
});

test("messages passed on do not tell the page about the user", async () => {
  const Other = defineFeature("other").action("go", "Go", () => undefined);
  const store = storeOf(runOn.server(defineFeature("list")
    .action("pass", "Pass on")
    .after("pass", (_, { send }) => void send(Other, "go"))));
  const page = open(store, { ...ann, passwordHash: "x" } as User);
  await page.send({ name: "pass", payload: undefined });
  expect(page.posted.find(({ kind }) => kind === "send")).toMatchObject({ sender: { kind: "person", user: null } });
  expect(JSON.stringify(page.posted)).not.toContain("passwordHash");
});

test("a page starts over when its user gains or loses a feature, and only then", async () => {
  const store = storeOf(runOn.server(defineFeature("list").authorize(user => (user as { admin?: boolean } | null)?.admin === true)));
  const page = open(store, ann);
  await page.start();
  page.host.updateUser({ ...ann, name: "Ann" } as User);
  expect(page.kinds()).toEqual(["forbidden"]);
  page.host.updateUser({ ...ann, admin: true } as User);
  expect(page.kinds()).toEqual(["forbidden", "reload"]);
});

test("a browser's copy refuses messages when the server keeps the feature closed", async () => {
  const List = runOn.both(defineFeature("list").state([] as readonly string[]).action("add", ADD, add));
  const server = open(storeOf(List), null);
  const copy = new BrowserCopy(storeOf(List, false).startCopy("list"), message => server.host.receive(message));
  copy.receive(server.posted[0] as never);
  const surroundings = { sendFor: () => undefined, ask: () => undefined } as never;
  expect(await copy.send({ kind: "person", user: null }, [{ name: "add", payload: "x" }], surroundings)).toEqual(refused("Sign in first") as Outcome);
});

test("rules in a feature that runs in the browser are an error, because they would protect nothing", async () => {
  const list = defineFeature("list");
  for (const feature of [list.authorize(() => true), list.state(() => []), list.state([] as readonly string[]).action("add", { ...ADD, authorize: () => true }, add)]) {
    const page = open(storeOf(feature, false), null);
    await page.start();
    expect(page.errors[0]).toContain("runs in the browser");
  }
});

test("a private state leaves the memory only when nobody uses it any more", async () => {
  let loads = 0;
  const saved: string[] = [];
  const store = storeOf(runOn.both(defineFeature("list")
    .state(async (_: User) => (loads++, [...saved] as readonly string[]))
    .read(list => list)
    .action("add", ADD, add)
    .after("add", async text => { await Bun.sleep(40); saved.push(text); })), true, 20);
  const page = open(store, ann);
  await page.start();
  page.host.receive({ kind: "follow", feature: "list", submitted: [] });
  await Bun.sleep(50);
  page.host.receive({ kind: "stop", view: 1 });
  await Bun.sleep(50);
  // It is still followed.
  expect(await page.read()).toEqual([]);
  expect(loads).toBe(1);

  const submission = { kind: "submit", feature: "list", id: "s1", sender: { kind: "person", user: null }, messages: [{ name: "add", payload: "a" }] } as const;
  page.host.receive(submission);
  await Bun.sleep(1);
  page.host.dispose();
  // Saving takes longer than an unused state is kept.
  await Bun.sleep(30);
  expect(loads).toBe(1);
  expect(await open(store, ann).read()).toEqual(["a"]);
  await Bun.sleep(80);

  const later = open(store, ann);
  expect(await later.read()).toEqual(["a"]);
  expect(loads).toBe(2);
  // The page never heard the outcome, so it sends the message again.
  later.host.receive({ ...submission });
  await Bun.sleep(1);
  expect(await later.read()).toEqual(["a"]);
  expect(later.posted.find(({ kind }) => kind === "settled")).toMatchObject({ outcome: { status: "done" } });
});
