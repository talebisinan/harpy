import { expect, test } from "bun:test";
import { NO_NODE, type NodeId } from "@harpy/protocol";
import { KeyedList, type Row } from "../src/keyed-list.ts";

const END: NodeId = 1;

/** A list whose nodes live in an array. Rows with a key divisible by 5 have no node, those divisible by 7 have two. */
function createList() {
  const nodes: NodeId[] = [END];
  let nextId = 2;
  let moves = 0;
  const place = (row: Row, before: NodeId) => nodes.splice(nodes.indexOf(before), 0, ...(row.spans as NodeId[]));
  const list = new KeyedList(
    (item: { key: number }) => item.key,
    {
      create: (row, before) => {
        const key = row.key as number;
        row.spans = Array.from({ length: key % 5 === 0 ? 0 : key % 7 === 0 ? 2 : 1 }, () => nextId++);
        expect(before).not.toBe(NO_NODE);
        place(row, before);
      },
      move: (row, before) => {
        moves++;
        for (const id of row.spans as NodeId[]) nodes.splice(nodes.indexOf(id), 1);
        place(row, before);
      },
      remove: rows => rows.forEach(row => (row.spans as NodeId[]).forEach(id => nodes.splice(nodes.indexOf(id), 1))),
    },
    END,
    false,
  );
  const update = (keys: readonly number[]) => {
    moves = 0;
    list.update(keys.map(key => ({ key })));
    return moves;
  };
  return { list, nodes, update };
}

test("random changes keep the order, the row of each key and its position", () => {
  let seed = 3;
  const random = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit;
  const { list, nodes, update } = createList();
  let keys: number[] = [];
  let known = new Map<unknown, Row>();
  for (let round = 0; round < 3000; round++) {
    const at = random(keys.length + 1);
    const other = random(keys.length + 1);
    const kind = random(6);
    if (kind === 0) keys = keys.toSpliced(at, random(4));
    else if (kind === 1) keys = keys.toSpliced(at, 0, ...[random(40), random(40)].filter((k, i, all) => !keys.includes(k) && all.indexOf(k) === i));
    else if (kind === 2 && at < keys.length && other < keys.length) keys = keys.with(at, keys[other]!).with(other, keys[at]!);
    else if (kind === 3) keys = keys.toReversed();
    else if (kind === 4 && at < keys.length) keys = [...keys.toSpliced(at, 1), keys[at]!];
    else if (random(20) === 0) keys = [];
    update(keys);

    const rows = list.spans as Row[];
    expect(rows.map(row => row.key)).toEqual(keys);
    expect(nodes).toEqual([...rows.flatMap(row => row.spans as NodeId[]), END]);
    expect(rows.map(row => row.readIndex())).toEqual(keys.map((_, i) => i));
    for (const row of rows) if (known.has(row.key)) expect(known.get(row.key)).toBe(row);
    known = new Map(rows.map(row => [row.key, row]));
  }
});

test("moves only the rows that have to move", () => {
  const { update } = createList();
  update([1, 2, 3, 4, 6, 8, 9, 11]);
  expect(update([1, 9, 3, 4, 6, 8, 2, 11])).toBe(2);
  expect(update([11, 1, 9, 3, 4, 6, 8, 2])).toBe(1);
});

test("refuses a key that appears twice, wherever it is", () => {
  const { update } = createList();
  update([1, 2, 3, 4]);
  for (const keys of [[1, 1, 2, 3, 4], [1, 2, 3, 4, 4], [1, 2, 9, 9, 4], [1, 9, 2, 3, 1], [1, 3, 3, 4]]) {
    expect(() => update(keys)).toThrow("unique key");
  }
});

test("works out the key of a new item once, and finds a second one before anything changes", () => {
  const asked: number[] = [];
  const changes: string[] = [];
  const list = new KeyedList(
    (item: number) => (asked.push(item), item),
    {
      create: ({ key }) => changes.push(`+${key}`),
      move: ({ key }) => changes.push(`~${key}`),
      remove: (rows, areAll) => changes.push(`-${rows.map(({ key }) => key)}${areAll ? " all" : ""}`),
    },
    END,
    false,
  );
  list.update([1, 2]);
  list.update([1, 2, 3, 4]);
  expect(asked.splice(0)).toEqual([1, 2, 3, 4]);
  expect(() => list.update([1, 2, 3, 4, 5, 1])).toThrow("unique key");
  expect(changes.splice(0)).toEqual(["+1", "+2", "+3", "+4"]);
  list.update([1, 4]);
  list.update([7, 8]);
  list.update([]);
  expect(changes).toEqual(["-2,3", "-1,4 all", "+7", "+8", "-7,8 all"]);
});

/** How many of the objects are still there after collecting garbage. */
async function countAlive(refs: readonly WeakRef<object>[]): Promise<number> {
  // What a WeakRef points at stays until the current job ends.
  await Bun.sleep(0);
  Bun.gc(true);
  return refs.filter(ref => ref.deref() !== undefined).length;
}

test("an emptied list keeps one row, until it has rows again or is disposed", async () => {
  // Many lists, so that a row or two found by chance on the stack does not matter.
  const made: WeakRef<Row>[] = [];
  const lists = Array.from({ length: 50 }, () => new KeyedList(
    (n: number) => n,
    { create: row => void made.push(new WeakRef(row)), move: () => {}, remove: () => {} },
    END,
    false,
  ));
  const updateAll = (values: number[]) => lists.forEach(list => list.update(values));
  updateAll([1, 2, 3]);
  updateAll([]);
  updateAll([]);
  const kept = await countAlive(made);
  expect(kept).toBeGreaterThan(40);
  expect(kept).toBeLessThan(60);

  const before = made.splice(0);
  updateAll([4]);
  expect(await countAlive(before)).toBeLessThan(10);

  updateAll([]);
  lists.forEach(list => list.dispose());
  expect(await countAlive(made)).toBeLessThan(10);
  expect(lists).toHaveLength(50);
});
