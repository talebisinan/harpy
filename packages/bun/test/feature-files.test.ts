import { expect, test } from "bun:test";
import { readFeatureFile } from "../src/feature-files.ts";

const read = (source: string) => readFeatureFile("/app/x.feature.tsx", source);

test("finds features and places in every form", () => {
  expect(read('export const A = defineFeature("a");').features).toEqual([
    { exportName: "A", name: "a", place: "background", steps: [] },
  ]);
  expect(read('export const A = runOn.server(defineFeature("a"));').place).toBe("server");
  expect(read('export const Drag = runOn.page(defineFeature("drag").state(0).render(({ state }) => state));').features).toEqual([
    { exportName: "Drag", name: "drag", place: "page", steps: ["state", "render"] },
  ]);
  expect(read('export const A = runOn.both(defineFeature("a").describe("A").schema(Task).render(View));').features[0]!.steps).toEqual(["describe", "schema", "render"]);
  expect(read('export const Cart = defineFeature("cart").render(View);\nexport interface Line { id: number }').place).toBe("background");
});

test("explains what it cannot support", () => {
  expect(() => read("export const limit = 5;")).toThrow("may only export features");
  expect(() => read("export default 1;")).toThrow("may only export features");
  expect(() => read("export class A {}")).toThrow("may only export features");
  expect(() => read("export const A = base.render(View);")).toThrow("may only export features");
  expect(() => read('export const A = defineFeature(name);')).toThrow("may only export features");
  expect(() => read('export const A = runOn.moon(defineFeature("a"));')).toThrow("runOn.moon is not a place");
  expect(() => read('export const A = runOn.server(defineFeature("a")), B = defineFeature("b");')).toThrow("mixes places");
});

test("programs can only connect to the server", () => {
  expect(() => read('export const A = defineFeature("a").acceptWebSocket("/a", () => {});')).toThrow("runOn.server");
});
