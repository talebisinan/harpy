import { z } from "zod";

export const Task = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1, "Say what to do").max(200),
  done: z.boolean().default(false),
});
export type Task = z.infer<typeof Task>;
