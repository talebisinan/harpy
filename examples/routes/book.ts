import { z } from "zod";

export const Book = z.object({ id: z.string().min(1), name: z.string().min(1), notes: z.string().default("") });
export type Book = z.infer<typeof Book>;

export const books: readonly Book[] = Array.from({ length: 60 }, (_, index) => ({
  id: String(index + 1),
  name: `Book ${index + 1}`,
  notes: `What we think of number ${index + 1}.`,
}));
