import { expect, test } from "bun:test";
import type { NamedMessage, Outcome, Sender, User } from "@harpy/protocol";
import { z } from "zod";
import { defineFeature, Refused, runOn, type FeatureDefinition, type Repository } from "../src/index.ts";
import { FeatureStore } from "../src/feature-store.ts";

const Task = z
  .object({ id: z.string(), title: z.string().min(1), done: z.boolean().default(false), note: z.string().default("") })
  .refine(task => !task.done || task.note !== "", { path: ["note"], message: "Say how" });
type Task = z.infer<typeof Task>;
const task = (id: string, more: Partial<Task> = {}): Task => ({ id, title: id, done: false, note: "", ...more });

class MemoryRepository implements Repository<Task> {
  readonly log: string[] = [];
  loads = 0;
  delay = 0;
  isDown = false;
  constructor(readonly first = task("first")) {}
  async load() {
    this.loads++;
    await Bun.sleep(1);
    if (this.isDown) throw new Error("down");
    return [this.first];
  }
  async save({ id, title }: Task) {
    await Bun.sleep(this.delay);
    if (this.isDown) throw new Error("down");
    this.log.push(`save ${id} ${title}`);
  }
  delete(id: string) {
    this.log.push(`delete ${id}`);
  }
}

const storeOf = (feature: FeatureDefinition<any>) => new FeatureStore(new Map([[feature.name, feature]]));

async function perform(store: FeatureStore, sender: Sender, ...messages: NamedMessage[]): Promise<Outcome> {
  const feature = await store.open(store.names[0]!, sender.user);
  return feature.perform(sender, messages, { sendFor: () => async () => ({ status: "done" }), ask: async () => "denied" });
}
const read = async (store: FeatureStore, user: User | null = null) => JSON.parse(await (await store.open(store.names[0]!, user)).read());
const ids = async (store: FeatureStore, user: User | null = null) => (await read(store, user)).map(({ id }: Task) => id);
const person: Sender = { kind: "person", user: null };
const agent: Sender = { kind: "agent", name: "bot", user: null };
const refused = (reason: string, fields = {}) => ({ status: "refused", reason, message: 0, ...fields }) as Outcome;

test("saves each change in order, before it shows", async () => {
  const repository = new MemoryRepository();
  const store = storeOf(runOn.server(defineFeature("tasks").schema(Task).repository(repository)));
  expect(repository.loads).toBe(0);
  expect(await ids(store)).toEqual(["first"]);
  repository.delay = 10;
  const adding = perform(store, person, { name: "add", payload: { id: "a", title: "A" } });
  const others = [
    perform(store, person, { name: "update", payload: { id: "a", title: "B" } }),
    perform(store, person, { name: "remove", payload: { id: "first" } }),
  ];
  await Bun.sleep(2);
  expect(await ids(store)).toEqual(["first"]);
  expect((await Promise.all([adding, ...others])).map(({ status }) => status)).toEqual(["done", "done", "done"]);
  expect(repository.log).toEqual(["save a A", "save a B", "delete first"]);
  expect(await read(store)).toEqual([task("a", { title: "B" })]);
  expect(repository.loads).toBe(1);
});

test("a change that cannot be saved does not happen, and the next one can", async () => {
  const repository = new MemoryRepository();
  const store = storeOf(runOn.server(defineFeature("tasks").schema(Task).repository(repository)));
  await read(store);
  repository.isDown = true;
  await expect(perform(store, person, { name: "add", payload: task("a") })).rejects.toThrow("down");
  expect(await ids(store)).toEqual(["first"]);
  repository.isDown = false;
  await perform(store, person, { name: "add", payload: task("a") });
  expect(await ids(store)).toEqual(["first", "a"]);
});

