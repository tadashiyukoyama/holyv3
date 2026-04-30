import { z } from "zod";

export const AssignBodySchema = z.object({
  source_type: z.enum(["waitlist", "reservation"]),
  source_id: z.string().uuid(),
  table_id: z.string().uuid(),
  reservation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservation_time: z.string().regex(/^\d{2}:\d{2}$/),
});

export type AssignBodyInput = z.infer<typeof AssignBodySchema>;
