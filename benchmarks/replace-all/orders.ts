import { z } from "zod";

export const Order = z.object({
  id: z.number(),
  name: z.string(),
  city: z.string(),
  owner: z.string(),
  price: z.string(),
  change: z.number(),
  quantity: z.number(),
  note: z.string(),
  state: z.enum(["open", "done"]),
});
export type Order = z.infer<typeof Order>;

const WORDS = ["alpha", "bravo", "carbon", "delta", "echo", "fox", "golf", "hotel"];

/** The same `seed` gives the same orders. Another one changes nearly every value. */
export function buildOrders(count: number, seed: number): Order[] {
  return Array.from({ length: count }, (_, i) => {
    const n = (i * 7919 + seed * 104_729) % 1_000_003;
    const word = (shift: number) => WORDS[(n >> shift) % WORDS.length]!;
    return {
      id: seed * 1_000_000 + i,
      name: `${word(0)} ${word(3)} ${n}`,
      city: word(5),
      owner: `${word(7)}${n % 97}`,
      price: (n / 100).toFixed(2),
      change: ((n % 200) - 100) / 10,
      quantity: n % 1000,
      note: `note ${n % 5000}`,
      state: n % 3 === 0 ? "done" : "open",
    };
  });
}
