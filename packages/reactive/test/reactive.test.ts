import { describe, expect, test } from "bun:test";
import { applyUpdates, createState, computed, onCleanup, untracked, Scope, effect, type Owned } from "../src/index.ts";

describe("computed", () => {
  test("computes lazily and caches", () => {
    let runs = 0;
    const count = createState(1);
    const doubled = computed(() => (runs++, count() * 2));
    expect(runs).toBe(0);
    expect([doubled(), doubled()]).toEqual([2, 2]);
    expect(runs).toBe(1);
    count.set(2);
    expect(doubled()).toBe(4);
  });

  test("stops an update when its own result did not change", () => {
    let runs = 0;
    const count = createState(1);
    const isEven = computed(() => count() % 2 === 0);
    effect(() => void (isEven(), runs++));
    count.set(3);
    applyUpdates();
    expect(runs).toBe(1);
  });

  test("forgets inputs it no longer reads", () => {
    let runs = 0;
    const useA = createState(true);
    const a = createState("a");
    const b = createState("b");
    const chosen = computed(() => (runs++, useA() ? a() : b()));
    chosen();
    useA.set(false);
    chosen();
    a.set("a2");
    expect(chosen()).toBe("b");
    expect(runs).toBe(2);
  });

  test("recovers after an error", () => {
    const divisor = createState(0);
    const seen: string[] = [];
    const quotient = computed(() => {
      if (divisor() === 0) throw new Error("division by zero");
      return 10 / divisor();
    });
    effect(() => {
      try {
        seen.push(String(quotient()));
      } catch (error) {
        seen.push((error as Error).message);
      }
    });
    divisor.set(5);
    applyUpdates();
    expect(seen).toEqual(["division by zero", "2"]);
  });

  test("rejects cycles and writes", () => {
    const loop: () => number = computed(() => loop() + 1);
    expect(loop).toThrow("depends on itself");
    const count = createState(0);
    expect(computed(() => count.set(1))).toThrow("must not write");
  });
});

describe("effect", () => {
  test("never sees a mix of old and new values", () => {
    const seen: string[] = [];
    const count = createState(1);
    const plusOne = computed(() => count() + 1);
    const timesTen = computed(() => count() * 10);
    effect(() => void seen.push(`${plusOne()} ${timesTen()}`));
    count.set(2);
    applyUpdates();
    expect(seen).toEqual(["2 10", "3 20"]);
  });

  test("combines several writes into one run in the next microtask", async () => {
    let runs = 0;
    const count = createState(0);
    effect(() => void (count(), runs++));
    count.set(1);
    count.set(2);
    expect(runs).toBe(1);
    await Promise.resolve();
    expect(runs).toBe(2);
  });

  test("ignores values read with untracked", () => {
    let runs = 0;
    const count = createState(0);
    effect(() => void (untracked(count), runs++));
    count.set(1);
    applyUpdates();
    expect(runs).toBe(1);
  });

  test("a failing watcher does not stop the others", () => {
    const count = createState(0);
    let seen = 0;
    effect(() => {
      if (count() === 1) throw new Error("broken");
    });
    effect(() => void (seen = count()));
    count.set(1);
    expect(applyUpdates).toThrow("broken");
    expect(seen).toBe(1);
    count.set(2);
    applyUpdates();
    expect(seen).toBe(2);
  });

  test("reports watchers that never settle, then keeps working", () => {
    const count = createState(0);
    const stop = effect(() => count.set(count() + 1));
    expect(applyUpdates).toThrow("never settle");
    stop();
    const other = createState(0);
    let seen = 0;
    effect(() => void (seen = other()));
    other.set(1);
    applyUpdates();
    expect(seen).toBe(1);
  });
});

test("disposing a scope stops everything created in it", () => {
  const log: string[] = [];
  const count = createState(0);
  const scope = new Scope(null);
  scope.run(() =>
    effect(() => {
      log.push(`run ${count()}`);
      onCleanup(() => log.push("cleanup"));
      effect(() => void log.push(`inner ${count()}`));
    }),
  );
  count.set(1);
  applyUpdates();
  scope.dispose();
  count.set(2);
  applyUpdates();
  expect(log).toEqual(["run 0", "inner 0", "cleanup", "run 1", "inner 1", "cleanup"]);
});

