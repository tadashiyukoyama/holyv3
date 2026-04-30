import { describe, expect, it } from "vitest";
import { buildPublicConversationMetadataPatch, normalizeServiceSectorFromMetadata } from "./service";

describe("public chat service", () => {
  it("builds the public metadata patch for instagram sessions", () => {
    expect(
      buildPublicConversationMetadataPatch({
        channelCode: "instagram",
        externalId: "ig-123",
        publicSessionId: "hw_session",
        metadata: {
          instagramInstanceKey: "  instance-a  ",
          instagramHouseKey: " scs ",
          instagramBusinessAccountId: "  ba-1 ",
          instagramSenderId: "  sender-1 ",
          instagramSenderUsername: "  visitor.user ",
          instagramRecipientId: "  recipient-1 ",
        },
      })
    ).toEqual({
      publicChannelCode: "instagram",
      publicExternalId: "ig-123",
      publicSessionId: "hw_session",
      instagramInstanceKey: "instance-a",
      instagramHouseKey: "scs",
      instagramBusinessAccountId: "ba-1",
      instagramSenderId: "sender-1",
      instagramSenderUsername: "visitor.user",
      instagramRecipientId: "recipient-1",
    });
  });

  it("keeps non-instagram metadata patches minimal", () => {
    expect(
      buildPublicConversationMetadataPatch({
        channelCode: "whatsapp",
        externalId: "wa-123",
        metadata: {
          instagramInstanceKey: "ignored",
        },
      })
    ).toEqual({
      publicChannelCode: "whatsapp",
      publicExternalId: "wa-123",
    });
  });

  it("normalizes only known service sectors from metadata", () => {
    expect(normalizeServiceSectorFromMetadata({ serviceSector: "reservation" })).toBe("reservation");
    expect(normalizeServiceSectorFromMetadata({ serviceSector: "other" })).toBeNull();
  });
});
