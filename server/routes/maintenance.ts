import { Router } from "express";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import type { AuthedRequest } from "../auth/middleware";
import { db, schema } from "../db";

const CleanupBodySchema = z.object({
  confirm: z.literal(true),
  dryRun: z.boolean().optional().default(false),
  preserveNames: z.array(z.string().min(1)).optional(),
});

type CleanupRow = {
  id: string;
  name?: string | null;
  summary?: string | null;
  customerName?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  sourceConversationId?: string | null;
  sourceReservationId?: string | null;
  title?: string | null;
  description?: string | null;
};

const DEFAULT_PRESERVE_NAMES = ["Caio", "Carlos", "Carla"];

function normalizeText(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function includesPreservedName(value: string | null | undefined, preserveTerms: string[]) {
  const normalized = normalizeText(value);
  if (!normalized) return false;
  return preserveTerms.some(term => normalized.includes(term));
}

function idsFromRows(rows: CleanupRow[], predicate: (row: CleanupRow) => boolean) {
  return rows.filter(predicate).map(row => row.id);
}

function chunk<T>(values: T[], size: number) {
  const chunks: T[][] = [];
  for (let i = 0; i < values.length; i += size) {
    chunks.push(values.slice(i, i + size));
  }
  return chunks;
}

export function maintenanceRouter() {
  const r = Router();

  r.post("/cleanup-test-data", async (req: AuthedRequest, res) => {
    if (req.user?.role !== "admin") {
      return res.status(403).json({ error: "forbidden" });
    }

    const body = CleanupBodySchema.safeParse(req.body ?? {});
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const preserveTerms = (body.data.preserveNames ?? DEFAULT_PRESERVE_NAMES).map(normalizeText).filter(Boolean);
    if (!preserveTerms.length) {
      return res.status(400).json({ error: "missing_preserve_names" });
    }

    const result = await db.transaction(async tx => {
      const customers = await tx.select().from(schema.customers);
      const reservations = await tx.select().from(schema.reservations);
      const contacts = await tx.select().from(schema.messagingContacts);
      const conversations = await tx.select().from(schema.messagingConversations);
      const preferences = await tx.select().from(schema.messagingPreferences);
      const alerts = await tx.select().from(schema.messagingAlerts);
      const tasks = await tx.select().from(schema.managerTasks);
      const rooms = await tx.select().from(schema.diningRooms);
      const allTables = await tx.select().from(schema.tables);

      const preferencesByContact = new Map<string, string[]>();
      for (const pref of preferences) {
        const list = preferencesByContact.get(pref.contactId) ?? [];
        list.push(pref.prefValue);
        preferencesByContact.set(pref.contactId, list);
      }

      const customersByNormalizedName = new Map<string, (typeof customers)[number]>();
      for (const customer of customers) {
        const normalized = normalizeText(customer.name);
        if (!customersByNormalizedName.has(normalized)) {
          customersByNormalizedName.set(normalized, customer);
        }
      }

      const conversationsByContact = new Map<string, (typeof conversations)[number][]>();
      for (const conversation of conversations) {
        const list = conversationsByContact.get(conversation.contactId) ?? [];
        list.push(conversation);
        conversationsByContact.set(conversation.contactId, list);
      }

      const preserveCustomerIds = new Set<string>();
      const preserveReservationIds = new Set<string>();
      const preserveContactIds = new Set<string>();
      const preserveConversationIds = new Set<string>();

      let changed = true;
      for (let pass = 0; pass < 6 && changed; pass += 1) {
        changed = false;

        for (const customer of customers) {
          if (!preserveCustomerIds.has(customer.id) && includesPreservedName(customer.name, preserveTerms)) {
            preserveCustomerIds.add(customer.id);
            changed = true;
          }
        }

        for (const reservation of reservations) {
          const reservationHasPreservedName =
            includesPreservedName(reservation.customerName, preserveTerms) ||
            (reservation.customerId ? preserveCustomerIds.has(reservation.customerId) : false);
          const reservationReferencedByPreservedConversation = preserveConversationIds.has(reservation.id);
          if (
            !preserveReservationIds.has(reservation.id) &&
            (reservationHasPreservedName || reservationReferencedByPreservedConversation)
          ) {
            preserveReservationIds.add(reservation.id);
            changed = true;
          }
        }

        for (const conversation of conversations) {
          const prefValues = preferencesByContact.get(conversation.contactId) ?? [];
          const prefHasPreservedName = prefValues.some(value => includesPreservedName(value, preserveTerms));
          const conversationHasPreservedName =
            includesPreservedName(conversation.summary, preserveTerms) ||
            prefHasPreservedName ||
            preserveReservationIds.has(conversation.reservationId ?? "");
          const contactAlreadyPreserved = preserveContactIds.has(conversation.contactId);

          if (
            !preserveConversationIds.has(conversation.id) &&
            (conversationHasPreservedName || contactAlreadyPreserved)
          ) {
            preserveConversationIds.add(conversation.id);
            changed = true;
          }
        }

        for (const contact of contacts) {
          const prefValues = preferencesByContact.get(contact.id) ?? [];
          const contactHasPreservedName =
            includesPreservedName(contact.displayName, preserveTerms) ||
            prefValues.some(value => includesPreservedName(value, preserveTerms)) ||
            (contact.customerId ? preserveCustomerIds.has(contact.customerId) : false) ||
            (conversationsByContact.get(contact.id) ?? []).some(conversation => preserveConversationIds.has(conversation.id));

          if (!preserveContactIds.has(contact.id) && contactHasPreservedName) {
            preserveContactIds.add(contact.id);
            changed = true;
          }
        }
      }

      // One more pass to pull in reservations/conversations that became reachable only after contacts were preserved.
      for (const conversation of conversations) {
        if (
          !preserveConversationIds.has(conversation.id) &&
          (preserveContactIds.has(conversation.contactId) || preserveReservationIds.has(conversation.reservationId ?? ""))
        ) {
          preserveConversationIds.add(conversation.id);
        }
      }
      for (const reservation of reservations) {
        if (
          !preserveReservationIds.has(reservation.id) &&
          (preserveCustomerIds.has(reservation.customerId ?? "") ||
            includesPreservedName(reservation.customerName, preserveTerms) ||
            Array.from(preserveConversationIds).some(conversationId => {
              const conversation = conversations.find(item => item.id === conversationId);
              return conversation?.reservationId === reservation.id;
            }))
        ) {
          preserveReservationIds.add(reservation.id);
        }
      }

      const tablesByRoomId = new Map<string, number>();
      for (const table of allTables) {
        if (!table.roomId) continue;
        tablesByRoomId.set(table.roomId, (tablesByRoomId.get(table.roomId) ?? 0) + 1);
      }

      const roomsToDelete = rooms
        .filter(room => normalizeText(room.name) === "jundiai" && !room.houseKey && (tablesByRoomId.get(room.id) ?? 0) === 0)
        .map(room => room.id);

      const preservedContactsToRepair = contacts.filter(contact => preserveContactIds.has(contact.id));
      for (const contact of preservedContactsToRepair) {
        const preservedConversation = (conversationsByContact.get(contact.id) ?? []).find(
          conversation => preserveConversationIds.has(conversation.id)
        );
        const preferredNameCandidates = [
          contact.displayName,
          preservedConversation?.summary ?? null,
          preservedConversation?.reservationId
            ? reservations.find(reservation => reservation.id === preservedConversation.reservationId)?.customerName ?? null
            : null,
        ];

        const preferredName = preferredNameCandidates.find(value => includesPreservedName(value, preserveTerms)) ?? null;
        const preferredCustomer =
          preferredName ? customersByNormalizedName.get(normalizeText(preferredName)) ?? null : null;

        if (preferredName && normalizeText(contact.displayName) !== normalizeText(preferredName)) {
          await tx
            .update(schema.messagingContacts)
            .set({
              displayName: preferredName,
              customerId: preferredCustomer?.id ?? contact.customerId,
              updatedAt: new Date(),
            })
            .where(inArray(schema.messagingContacts.id, [contact.id]));
        } else if (preferredCustomer && contact.customerId !== preferredCustomer.id) {
          await tx
            .update(schema.messagingContacts)
            .set({
              customerId: preferredCustomer.id,
              updatedAt: new Date(),
            })
            .where(inArray(schema.messagingContacts.id, [contact.id]));
        }
      }

      const customersToDelete = idsFromRows(customers, row => !preserveCustomerIds.has(row.id));
      const reservationsToDelete = idsFromRows(reservations, row => !preserveReservationIds.has(row.id));
      const contactsToDelete = idsFromRows(contacts, row => !preserveContactIds.has(row.id));

      const alertsToDelete = idsFromRows(alerts, row => {
        if (row.contactId && preserveContactIds.has(row.contactId)) return false;
        if (row.conversationId && preserveConversationIds.has(row.conversationId)) return false;
        if (row.reservationId && preserveReservationIds.has(row.reservationId)) return false;
        return true;
      });

      const tasksToDelete = idsFromRows(tasks, row => {
        if (row.contactId && preserveContactIds.has(row.contactId)) return false;
        if (row.sourceConversationId && preserveConversationIds.has(row.sourceConversationId)) return false;
        if (row.sourceReservationId && preserveReservationIds.has(row.sourceReservationId)) return false;
        const text = `${row.title ?? ""} ${row.description ?? ""}`.toLowerCase();
        return !preserveTerms.some(term => text.includes(term));
      });

      const preview = {
        preserveNames: preserveTerms,
        counts: {
          customers: customersToDelete.length,
          reservations: reservationsToDelete.length,
          contacts: contactsToDelete.length,
          alerts: alertsToDelete.length,
          tasks: tasksToDelete.length,
          rooms: roomsToDelete.length,
        },
      };

      if (body.data.dryRun) {
        return {
          dryRun: true,
          preview,
          deleted: { customers: 0, reservations: 0, contacts: 0, alerts: 0, tasks: 0, rooms: 0 },
        };
      }

      for (const ids of chunk(alertsToDelete, 200)) {
        if (ids.length) await tx.delete(schema.messagingAlerts).where(inArray(schema.messagingAlerts.id, ids));
      }

      for (const ids of chunk(tasksToDelete, 200)) {
        if (ids.length) await tx.delete(schema.managerTasks).where(inArray(schema.managerTasks.id, ids));
      }

      for (const ids of chunk(reservationsToDelete, 200)) {
        if (ids.length) await tx.delete(schema.reservations).where(inArray(schema.reservations.id, ids));
      }

      for (const ids of chunk(customersToDelete, 200)) {
        if (ids.length) await tx.delete(schema.customers).where(inArray(schema.customers.id, ids));
      }

      for (const ids of chunk(roomsToDelete, 200)) {
        if (ids.length) await tx.delete(schema.diningRooms).where(inArray(schema.diningRooms.id, ids));
      }

      for (const ids of chunk(contactsToDelete, 200)) {
        if (ids.length) await tx.delete(schema.messagingContacts).where(inArray(schema.messagingContacts.id, ids));
      }

      return {
        dryRun: false,
        preview,
        deleted: {
          customers: customersToDelete.length,
          reservations: reservationsToDelete.length,
          contacts: contactsToDelete.length,
          alerts: alertsToDelete.length,
          tasks: tasksToDelete.length,
          rooms: roomsToDelete.length,
        },
      };
    });

    return res.json({ ok: true, ...result });
  });

  return r;
}