describe("is", () => {
  test("wakes only the readers whose answer changed", () => {
    const selected = createState<number | null>(null);
    const runs = [0, 0, 0];
    const answers: boolean[] = [];
    runs.forEach((_, id) => effect(() => void (answers[id] = selected.is(id), runs[id]!++)));
    selected.set(1);
    applyUpdates();
    expect([runs, answers]).toEqual([[1, 2, 1], [false, true, false]]);
    selected.set(2);
    applyUpdates();
    expect([runs, answers]).toEqual([[1, 3, 2], [false, false, true]]);
  });

  test("follows a custom rule of equality", () => {
    const name = createState("a", (a, b) => a.toLowerCase() === b.toLowerCase());
    let seen = false;
    effect(() => void (seen = name.is("B")));
    name.set("b");
    applyUpdates();
    expect(seen).toBe(true);
  });
});

test("a watcher that writes a state before reading it settles", () => {
  const count = createState(0);
  const log = createState(0);
  effect(() => {
    count();
    log.set(untracked(log) + 1);
    log();
  });
  count.set(1);
  applyUpdates();
  expect(log()).toBe(2);
});

test("random graphs match a plain recomputation", () => {
  let seed = 7;
  const random = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit;
  for (let round = 0; round < 200; round++) {
    const states = Array.from({ length: 4 }, () => createState(random(5)));
    const live: (() => number)[] = [...states];
    const plain: (() => number)[] = states.map(state => () => untracked(state));
    for (let i = 0; i < 6; i++) {
      const picks = [random(live.length), random(live.length), random(live.length)] as const;
      // Reads the second or third input depending on the first, so inputs come and go.
      const combine = (from: (() => number)[]) => () =>
        from[picks[0]]!() % 2 === 0 ? from[picks[1]]!() + from[picks[0]]!() : from[picks[2]]!() * 2;
      const expected = combine([...plain]);
      live.push(computed(combine([...live])));
      plain.push(expected);
    }
    const seen: number[] = [];
    const stops = live.map((value, i) => effect(() => void (seen[i] = value())));
    for (let step = 0; step < 10; step++) {
      states[random(4)]!.set(random(5));
      if (random(2) === 0) states[random(4)]!.set(random(5));
      applyUpdates();
      expect(seen).toEqual(plain.map(value => value()));
    }
    for (const stop of stops) stop();
  }
});

/** Something owned that notes down when it is disposed. */
function noted(log: string[], name: string, then: () => void = () => {}): Owned {
  return { nextOwned: null, dispose: () => (log.push(name), then()) };
}

describe("a disposed scope", () => {
  test("disposes what it owns once, newest first, and never again", () => {
    const log: string[] = [];
    const scope = new Scope(null);
    scope.own(noted(log, "first"));
    scope.own(noted(log, "second"));
    scope.dispose();
    scope.dispose();
    scope.reset();
    expect(log).toEqual(["second", "first"]);
    expect(() => scope.run(() => {})).toThrow("disposed scope");
  });

  test("keeps what arrives during or after disposal apart from what is disposed", () => {
    const log: string[] = [];
    const scope = new Scope(null);
    scope.own(noted(log, "first"));
    scope.own(noted(log, "second", () => {
      scope.own(noted(log, "during"));
      // Disposes only what has just arrived.
      scope.reset();
      scope.dispose();
    }));
    scope.dispose();
    expect(log).toEqual(["second", "during", "first"]);
    log.length = 0;
    scope.own(noted(log, "after"));
    scope.dispose();
    expect(log).toEqual([]);
    scope.reset();
    scope.reset();
    expect(log).toEqual(["after"]);
  });

  test("tells what it disposed to let go, also inside watchers and inner scopes", () => {
    const log: string[] = [];
    const holder = (name: string): Owned => ({ ...noted([], name), forget: () => log.push(name) });
    const scope = new Scope(null);
    scope.run(() => {
      scope.own(holder("own"));
      new Scope().own(holder("inner scope"));
      effect(() => Scope.current!.own(holder("watcher")));
    });
    scope.forget();
    expect(log).toEqual([]);
    scope.dispose();
    scope.forget();
    expect(log).toEqual(["watcher", "inner scope", "own"]);
  });
});
