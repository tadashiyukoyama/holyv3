import { z } from "zod";

export const TableShape = z.enum(["round", "rect"]);
export const TableStatus = z.enum(["available", "blocked", "out_of_service"]);

export const TableUpsert = z.object({
  roomId: z.string().uuid().nullable().optional(),
  code: z.string().min(1),
  name: z.string().min(1),
  capacity: z.number().int().positive(),
  shape: TableShape,
  status: TableStatus,
  isActive: z.boolean().optional(),
  x: z.number().int().min(0).optional(),
  y: z.number().int().min(0).optional(),
  w: z.number().int().min(20).optional(),
  h: z.number().int().min(20).optional(),
  rotation: z.number().int().min(0).max(359).optional(),
  notes: z.string().optional().nullable(),
});

export const RoomUpsert = z.object({
  name: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  background: z.string().optional().nullable(),
});

export const MergeBody = z.object({
  memberTableIds: z.array(z.string().uuid()).min(1).max(4),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

export const SplitBody = z.object({
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

export const VacateBody = z.object({
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservationTime: z.string().regex(/^\d{2}:\d{2}$/),
  roomId: z.string().uuid().nullable().optional(),
});

export const MoveBody = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(20),
  h: z.number().int().min(20),
  rotation: z.number().int().min(0).max(359),
});