test("an update keeps fields that were not sent, and rules about several fields hold", async () => {
  const store = storeOf(defineFeature("tasks").schema(Task));
  await perform(store, person, { name: "add", payload: task("a", { note: "kept" }) });
  expect(await perform(store, person, { name: "update", payload: { id: "a", done: true } })).toEqual({ status: "done" });
  expect(await read(store)).toEqual([task("a", { note: "kept", done: true })]);
  expect(await perform(store, person, { name: "update", payload: { id: "a", note: "" } }))
    .toEqual(refused("Say how", { fieldErrors: { note: "Say how" } }));
  expect(await perform(store, person, { name: "add", payload: task("a") })).toEqual(refused("The id a is taken"));
  expect(await perform(store, person, { name: "update", payload: { id: "b" } })).toEqual(refused("There is no item with the id b"));
  expect(await perform(store, person, { name: "remove", payload: {} })).toEqual(refused("An id is needed", { fieldErrors: { id: "An id is needed" } }));
  expect(await read(store)).toEqual([task("a", { note: "kept", done: true })]);
});

test("a repository for each user keeps their items apart", async () => {
  const repositories = new Map(["ann", "ben"].map(id => [id, new MemoryRepository(task(`of ${id}`))]));
  const store = storeOf(runOn.server(defineFeature("tasks").schema(Task).repository(user => repositories.get(user.id)!)));
  const [ann, ben] = [{ id: "ann" }, { id: "ben" }];
  await perform(store, { kind: "person", user: ann }, { name: "add", payload: task("a") });
  expect([await ids(store, ann), await ids(store, ben)]).toEqual([["of ann", "a"], ["of ben"]]);
  expect([...repositories.values()].map(({ log }) => log)).toEqual([["save a a"], []]);
  expect(() => store.open("tasks", null)).toThrow("authenticate");
});

test("own actions and rules join the ones that are there, and are saved too", async () => {
  const repository = new MemoryRepository();
  const Tasks = runOn.server(defineFeature("tasks")
    .schema(Task)
    .repository(repository)
    .validate(tasks => { if (tasks.length > 3) throw new Refused("Finish something first"); })
    .action("remove", { agents: "always" })
    .action("finishAll", "Finish all", tasks => tasks.map(task => ({ ...task, done: true })))
    .action("removeDone", "Remove what is done", tasks => tasks.filter(({ done }) => !done)));
  const store = storeOf(Tasks);
  for (const id of ["a", "b"]) await perform(store, person, { name: "add", payload: task(id) });
  expect(await perform(store, person, { name: "add", payload: task("c") })).toEqual(refused("Finish something first"));
  expect(await perform(store, agent, { name: "remove", payload: { id: "a" } })).toEqual({ status: "done" });
  await perform(store, person, { name: "finishAll", payload: undefined });
  await perform(store, person, { name: "removeDone", payload: undefined });
  expect(await read(store)).toEqual([]);
  expect(repository.log.slice(2)).toEqual(["delete a", "save first first", "save b b", "delete first", "delete b"]);
});

test("agents learn what each message takes, and need a yes to remove", async () => {
  const store = storeOf(defineFeature("tasks").schema(Task));
  const { messages, reading } = store.describe("tasks", null);
  expect(reading).toEqual({ input: null });
  expect(messages.map(({ name, asksFirst }) => [name, asksFirst])).toEqual([["add", false], ["update", false], ["remove", true]]);
  const [add, update, remove] = messages.map(({ payload }) => payload as any);
  expect(add.required).toEqual(["id", "title"]);
  expect(update.required).toEqual(["id"]);
  expect(update.properties.done).toEqual({ type: "boolean" });
  expect(Object.keys(remove.properties)).toEqual(["id"]);
  await perform(store, agent, { name: "add", payload: task("a") });
  expect(await perform(store, agent, { name: "remove", payload: { id: "a" } })).toEqual(refused("A person did not allow this"));
});

test("a repository that cannot load is tried again", async () => {
  const repository = new MemoryRepository();
  const store = storeOf(runOn.server(defineFeature("tasks").schema(Task).repository(repository)));
  repository.isDown = true;
  await expect(read(store)).rejects.toThrow("down");
  repository.isDown = false;
  expect(await ids(store)).toEqual(["first"]);
});

test("a repository for each user needs a server", () => {
  const store = storeOf(defineFeature("tasks").schema(Task).repository(() => new MemoryRepository()));
  expect(() => store.describe("tasks", null)).toThrow("knows no users");
});
