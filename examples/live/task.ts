import { z } from "zod";

export const Task = z.object({
  id: z.string(),
  worker: z.string(),
  title: z.string(),
  status: z.enum(["working", "done"]),
});
export type Task = z.infer<typeof Task>;
