import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeBrazilianPhone } from "../../../../shared/phone";

const {
  createContactMock,
  createCustomerMock,
  findContactByCustomerIdMock,
  findContactByIdMock,
  findContactByPhoneMock,
  findContactIdentityMock,
  findCustomerByPhoneMock,
  listMessagingContactsMock,
  loadContactContextMock,
  updateContactMock,
  updateCustomerMock,
  upsertContactIdentityMock,
} = vi.hoisted(() => {
  return {
    createContactMock: vi.fn(),
    createCustomerMock: vi.fn(),
    findContactByCustomerIdMock: vi.fn(),
    findContactByIdMock: vi.fn(),
    findContactByPhoneMock: vi.fn(),
    findContactIdentityMock: vi.fn(),
    findCustomerByPhoneMock: vi.fn(),
    listMessagingContactsMock: vi.fn(),
    loadContactContextMock: vi.fn(),
    updateContactMock: vi.fn(),
    updateCustomerMock: vi.fn(),
    upsertContactIdentityMock: vi.fn(),
  };
});

vi.mock("../../../messaging/conversationHelpers", async () => {
  return {
    normalizePhone: normalizeBrazilianPhone,
    isGenericDisplayName: (value?: string | null) =>
      !value || ["visitante", "visitante do site", "visitor", "cliente", "whatsapp", "instagram", "site chat"].includes(value.toLowerCase()),
  };
});

vi.mock("./repository", () => ({
  createContact: createContactMock,
  createCustomer: createCustomerMock,
  findContactByCustomerId: findContactByCustomerIdMock,
  findContactById: findContactByIdMock,
  findContactByPhone: findContactByPhoneMock,
  findContactIdentity: findContactIdentityMock,
  findCustomerByPhone: findCustomerByPhoneMock,
  listMessagingContacts: listMessagingContactsMock,
  loadContactContext: loadContactContextMock,
  updateContact: updateContactMock,
  updateCustomer: updateCustomerMock,
  upsertContactIdentity: upsertContactIdentityMock,
}));

