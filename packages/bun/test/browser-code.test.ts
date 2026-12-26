import { expect, test } from "bun:test";
import { toBrowserCode } from "../src/browser-code.ts";

const cut = (source: string) => toBrowserCode("/app/x.feature.tsx", source);
const feature = (steps: string) => `export const A = runOn.both(defineFeature("a")${steps});`;

test("keeps what the browser uses and cuts what only the server uses", () => {
  const code = cut(`
    import { Database } from "bun:sqlite";
    import { defineFeature, runOn } from "@harpy/harpy";
    import { sendMail } from "./mail.ts";
    import { limit } from "./rules.ts";
    const key = "secret-1";
    const db = new Database("x");
    db.run("CREATE TABLE a");
    const load = () => db.query("SELECT").all();
    const add = (items, item) => check(items, item);
    function check(items, item) { return items.length < limit ? [...items, item] : items; }
    ${feature(`
      .state(load())
      .action("add", { description: "Add" }, add)
      .after("add", ({ id }) => { db.run(key, id); sendMail(); })
      .action("clear", "Clear", () => [])
      .after("clear", () => sendMail(key))
      .render(({ state }) => <p>{state}</p>)
    `)}`);
  for (const gone of ["Database", "secret-1", "SELECT", "CREATE", "mail", "db."]) expect(code).not.toContain(gone);
  for (const kept of ["const add", "function check", "limit", "defineFeature", ".state(undefined)", '"Clear", () => []', "<p>"]) {
    expect(code).toContain(kept);
  }
});

test("connections are opened on the server only, so their addresses stay there", () => {
  const code = cut(`
    import { token } from "./secrets.ts";
    ${feature(`
      .webSocket(() => "wss://example.com/?token=" + token, (data, { send }) => send("add", data))
      .eventSource("https://example.com/news", { onMessage: () => {} })
      .render(() => <p>hi</p>)
    `)}`);
  for (const gone of ["token", "example.com", "webSocket", "eventSource"]) expect(code).not.toContain(gone);
  expect(code).toContain("<p>");
});

test("a property that shares its name with a server value does not bring it along", () => {
  const code = cut(`const secret = "s3"; ${feature(".render(({ state }) => <p>{state().secret}</p>)")}`);
  expect(code).not.toContain("s3");
});

test("refuses what it cannot keep apart", () => {
  for (const steps of ['.action("go", about)', '.action("go", { ...about })', '.action("go", { ["authorize"]: isAdmin })', '["after"]("go", save)']) {
    expect(() => cut(feature(steps))).toThrow("plain object");
  }
  expect(() => cut(`import { Database } from "bun:sqlite"; ${feature(".render(() => new Database())")}`)).toThrow("only works on the server");
  expect(() => cut(`const shared = createState(1); ${feature(".render(() => shared)")}`)).toThrow("Put it in the `state`");
});

test("rules about users stay on the server", () => {
  const code = cut(`
    import { isAdmin } from "./admins.ts";
    ${feature(`
      .authorize(user => isAdmin(user))
      .action("go", { description: "Go", authorize(user) { return isAdmin(user); } }, n => n)
      .action("stay", { description: "Stay", "authorize": isAdmin })
    `)}`);
  expect(code).not.toContain("dmin");
  expect(new Bun.Transpiler({ loader: "tsx" }).transformSync(code)).toContain("stay");
});

test("cuts the repository of a list, in every feature of the file", () => {
  const code = cut(`
    import { defineFeature, runOn } from "@harpy/harpy";
    import { db } from "./db.ts";
    import { Task } from "./task.ts";
    export const Tasks = runOn.both(defineFeature("tasks")
        .schema(Task)
        .repository(user => db.tasksOf(user.id))
        .validate(tasks => check(tasks))
        .action("remove", { authorize: user => db.may(user) })),
      Others = runOn.both(defineFeature("others").after("add", () => db.save()));
    function check(tasks) {}`);
  for (const kept of ["schema(Task)", "./task.ts", "function check", '"others"']) expect(code).toContain(kept);
  expect(code).not.toContain("db");
});
