import { expect, test } from "bun:test";
import { longestIncreasingPositions } from "../src/sequence.ts";

const keptValues = (values: number[]) =>
  [...longestIncreasingPositions(values)].sort((a, b) => a - b).map(position => values[position]!);

test("keeps as many rows in place as possible", () => {
  expect(keptValues([])).toEqual([]);
  expect(keptValues([0, 1, 2])).toEqual([0, 1, 2]);
  expect(keptValues([2, 1, 0])).toHaveLength(1);
  expect(keptValues([3, 0, 1, 2])).toEqual([0, 1, 2]);
  expect(keptValues([-1, 0, -1, 1])).toEqual([0, 1]);
});
