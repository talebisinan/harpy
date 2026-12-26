import { expect, spyOn, test } from "bun:test";
import type { AgentGuide, HostMessage, NamedMessage, Outcome, Sender } from "@harpy/protocol";
import * as v from "valibot";
import { z } from "zod";
import { toolsFor } from "../src/agent-tools.ts";
import { FeatureHost } from "../src/host.ts";
import { FeatureStore } from "../src/feature-store.ts";
import { defineFeature, Refused } from "../src/index.ts";

const agent: Sender = { kind: "agent", name: "Shopper", user: null };
const person: Sender = { kind: "person", user: null };

const senders: Sender[] = [];
const Stock = defineFeature("stock")
  .describe("What is in stock.")
  .state({ amount: 5, supplierPrice: 3 })
  .read(({ amount }) => ({ amount }))
  .action("take", { description: "Take some out", inputSchema: z.number().int().positive() }, (stock, count) => {
    if (count > stock.amount) throw new Refused(`Only ${stock.amount} left`);
    return { ...stock, amount: stock.amount - count };
  })
  .after("take", (_, { sender }) => void senders.push(sender))
  .action("empty", { description: "Take everything", agents: "askFirst" }, stock => ({ ...stock, amount: 0 }))
  .action("recount", { description: "Correct the count", inputSchema: z.object({ amount: z.number() }), agents: "never" }, (stock, { amount }) => ({ ...stock, amount }));

function start(feature = Stock) {
  const posted: HostMessage[] = [];
  const host = new FeatureHost(new FeatureStore(new Map([[feature.name, feature]])), message => posted.push(message), error => { throw error; });
  const last = <Kind extends HostMessage["kind"]>(kind: Kind) =>
    posted.findLast(message => message.kind === kind) as Extract<HostMessage, { kind: Kind }> | undefined;
  let call = 0;
  const deliver = async (sender: Sender, ...messages: NamedMessage[]): Promise<Outcome | undefined> => {
    host.receive({ kind: "deliver", call: ++call, feature: feature.name, sender, messages });
    await Bun.sleep(0);
    const outcome = last("outcome");
    return outcome?.call === call ? outcome.outcome : undefined;
  };
  const answer = async (answer: "allowed" | "denied") => {
    host.receive({ kind: "answer", question: last("ask")!.question, answer });
    await Bun.sleep(0);
    return last("outcome")!.outcome;
  };
  const read = async () => {
    host.receive({ kind: "read", call: 1, feature: feature.name });
    await Bun.sleep(0);
    return JSON.parse(last("reading")!.json);
  };
  const guide = (): AgentGuide => {
    host.receive({ kind: "describe", call: 1, feature: feature.name });
    return last("described")!.guide;
  };
  return { host, deliver, answer, read, guide, last };
}

const take = (payload: number) => ({ name: "take", payload });
const empty = { name: "empty", payload: undefined };

test("agents and people use the same messages, and a feature knows who sent one", async () => {
  const { deliver, read } = start();
  senders.length = 0;
  expect(await deliver(agent, take(1))).toEqual({ status: "done" });
  expect(await deliver(person, take(1))).toEqual({ status: "done" });
  expect(senders).toEqual([agent, person]);
  // Only what the feature lets agents read, without the supplier's price.
  expect(await read()).toEqual({ amount: 3 });
});

test("a message marked askFirst waits for a person, but only when an agent sends it", async () => {
  const { deliver, answer, read, last } = start();
  expect(await deliver(agent, take(1), empty)).toBeUndefined();
  expect(last("ask")!.request).toEqual({
    feature: "stock", agent: "Shopper",
    actions: [{ description: "Take some out", payload: 1 }, { description: "Take everything", payload: undefined }],
  });
  expect(await read()).toEqual({ amount: 5 });
  expect(await answer("denied")).toEqual({ status: "refused", reason: "A person did not allow this", message: 0 });
  expect(await read()).toEqual({ amount: 5 });
  await deliver(agent, empty);
  expect(await answer("allowed")).toEqual({ status: "done" });
  expect(await read()).toEqual({ amount: 0 });
  expect(await deliver(person, empty)).toEqual({ status: "done" });
});

test("rules are checked before a person is asked, and again after the answer", async () => {
  const { deliver, answer, last } = start();
  expect(await deliver(agent, take(6), empty)).toEqual({ status: "refused", reason: "Only 5 left", message: 0 });
  expect(last("ask")).toBeUndefined();
  await deliver(agent, take(5), empty);
  await deliver(person, take(1));
  expect(await answer("allowed")).toEqual({ status: "refused", reason: "Only 4 left", message: 0 });
});

test("a view that closes counts as no answer", async () => {
  const { host, deliver, last } = start();
  await deliver(agent, empty);
  host.dispose();
  await Bun.sleep(0);
  expect(last("outcome")!.outcome).toMatchObject({ status: "refused", reason: "No person was there to allow this" });
});

test("agents cannot send or see a message meant for people only", async () => {
  const { deliver, guide } = start();
  expect(await deliver(agent, { name: "recount", payload: { amount: 9 } })).toMatchObject({ status: "refused" });
  expect(guide().messages.map(({ name }) => name)).toEqual(["take", "empty"]);
});

test("tools describe payloads, wrap plain values, and return the new state", async () => {
  const { guide, deliver, read } = start();
  const tools = toolsFor("stock", guide(), {
    read: async () => JSON.stringify(await read()),
    send: async message => (await deliver(agent, message))!,
  });
  expect(tools.map(({ name }) => name)).toEqual(["read_stock", "stock_take", "stock_empty"]);
  expect(tools[1]!.input).toMatchObject({ type: "object", properties: { payload: { type: "integer" } } });
  expect(JSON.parse((await tools[1]!.call({ payload: 2 })).json)).toEqual({ status: "done", state: { amount: 3 } });
  const refused = await tools[1]!.call({ payload: 9 });
  expect(refused.ok).toBe(false);
  expect(JSON.parse(refused.json)).toEqual({ status: "refused", reason: "Only 3 left" });
});

test("a schema that cannot be described is left out, with a warning", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {});
  const Plain = defineFeature("plain")
    .action("rename", { description: "Rename", inputSchema: v.object({ name: v.string() }) })
    .after("rename", () => {});
  expect(start(Plain as unknown as typeof Stock).guide().messages).toEqual([]);
  expect(warn.mock.calls[0]![0]).toContain("toStandardJsonSchema");
  warn.mockRestore();
});

test("the outcome waits for slow work and carries its refusal", async () => {
  const Slow = defineFeature("slow")
    .action("go", "Go")
    .after("go", async () => { await Bun.sleep(5); throw new Refused("Sold out"); });
  const { deliver, last } = start(Slow as unknown as typeof Stock);
  expect(await deliver(agent, { name: "go", payload: undefined })).toBeUndefined();
  await Bun.sleep(15);
  expect(last("outcome")!.outcome).toEqual({ status: "refused", reason: "Sold out", message: 0 });
});
