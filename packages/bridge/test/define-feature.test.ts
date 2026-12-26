import { expect, test } from "bun:test";
import { createState } from "@harpy/reactive";
import { z } from "zod";
import { defineFeature, Refused, runOn } from "../src/index.ts";
import { FeatureStore } from "../src/feature-store.ts";

const person = { kind: "person", user: null } as const;
const Item = z.object({ id: z.string(), name: z.string() });

test("each step returns a new feature and leaves the old one as it is", () => {
  const empty = defineFeature("list").state([] as readonly string[]);
  const one = empty.action("clear", "Clear", () => []);
  const other = empty.action("reset", "Reset", () => []);
  expect([empty, one, other].map(feature => Object.keys(feature.create().actions!))).toEqual([[], ["clear"], ["reset"]]);
  const placed = runOn.server(one);
  expect([one.place, placed.place, placed.name]).toEqual(["background", "server", "list"]);
});

test("saying the same thing twice is an error instead of losing one", () => {
  const list = defineFeature("list").schema(Item).after("add", () => {});
  expect(() => list.action("add", "Add", items => items)).toThrow('"list" already has an action "add"');
  expect(() => list.after("add", () => {})).toThrow('"list" already does something after "add"');
  expect(list.action("toString", "A name that objects have", items => items).create().actions).toHaveProperty("toString");
});

test("a rule holds for every change of any state", async () => {
  const Count = defineFeature("count")
    .state(1)
    .validate(count => { if (count > 2) throw new Refused("Too many"); })
    .action("add", "Add one", count => count + 1);
  const count = await new FeatureStore(new Map([["count", Count]])).open("count", null);
  const add = () => count.perform(person, [{ name: "add", payload: undefined }], {
    sendFor: () => async () => ({ status: "done" }),
    ask: async () => "denied",
  });
  expect(await add()).toEqual({ status: "done" });
  expect(await add()).toEqual({ status: "refused", reason: "Too many", message: 0 });
  expect(count.state()).toBe(2);
});

test("a feature sends its own messages by name, on behalf of the sender", async () => {
  const sent: unknown[] = [];
  const Basket = defineFeature("basket")
    .action("clear", "Clear")
    .action("order", "Order")
    .after("order", async (_, { send }) => void (await send("clear")));
  const basket = await new FeatureStore(new Map([["basket", Basket]])).open("basket", null);
  await basket.perform(person, [{ name: "order", payload: undefined }], {
    sendFor: sender => async (feature, name, ..._) => (sent.push([sender, feature.name, name]), { status: "done" }),
    ask: async () => "denied",
  });
  expect(sent).toEqual([[person, "basket", "clear"]]);
});

test("the compiler knows the state and the messages from the steps before", () => {
  const neverRun = () => {
    const tasks = defineFeature("tasks").schema(Item);
    // @ts-expect-error a list of items has its state already
    tasks.state([]);
    // @ts-expect-error a feature with a state is no list of items
    defineFeature("tasks").state(1).schema(Item);
    // @ts-expect-error no such message
    tasks.after("nope", () => {});
    // @ts-expect-error no such field
    tasks.action("sort", "Sort", items => items.toSorted((a, b) => a.age - b.age));
    // @ts-expect-error not the state
    tasks.action("count", "Count", items => items.length);
    // @ts-expect-error not in the schema
    tasks.action("rename", { description: "Rename", inputSchema: Item }, (items, { title }) => items);
    // @ts-expect-error a new message needs a description
    tasks.action("other", { agents: "never" });
    tasks.action("clear", "Clear", () => []).render(({ send, state }) => {
      void send("clear");
      void send("remove", { id: "a" });
      // @ts-expect-error no such message
      void send("nope");
      return createState(state()[0]!.name);
    });
  };
  expect(neverRun).toBeFunction();
});
