import { expect, spyOn, test } from "bun:test";
import type { AuthorityMessage, FollowerMessage, Outcome, Sender } from "@harpy/protocol";
import { applyUpdates } from "@harpy/reactive";
import { z } from "zod";
import { BrowserCopy } from "../src/browser-copy.ts";
import { FeatureHost } from "../src/host.ts";
import { defineFeature, Refused, runOn } from "../src/index.ts";
import { FeatureStore } from "../src/feature-store.ts";
import { type RunningFeature } from "../src/running-feature.ts";

const Row = z.object({ id: z.string(), text: z.string() });
type Row = z.infer<typeof Row>;
const fail = (error: unknown) => { throw error; };

const Rows = runOn.both(
  defineFeature("rows")
    .state([] as readonly Row[])
    .action("add", { description: "Add", inputSchema: Row }, (rows, row) => {
      if (rows.some(({ id }) => id === row.id)) throw new Refused(`${row.id} is taken`);
      return [...rows, row];
    })
    .action("remove", { description: "Remove", inputSchema: z.string() }, (rows, id) => {
      if (!rows.some(row => row.id === id)) throw new Refused(`${id} is gone`);
      return rows.filter(row => row.id !== id);
    })
    .action("removeAll", { description: "Remove all", agents: "askFirst" }, () => [])
    .action("reverse", "Reverse", rows => [...rows].reverse()),
);

const newStore = () => new FeatureStore(new Map([[Rows.name, Rows]]));
const running = (store: FeatureStore) => store.open("rows", null) as RunningFeature;
const surroundings = { sendFor: () => () => fail(new Error("unused")), ask: () => fail(new Error("unused")) } as never;
const person: Sender = { kind: "person", user: null };

/** A browser with a line to the server that delivers only when told, and can forget everything under way. */
function connect(server: FeatureStore) {
  const feature = newStore().startCopy("rows");
  let up: FollowerMessage[] = [];
  let down: AuthorityMessage[] = [];
  const newHost = () => new FeatureHost(server, message => down.push(message as AuthorityMessage), fail);
  let host = newHost();
  const copy = new BrowserCopy(feature, message => up.push(message));
  const outcomes: Outcome[] = [];
  const settle = () => Bun.sleep(0);
  return {
    outcomes,
    state: () => feature.state() as readonly Row[],
    send: (name: string, payload?: unknown, sender = person) =>
      void copy.send(sender, [{ name, payload }], surroundings).then(outcome => outcomes.push(outcome)),
    async deliverUp(count = up.length) {
      for (const message of up.splice(0, count)) host.receive(message);
      await settle();
    },
    async deliverDown(count = down.length) {
      for (const message of down.splice(0, count)) copy.receive(message);
      applyUpdates();
      await settle();
    },
    /** The session ends, with everything that was still under way. */
    lose() {
      host.dispose();
      up = [];
      down = [];
      host = newHost();
      copy.receive({ kind: "forgotten", feature: "rows" });
    },
    isIdle: () => up.length === 0 && down.length === 0,
  };
}

async function sync(...pages: ReturnType<typeof connect>[]) {
  while (pages.some(page => !page.isIdle())) {
    for (const page of pages) {
      await page.deliverUp();
      await page.deliverDown();
    }
  }
}

test("a change shows before the server knows, and once afterwards", async () => {
  const page = connect(newStore());
  await sync(page);
  page.send("add", { id: "a", text: "A" });
  await Bun.sleep(0);
  expect(page.state()).toHaveLength(1);
  expect(page.outcomes).toEqual([]);
  await page.deliverUp();
  for (let step = 0; step < 3; step++) {
    await page.deliverDown(1);
    expect(page.state()).toHaveLength(1);
  }
  expect(page.outcomes).toEqual([{ status: "done" }]);
});

test("the server has the last word when two people collide", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  const server = newStore();
  const [first, second] = [connect(server), connect(server)];
  await sync(first, second);
  first.send("add", { id: "a", text: "first" });
  second.send("add", { id: "a", text: "second" });
  await Bun.sleep(0);
  expect(second.state()[0]!.text).toBe("second");
  await sync(first, second);
  expect(second.state()).toEqual([{ id: "a", text: "first" }]);
  expect(second.outcomes).toEqual([{ status: "refused", reason: "a is taken", message: 0 }]);
  warn.mockRestore();
});

test("what a person has to allow is not shown before", async () => {
  const page = connect(newStore());
  await sync(page);
  page.send("add", { id: "a", text: "A" });
  await sync(page);
  page.send("removeAll", undefined, { kind: "agent", name: "Bot", user: null });
  await Bun.sleep(0);
  expect(page.state()).toHaveLength(1);
});

test("all copies agree after random timing, collisions and lost sessions, and nothing happens twice", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  let seed = 11;
  const random = (below: number) => (seed = (seed * 16807) % 2147483647) % below;
  for (let run = 0; run < 300; run++) {
    const server = newStore();
    const pages = [connect(server), connect(server), connect(server)];
    await sync(...pages);
    let accepted = 0;
    running(server).follow((_, [message]) => { if (message!.name === "add") accepted++; });
    let sent = 0;
    for (let step = 0; step < 30; step++) {
      const page = pages[random(3)]!;
      const action = random(12);
      if (action < 4) { sent++; page.send("add", { id: `${run}-${step}`, text: "x" }); }
      else if (action === 4) page.send("reverse");
      else if (action === 5 && page.state().length > 0) page.send("remove", page.state()[random(page.state().length)]!.id);
      else if (action < 8) await page.deliverUp(1 + random(3));
      else if (action < 11) await page.deliverDown(1 + random(3));
      else page.lose();
      await Promise.resolve();
    }
    await Bun.sleep(0);
    await sync(...pages);
    for (const page of pages) expect(page.state()).toEqual(running(server).state() as Row[]);
    // Every added row has an id of its own, so each must be accepted exactly once.
    expect(accepted).toBe(sent);
  }
  warn.mockRestore();
}, 60_000);

test("a page cannot get the state of a feature that stays on the server", () => {
  const Private = runOn.server(defineFeature("private").state("secret"));
  const errors: unknown[] = [];
  const posted: unknown[] = [];
  const host = new FeatureHost(new FeatureStore(new Map([["private", Private]])), message => posted.push(message), error => errors.push(error));
  host.receive({ kind: "follow", feature: "private", submitted: [] });
  expect(posted).toEqual([]);
  expect(errors).toHaveLength(1);
});
