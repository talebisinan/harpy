import { z } from "zod";

export const Book = z.object({ id: z.string(), status: z.enum(["running", "done"]) });
export type Book = z.infer<typeof Book>;
