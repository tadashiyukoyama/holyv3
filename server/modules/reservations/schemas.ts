import { z } from "zod";

export const ReservationStatus = z.enum(["pending", "checked_in", "confirmed", "cancelled", "completed", "no_show"]);
export const ReservationSource = z.enum(["manual", "waitlist", "whatsapp", "instagram", "site_chat", "telegram", "web"]);

export const ReservationCreateInputSchema = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().optional().nullable(),
  roomId: z.string().uuid().optional().nullable(),
  houseKey: z.enum(["jundiai", "scs"]).optional().nullable(),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  partySize: z.number().int().positive(),
  status: ReservationStatus.optional(),
  tableId: z.string().uuid().optional().nullable(),
  notes: z.string().optional().nullable(),
  source: ReservationSource.optional(),
});

export const ReservationUpdateSchema = ReservationCreateInputSchema.partial().extend({
  status: ReservationStatus.optional(),
});

export const ReservationListQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  roomId: z.string().uuid().optional(),
});

export const ReservationCheckInBodySchema = z.object({});

export type ReservationCreateInput = z.infer<typeof ReservationCreateInputSchema>;
export type ReservationUpdateInput = z.infer<typeof ReservationUpdateSchema>;
export type ReservationListQuery = z.infer<typeof ReservationListQuerySchema>;
