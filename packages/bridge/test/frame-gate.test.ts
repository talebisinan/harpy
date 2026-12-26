import { expect, test } from "bun:test";
import { FrameGate } from "../src/frame-gate.ts";

test("holds a group until everything has arrived, in order, and nothing else", () => {
  const gate = new FrameGate();
  const shown: string[] = [];
  const show = (feature: string, update: string) => gate.pass(feature, () => shown.push(update));
  gate.expect("g", "a");
  gate.expect("g", "b");
  show("a", "a1");
  show("other", "o1");
  gate.arrive("g");
  show("b", "b1");
  show("a", "a2");
  expect(shown).toEqual(["o1"]);
  gate.arrive("g");
  expect(shown).toEqual(["o1", "a1", "b1", "a2"]);
  show("a", "a3");
  expect(shown.at(-1)).toBe("a3");
});

test("gives up at the deadline and ignores what comes later", async () => {
  const gate = new FrameGate(10);
  const shown: string[] = [];
  gate.expect("g", "a");
  gate.expect("g", "b");
  gate.pass("a", () => shown.push("a1"));
  await Bun.sleep(30);
  expect(shown).toEqual(["a1"]);
  gate.arrive("g");
  gate.pass("b", () => shown.push("b1"));
  expect(shown).toEqual(["a1", "b1"]);
});

test("overlapping groups with random timing never show a part of one, and keep each feature in order", async () => {
  let seed = 5;
  const random = (below: number) => (seed = (seed * 16807) % 2147483647) % below;
  for (let run = 0; run < 500; run++) {
    const gate = new FrameGate(60_000);
    const shown: { group: number; feature: string }[] = [];
    const sizes: number[] = [];
    // One line per feature, each delivering in order but at its own speed.
    const lines = new Map<string, (() => void)[]>([["a", []], ["b", []], ["c", []]]);
    const groups = 4;
    for (let group = 0; group < groups; group++) {
      const members = [...lines.keys()].filter(() => random(3) > 0);
      for (const feature of members) {
        gate.expect(`${group}`, feature);
        lines.get(feature)!.push(() => {
          gate.pass(feature, () => shown.push({ group, feature }));
          gate.arrive(`${group}`);
        });
      }
      sizes[group] = members.length;
    }
    while ([...lines.values()].some(line => line.length > 0)) {
      const waiting = [...lines.values()].filter(line => line.length > 0);
      waiting[random(waiting.length)]!.shift()!();
      for (let group = 0; group < groups; group++) {
        const count = shown.filter(update => update.group === group).length;
        expect([0, sizes[group]]).toContain(count);
      }
    }
    for (const feature of lines.keys()) {
      const order = shown.filter(update => update.feature === feature).map(({ group }) => group);
      expect(order).toEqual([...order].sort());
    }
  }
});
