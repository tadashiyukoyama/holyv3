import { z } from "zod";
import { WAITLIST_STATUSES } from "./status";

export const WaitlistStatusSchema = z.enum(WAITLIST_STATUSES);

export const WaitlistCreateSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().optional().nullable(),
  roomId: z.string().uuid(),
  partySize: z.number().int().positive(),
  status: WaitlistStatusSchema.optional(),
  notes: z.string().optional().nullable(),
});

export const WaitlistUpdateSchema = WaitlistCreateSchema.partial();

export const WaitlistListQuerySchema = z.object({
  roomId: z.string().uuid().optional(),
});

export type WaitlistCreateInput = z.infer<typeof WaitlistCreateSchema>;
export type WaitlistUpdateInput = z.infer<typeof WaitlistUpdateSchema>;
export type WaitlistListQueryInput = z.infer<typeof WaitlistListQuerySchema>;
