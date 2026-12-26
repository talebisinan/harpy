import { expect, test } from "bun:test";
import { For } from "@harpy/jsx";
import { readPatches, type HostMessage, type NamedMessage, type Outcome, type PatchHandler, type Sender, type TemplateNode } from "@harpy/protocol";
import * as v from "valibot";
import { defineFeature, Refused, runOn, send, type FeatureDefinition } from "../src/index.ts";
import { FeatureHost } from "../src/host.ts";
import { FeatureStore } from "../src/feature-store.ts";

const Item = v.object({ id: v.string(), name: v.pipe(v.string(), v.nonEmpty("A name is needed")) });
type Item = v.InferOutput<typeof Item>;

function addOnce(items: readonly Item[], item: Item): readonly Item[] {
  if (items.some(({ id }) => id === item.id)) throw new Refused(`${item.name} is already there`);
  return [...items, item];
}

const Basket = defineFeature("basket")
  .state([] as readonly Item[])
  .action("addItem", { description: "Add an item", inputSchema: Item }, addOnce)
  .action("clear", "Remove every item", () => [])
  .render(({ state, send }) => (
    <ul>
      <For each={state} key={item => item.id}>{item => <li>{() => item().name}</li>}</For>
      <button onClick={() => send("addItem", { id: "milk", name: "Milk" })}>Add milk</button>
    </ul>
  ));

function start(feature: FeatureDefinition<any>) {
  const posted: HostMessage[] = [];
  const errors: string[] = [];
  const host = new FeatureHost(
    new FeatureStore(new Map([[feature.name, feature]])),
    message => posted.push(message),
    error => errors.push((error as Error).message),
  );
  host.receive({ kind: "start", view: 1, feature: feature.name, url: "http://localhost/" });
  /** The names and arguments of patches since the last call. */
  const patches = () => {
    const calls: unknown[][] = [];
    const handler = new Proxy({} as PatchHandler, {
      get: (_, name) => (...args: unknown[]) => calls.push([name, ...args]),
    });
    for (const message of posted.splice(0)) if (message.kind === "commit") readPatches(message.batch, handler);
    return calls;
  };
  const deliverFrom = async (sender: Sender, ...messages: NamedMessage[]): Promise<Outcome> => {
    host.receive({ kind: "deliver", call: 1, feature: feature.name, sender, messages });
    await Bun.sleep(0);
    return posted.findLast(message => message.kind === "outcome")!.outcome;
  };
  const deliverAll = (...messages: NamedMessage[]) => deliverFrom({ kind: "person", user: null }, ...messages);
  const deliver = (name: string, payload?: unknown) => deliverAll({ name, payload });
  return { host, posted, errors, patches, deliver, deliverAll, deliverFrom };
}

const texts = (patches: unknown[][]) => patches.filter(([name]) => name === "setText").map(([, , text]) => text);

/** The node of the first copy that listens for `type`. */
function nodeWithEvent(patches: unknown[][], type: string): number {
  const slotIn = (node: TemplateNode): number | null => {
    if ("text" in node) return null;
    if (node.events.includes(type)) return node.slot;
    return node.children.map(slotIn).find(slot => slot !== null) ?? null;
  };
  for (const [name, template, root] of patches) {
    const slot = name === "defineTemplate" ? slotIn(root as TemplateNode) : null;
    if (slot === null) continue;
    const [, copy] = patches.find(([name, , used]) => name === "createCopy" && used === template)!;
    return (copy as number) + slot;
  }
  throw new Error(`Nothing listens for ${type}`);
}

test("a message from outside and a click change state the same way", async () => {
  const { host, patches, deliver, errors } = start(Basket);
  const node = nodeWithEvent(patches(), "click");
  await deliver("addItem", { id: "tea", name: "Tea" });
  expect(texts(patches())).toEqual(["Tea"]);
  host.receive({ kind: "event", view: 1, message: { node, number: 1, event: { type: "click" } } });
  expect(texts(patches())).toEqual(["Milk"]);
  await deliver("clear");
  expect(patches().map(([name]) => name)).toEqual(["remove", "remove"]);
  expect(errors).toEqual([]);
});

test("messages that do not fit are refused with a reason and change nothing", async () => {
  const { patches, deliver, errors } = start(Basket);
  patches();
  const reasonFor = async (...message: Parameters<typeof deliver>) => {
    const outcome = await deliver(...message);
    return outcome.status === "refused" ? outcome.reason : outcome.status;
  };
  expect(await reasonFor("addItem", { id: "x", name: "" })).toBe("A name is needed");
  expect(await reasonFor("addItem")).toContain("Expected Object");
  expect(await reasonFor("clear", "surprise")).toBe("This message has no payload");
  expect(await reasonFor("toString")).toBe('There is no message "toString"');
  expect(patches()).toEqual([]);
  expect(errors).toEqual([]);
});

test("messages sent together all apply or none does", async () => {
  const { patches, deliverAll } = start(Basket);
  patches();
  const add = (id: string) => ({ name: "addItem", payload: { id, name: id } });
  expect(await deliverAll(add("a"), add("b"), add("a"))).toEqual({
    status: "refused", reason: "a is already there", message: 2,
  });
  expect(patches()).toEqual([]);
  expect(await deliverAll(add("a"), add("b"))).toEqual({ status: "done" });
  expect(texts(patches())).toEqual(["a", "b"]);
});

test("a broken feature reports the details here and keeps them from the sender", async () => {
  const Broken = defineFeature("broken")
    .action("go", "Break")
    .after("go", () => { throw new Error("password is 1234"); });
  const { deliver, errors } = start(Broken);
  expect(JSON.stringify(await deliver("go"))).not.toContain("1234");
  expect(errors).toEqual(["password is 1234"]);
});

test("a message can change state and then act, also on another feature", async () => {
  const log: string[] = [];
  const Order = defineFeature("order")
    .state(0)
    .action("place", "Place the order", count => count + 1)
    .after("place", (_, { send }) => {
      log.push("placed");
      send(Basket, "clear");
    })
    .render(({ state }) => state);
  const { deliver, posted, errors } = start(Order);
  await deliver("place");
  expect(log).toEqual(["placed"]);
  expect(posted).toContainEqual({
    kind: "send", call: 1, feature: "basket", sender: { kind: "person", user: null }, messages: [{ name: "clear", payload: undefined }],
  });
  expect(posted.findLast(message => message.kind === "commit")).toMatchObject({ batch: { text: "1" } });
  expect(await deliver("place")).toEqual({ status: "done" });
  expect(errors).toEqual([]);
});

test("payloads are checked by the compiler too", () => {
  const Counter = defineFeature("counter").action("reset", "Start again").after("reset", () => {});
  const neverRun = () => {
    send(Basket, "addItem", { id: "a", name: "b" });
    send(Basket, "clear");
    send(Counter, "reset");
    send(runOn.server(Basket), "clear");
    // @ts-expect-error payload where none belongs
    send(Basket, "clear", 1);
    // @ts-expect-error wrong payload
    send(Basket, "addItem", { id: 1, name: "b" });
    // @ts-expect-error missing payload
    send(Basket, "addItem");
    // @ts-expect-error unknown message
    send(Basket, "removeItem", { id: "a" });
  };
  expect(neverRun).toBeFunction();
});
