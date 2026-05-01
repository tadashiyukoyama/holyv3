import { describe, expect, it } from "vitest";
import { buildOutboxEnqueueDraft, normalizeOutboxDedupeKey } from "./enqueue";

describe("outbox enqueue boundary", () => {
  it("normalizes long dedupe keys to the database limit", () => {
    const original = `public_inbound_message:instagram:${"x".repeat(260)}`;
    const normalized = normalizeOutboxDedupeKey(original);

    expect(normalized).not.toBeNull();
    expect(normalized).not.toBe(original);
    expect(normalized!.length).toBeLessThanOrEqual(191);
    expect(normalized).toContain(":h:");
  });

  it("builds a queued draft with initial enqueue defaults", () => {
    const draft = buildOutboxEnqueueDraft({
      actionType: "public_inbound_message",
      dedupeKey: " public_inbound_message:whatsapp:wamid.1 ",
      payload: { message: "oi" },
      availableAt: "2026-05-01T10:00:00Z",
    });

    expect(draft).toMatchObject({
      actionType: "public_inbound_message",
      status: "queued",
      dedupeKey: "public_inbound_message:whatsapp:wamid.1",
      payload: { message: "oi" },
      attemptCount: 0,
      lastError: null,
      processedAt: null,
    });
    expect(draft.id).toMatch(/[0-9a-f-]{36}/);
    expect(draft.availableAt).toBeInstanceOf(Date);
    expect(draft.availableAt?.toISOString()).toBe("2026-05-01T10:00:00.000Z");
  });

  it("keeps availableAt unset when the caller does not provide it", () => {
    const draft = buildOutboxEnqueueDraft({
      actionType: "telegram_manager_notification",
      payload: null,
    });

    expect(draft.availableAt).toBeNull();
    expect(draft.dedupeKey).toBeNull();
    expect(draft.payload).toBeNull();
  });
});
