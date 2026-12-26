import { z } from "zod";

export const Order = z.object({
  id: z.coerce.number().int().positive(),
  customer: z.string().trim().min(1, "Say who ordered").max(100),
  total: z.coerce.number().min(0).max(100_000),
  paid: z.boolean().default(false),
});
export type Order = z.infer<typeof Order>;

/** What people and agents can ask for. */
export const OrderQuery = z.object({
  search: z.string().max(100).optional().describe("The start of the customer's name"),
  unpaid: z.boolean().optional().describe("Only orders that are not paid yet"),
});
export type OrderQuery = z.infer<typeof OrderQuery>;
