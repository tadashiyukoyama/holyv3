import { describe, expect, it, vi } from "vitest";

vi.mock("../../../../db", () => {
  let selectCount = 0;
  return {
    db: {
      select: () => {
        selectCount += 1;
        const rows =
          selectCount === 5
            ? [
                {
                  id: "contact-1",
                  contactType: "telegram",
                  name: "Cesar",
                  company: "Holy Water",
                  role: "manager",
                  phone: "5511961240197",
                  email: "cesar@example.com",
                  notes: "Novo contato",
                  metadata: { source: "telegram" },
                },
              ]
            : [];
        return {
          from: () => ({
            where: () => ({
              limit: async () => rows,
            }),
          }),
        };
      },
      update: () => ({
        set: () => ({
          where: async () => undefined,
        }),
      }),
      insert: () => ({
        values: () => ({
          $returningId: async () => [{ id: "contact-1" }],
        }),
      }),
    },
    schema: {
      managerContacts: {
        phone: "phone",
        email: "email",
        name: "name",
        company: "company",
        id: "id",
      },
    },
  };
});

import { createManagerContact } from "./service";

describe("telegram-manager contacts", () => {
  it("creates and reloads a contact when no match exists", async () => {
    const contact = await createManagerContact({
      contactType: "telegram",
      name: "Cesar",
      company: "Holy Water",
      role: "manager",
      phone: "(11) 96124-0197",
      email: "cesar@example.com",
      notes: "Novo contato",
      metadata: { source: "telegram" },
    });

    expect(contact?.id).toBe("contact-1");
    expect(contact?.phone).toBe("5511961240197");
    expect(contact?.name).toBe("Cesar");
  });
});
