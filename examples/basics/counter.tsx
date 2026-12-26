import { computed, createState } from "@harpy/harpy";

export function Counter() {
  const count = createState(0);
  const doubled = computed(() => count() * 2);

  return (
    <section class="counter">
      <h2>Counter</h2>
      <p>
        Count: <output>{count}</output>, doubled: <span class="doubled">{doubled}</span>
      </p>
      <button onClick={() => count.update(n => n + 1)}>Add one</button>
    </section>
  );
}
