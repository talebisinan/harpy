import { expect, test } from "bun:test";
import type { HostMessage, NamedMessage, Outcome, Sender } from "@harpy/protocol";
import { z } from "zod";
import { FeatureHost } from "../src/host.ts";
import { defineFeature, Refused, runOn, type FeatureDefinition } from "../src/index.ts";
import { JournalKeeper, type Entry, type Journal, type Recorded } from "../src/journal.ts";
import { FeatureStore } from "../src/feature-store.ts";

const PERSON: Sender = { kind: "person", user: null };

/** A journal for several servers in one process. It answers late and in any order, as a database does. */
class MemoryJournal implements Journal {
  readonly states = new Map<string, Recorded>();
  readonly entries = new Map<string, Entry[]>();
  readonly #watchers: ((name: string) => void)[] = [];
  isDown = false;

  async #wait(): Promise<void> {
    await Bun.sleep(Math.random() * 3);
    if (this.isDown) throw new Error("The database is down");
  }

  async open(name: string, initial: () => Promise<unknown>): Promise<Recorded> {
    await this.#wait();
    if (!this.states.has(name)) {
      const state = await initial();
      if (!this.states.has(name)) this.states.set(name, { position: 0, state: structuredClone(state) });
    }
    return structuredClone(this.states.get(name)!);
  }

  async readAfter(name: string, position: number): Promise<readonly Entry[]> {
    await this.#wait();
    return structuredClone(this.entries.get(name) ?? []).filter(entry => entry.position > position);
  }

  async append(name: string, entry: Entry): Promise<boolean> {
    await this.#wait();
    const entries = this.entries.get(name) ?? [];
    this.entries.set(name, entries);
    if (entries.some(({ position }) => position === entry.position)) return false;
    entries.push(JSON.parse(JSON.stringify(entry)));
    for (const watcher of this.#watchers) setTimeout(() => watcher(name), Math.random() * 5);
    return true;
  }

  async keep(name: string, recorded: Recorded): Promise<void> {
    await this.#wait();
    if (recorded.position > this.states.get(name)!.position) this.states.set(name, structuredClone(recorded));
  }

  async watch(onChange: (name: string) => void): Promise<void> {
    this.#watchers.push(onChange);
  }
}

const ran: string[] = [];
const Seats = runOn.both(defineFeature("seats")
  .authorize(() => true)
  .state([] as readonly string[])
  .action("take", { description: "Take a seat", inputSchema: z.string() }, (seats, name) => {
    if (seats.length >= 250) throw new Refused("Full");
    return [...seats, name];
  })
  .after("take", name => void ran.push(name))
  .action("look", "Look")
  .after("look", () => void ran.push("look")));

function startServer(journal: Journal, feature: FeatureDefinition<any> = Seats) {
  const errors: unknown[] = [];
  const onError = (error: unknown) => void errors.push(error);
  const store = new FeatureStore(new Map([[feature.name, feature]]), { keeper: new JournalKeeper(journal, onError), onError });
  const posted: HostMessage[] = [];
  const host = new FeatureHost(store, message => posted.push(message), onError);
  let calls = 0;
  const outcomeOf = async (find: (message: HostMessage) => Outcome | null): Promise<Outcome> => {
    for (;;) {
      for (const message of posted) if (find(message) !== null) return find(message)!;
      await Bun.sleep(1);
    }
  };
  return {
    errors, posted, host,
    state: async () => (await store.open(feature.name, null)).state(),
    send: (...messages: NamedMessage[]) => {
      const call = ++calls;
      host.receive({ kind: "deliver", call, feature: feature.name, sender: PERSON, messages });
      return outcomeOf(message => (message.kind === "outcome" && message.call === call ? message.outcome : null));
    },
    submit: (id: string, message: NamedMessage) => {
      host.receive({ kind: "submit", feature: feature.name, id, sender: PERSON, messages: [message] });
      return outcomeOf(answer => (answer.kind === "settled" && answer.id === id ? answer.outcome : null));
    },
  };
}

const take = (payload: string): NamedMessage => ({ name: "take", payload });

test("three servers accept messages at once and agree on one order", async () => {
  ran.length = 0;
  const journal = new MemoryJournal();
  const servers = [startServer(journal), startServer(journal), startServer(journal)];
  servers[0]!.host.receive({ kind: "follow", feature: "seats", submitted: [] });
  const outcomes = await Promise.all(Array.from({ length: 300 }, (_, i) => servers[i % 3]!.send(take(`guest ${i}`))));
  // The rule holds across servers.
  expect(outcomes.filter(({ status }) => status === "done")).toHaveLength(250);
  expect(outcomes.filter(outcome => outcome.status === "refused" && outcome.reason === "Full")).toHaveLength(50);
  await Bun.sleep(50);
  const [first, ...others] = await Promise.all(servers.map(server => server.state()));
  expect(new Set(first as string[]).size).toBe(250);
  for (const other of others) expect(other).toEqual(first);
  // Side effects happen once, on the server that accepted the message.
  expect(ran.toSorted()).toEqual((first as string[]).toSorted());
  // A page that follows gets every change in that order, wherever it came from.
  const [snapshot] = servers[0]!.posted.filter(message => message.kind === "snapshot");
  const applied = servers[0]!.posted.filter(message => message.kind === "applied").flatMap(({ messages }) => messages.map(({ payload }) => payload));
  expect([...(snapshot!.state as string[]), ...applied]).toEqual(first as string[]);
  // One that starts later begins with the last kept state.
  expect(journal.states.get("seats")!.position).toBeGreaterThanOrEqual(200);
  expect(await startServer(journal).state()).toEqual(first);
  for (const { errors } of servers) expect(errors).toEqual([]);
}, 20_000);

test("a message sent again to another server is applied once", async () => {
  ran.length = 0;
  const journal = new MemoryJournal();
  const [a, b] = [startServer(journal), startServer(journal)];
  await b.state();
  expect(await a.submit("id-1", take("ann"))).toEqual({ status: "done" });
  expect(await b.submit("id-1", take("ann"))).toEqual({ status: "done" });
  expect(await startServer(journal).submit("id-1", take("ann"))).toEqual({ status: "done" });
  expect(await b.state()).toEqual(["ann"]);
  expect(ran).toEqual(["ann"]);
});

test("without the database nothing changes, and it goes on afterwards", async () => {
  const journal = new MemoryJournal();
  const server = startServer(journal);
  await server.send(take("ann"));
  journal.isDown = true;
  expect((await server.send(take("ben"))).status).toBe("failed");
  expect(await server.state()).toEqual(["ann"]);
  // A message that changes nothing does not need it.
  expect(await server.send({ name: "look", payload: undefined })).toEqual({ status: "done" });
  journal.isDown = false;
  expect(await server.send(take("cid"))).toEqual({ status: "done" });
  expect(await server.state()).toEqual(["ann", "cid"]);
});

test("a state that JSON would change is an error", async () => {
  const Dates = runOn.server(defineFeature("dates").state({ at: new Date(0) }));
  await expect(startServer(new MemoryJournal(), Dates).state()).rejects.toThrow('"dates" has to be plain JSON data');
  const Optional = runOn.server(defineFeature("optional").state({ at: undefined, zero: -0 }));
  expect(await startServer(new MemoryJournal(), Optional).state()).toBeDefined();
});
