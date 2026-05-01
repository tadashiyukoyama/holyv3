import { z } from "zod";

export const WhatsAppSendTestSchema = z.object({
  displayName: z.string().trim().min(1).optional(),
  phone: z
    .string()
    .trim()
    .min(8)
    .refine(value => value.replace(/\D+/g, "").length >= 8, { message: "invalid_phone" }),
  message: z.string().trim().min(1),
});