const { ensureCustomerAndContact, listMessagingContacts, loadContactContext } = await import("./service");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("contacts service", () => {
  it("updates an existing contact and customer when the channel identity already exists", async () => {
    const contact = {
      id: "contact-1",
      customerId: "customer-1",
      displayName: "Ana",
      phone: "11999999999",
      email: "ana@example.com",
      notes: "existing notes",
      profile: { legacy: true },
      sourceChannel: "whatsapp",
    };

    findContactIdentityMock.mockResolvedValueOnce({ identityId: "identity-1", contactId: contact.id, externalId: "external-1" });
    findContactByIdMock.mockResolvedValueOnce(contact);
    updateContactMock.mockResolvedValueOnce(undefined);
    updateCustomerMock.mockResolvedValueOnce(undefined);

    const result = await ensureCustomerAndContact({
      channelCode: "whatsapp",
      externalId: "external-1",
      displayName: "Visitante do site",
      phone: "(11) 98888-7777",
      email: "new@example.com",
      message: "oi",
      metadata: { source: "web" },
    });

    expect(result).toBe(contact);
    expect(updateContactMock).toHaveBeenCalledWith(contact.id, {
      displayName: "Ana",
      phone: "5511988887777",
      email: "new@example.com",
      sourceChannel: "whatsapp",
      lastSeenAt: expect.any(Date),
      updatedAt: expect.any(Date),
      notes: "existing notes",
      profile: { source: "web" },
    });
    expect(updateCustomerMock).toHaveBeenCalledWith("customer-1", {
      name: "Ana",
      phone: "5511988887777",
      lastContactAt: expect.any(Date),
      lastChannel: "whatsapp",
      updatedAt: expect.any(Date),
    });
    expect(createCustomerMock).not.toHaveBeenCalled();
    expect(createContactMock).not.toHaveBeenCalled();
    expect(upsertContactIdentityMock).not.toHaveBeenCalled();
  });

  it("reuses an existing customer when the inbound phone matches a legacy format", async () => {
    const contact = {
      id: "contact-reused",
      customerId: "customer-existing",
      displayName: "Visitante do site",
      phone: "5511999999999",
      email: null,
      notes: null,
      profile: null,
      sourceChannel: "site_chat",
    };

    findContactIdentityMock.mockResolvedValueOnce(null);
    findContactByPhoneMock.mockResolvedValueOnce(null);
    findCustomerByPhoneMock.mockResolvedValueOnce({
      id: "customer-existing",
      name: "Ana",
      company: null,
      phone: "11999999999",
      notes: null,
      historySummary: null,
      lastContactAt: null,
      lastChannel: null,
      lastSector: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    findContactByCustomerIdMock.mockResolvedValueOnce(null);
    createContactMock.mockResolvedValueOnce("contact-reused");
    findContactByIdMock.mockResolvedValueOnce(contact);

    const result = await ensureCustomerAndContact({
      channelCode: "site_chat",
      externalId: "site-1",
      displayName: "Visitante do site",
      phone: "11 99999-9999",
      email: null,
      message: "oi",
      metadata: null,
    });

    expect(result).toBe(contact);
    expect(createCustomerMock).not.toHaveBeenCalled();
    expect(updateCustomerMock).toHaveBeenCalledWith("customer-existing", {
      name: "Visitante do site",
      phone: "5511999999999",
      lastContactAt: expect.any(Date),
      lastChannel: "site_chat",
      updatedAt: expect.any(Date),
    });
    expect(createContactMock).toHaveBeenCalledWith({
      customerId: "customer-existing",
      contactType: "customer",
      displayName: "Visitante do site",
      phone: "5511999999999",
      email: null,
      notes: null,
      profile: null,
      lastSeenAt: expect.any(Date),
      sourceChannel: "site_chat",
    });
  });

  it("reuses the same contact and customer when the external identity changes but the phone stays canonical", async () => {
    const contact = {
      id: "contact-reused-again",
      customerId: "customer-existing-again",
      displayName: "Visitante do site",
      phone: "5511987654321",
      email: null,
      notes: null,
      profile: null,
      sourceChannel: "site_chat",
    };

    findContactIdentityMock.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    findContactByPhoneMock.mockResolvedValueOnce(null).mockResolvedValueOnce(contact);
    findCustomerByPhoneMock.mockResolvedValueOnce(null);
    findContactByCustomerIdMock.mockResolvedValueOnce(null).mockResolvedValueOnce(contact);
    createCustomerMock.mockResolvedValueOnce("customer-existing-again");
    createContactMock.mockResolvedValueOnce("contact-reused-again");
    findContactByIdMock.mockResolvedValueOnce(contact);
    updateContactMock.mockResolvedValue(undefined);
    updateCustomerMock.mockResolvedValue(undefined);
    upsertContactIdentityMock.mockResolvedValue(undefined);

    const first = await ensureCustomerAndContact({
      channelCode: "site_chat",
      externalId: "site-1",
      displayName: "Visitante do site",
      phone: "11 98765-4321",
      email: null,
      message: "oi",
      metadata: null,
    });

    const second = await ensureCustomerAndContact({
      channelCode: "site_chat",
      externalId: "site-2",
      displayName: "Visitante do site",
      phone: "+55 (11) 98765-4321",
      email: null,
      message: "oi de novo",
      metadata: null,
    });

    expect(first).toBe(contact);
    expect(second).toBe(contact);
    expect(createCustomerMock).toHaveBeenCalledTimes(1);
    expect(createContactMock).toHaveBeenCalledTimes(1);
    expect(updateContactMock).toHaveBeenCalled();
    expect(upsertContactIdentityMock).toHaveBeenCalledTimes(2);
    expect(upsertContactIdentityMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        contactId: "contact-reused-again",
        channelCode: "site_chat",
        externalId: "site-1",
        externalPhone: "5511987654321",
        metadata: null,
      })
    );
    expect(upsertContactIdentityMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        contactId: "contact-reused-again",
        channelCode: "site_chat",
        externalId: "site-2",
        externalPhone: "5511987654321",
        metadata: null,
      })
    );
  });

  it("creates a contact, customer and identity when the inbound identity is new", async () => {
    const contact = {
      id: "contact-new",
      customerId: "customer-new",
      displayName: "Visitante do site",
      phone: null,
      email: null,
      notes: null,
      profile: null,
      sourceChannel: "instagram",
    };

    findContactIdentityMock.mockResolvedValueOnce(null);
    findContactByPhoneMock.mockResolvedValueOnce(null);
    findCustomerByPhoneMock.mockResolvedValueOnce(null);
    findContactByCustomerIdMock.mockResolvedValueOnce(null);
    createCustomerMock.mockResolvedValueOnce("customer-new");
    createContactMock.mockResolvedValueOnce("contact-new");
    findContactByIdMock.mockResolvedValueOnce(contact);

    const result = await ensureCustomerAndContact({
      channelCode: "instagram",
      externalId: "ig-1",
      displayName: "Visitante do site",
      phone: null,
      email: null,
      message: "oi",
      metadata: null,
    });

    expect(result).toBe(contact);
    expect(createCustomerMock).toHaveBeenCalledWith({
      name: "Visitante do site",
      company: null,
      phone: null,
      notes: "Contato criado via instagram",
      historySummary: "Contato criado via instagram",
      lastContactAt: expect.any(Date),
      lastChannel: "instagram",
    });
    expect(createContactMock).toHaveBeenCalledWith({
      customerId: "customer-new",
      contactType: "customer",
      displayName: "Visitante do site",
      phone: null,
      email: null,
      notes: null,
      profile: null,
      lastSeenAt: expect.any(Date),
      sourceChannel: "instagram",
    });
    expect(upsertContactIdentityMock).toHaveBeenCalledWith({
      contactId: "contact-new",
      channelCode: "instagram",
      externalId: "ig-1",
      externalHandle: "Visitante do site",
      externalPhone: null,
      metadata: null,
      lastSeenAt: expect.any(Date),
    });
  });

  it("keeps the read helpers on the contacts boundary", async () => {
    listMessagingContactsMock.mockResolvedValueOnce([{ id: "contact-1" }]);
    loadContactContextMock.mockResolvedValueOnce({ contact: { id: "contact-1" }, customer: null, identities: [], preferences: [], conversations: [] });
    await expect(listMessagingContacts(25, "ana")).resolves.toEqual([{ id: "contact-1" }]);
    await expect(loadContactContext("contact-1")).resolves.toEqual({ contact: { id: "contact-1" }, customer: null, identities: [], preferences: [], conversations: [] });
  });
});
