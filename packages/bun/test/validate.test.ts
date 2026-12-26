import { expect, test } from "bun:test";
import { readFrame, readHello } from "../src/validate.ts";

const event = { node: 2, number: 1, event: { type: "click", button: 0 } };
const frame = (message: unknown, number: unknown = 1) => JSON.stringify({ number, message });

test("lets well-formed messages through and drops unknown fields", () => {
  const extra = { ...event, event: { ...event.event, surprise: true } };
  expect(readFrame(frame({ kind: "event", view: 1, message: extra }))).toEqual({
    number: 1,
    message: { kind: "event", view: 1, message: event },
  });
  expect(readHello('{"session":null,"received":0}')).toEqual({ session: null, received: 0 });
});

test("rejects everything else", () => {
  const bad = [
    "null", "[]", "{}", "not json",
    frame({ kind: "launch" }),
    frame({ kind: "start", view: -1, feature: "a" }),
    frame({ kind: "start", view: 1, feature: 5 }),
    frame({ kind: "start", view: 1, feature: "a" }, "1"),
    frame({ kind: "deliver", call: 1, feature: "a", sender: { kind: "person" }, messages: [] }),
    frame({ kind: "deliver", call: 1, feature: "a", sender: { kind: "person" }, messages: [{ name: 1 }] }),
    frame({ kind: "deliver", call: 1, feature: "a", messages: [{ name: "x" }] }),
    frame({ kind: "deliver", call: 1, feature: "a", sender: { kind: "admin" }, messages: [{ name: "x" }] }),
    frame({ kind: "answer", question: 1, answer: "yes" }),
    frame({ kind: "outcome", call: 1, outcome: { status: "great" } }),
    frame({ kind: "event", view: 1, message: { ...event, event: { type: "input", value: {} } } }),
  ];
  for (const text of bad) expect(() => readFrame(text)).toThrow();
});

test("passes on what a custom element reports", () => {
  const custom = { ...event, event: { type: "valuechange", detail: { value: ["a"] } } };
  expect(readFrame(frame({ kind: "event", view: 1, message: custom }))).toEqual({
    number: 1,
    message: { kind: "event", view: 1, message: custom },
  });
});
