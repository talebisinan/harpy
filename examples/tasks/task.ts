import { z } from "zod";

export const Task = z
  .object({
    id: z.string().min(1).max(50),
    title: z.string().trim().min(1, "Say what to do").max(200),
    priority: z.enum(["low", "high"]).default("low"),
    done: z.boolean().default(false),
    note: z.string().max(500).default(""),
  })
  .refine(task => task.priority !== "high" || !task.done || task.note !== "", { path: ["note"], message: "Say how this was solved" });
export type Task = z.infer<typeof Task>;
