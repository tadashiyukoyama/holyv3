import { describe, expect, it } from "vitest";
import {
  computeInstagramDraftSignature,
  sanitizeInstagramDraftInstance,
  stripInstagramDraftSecrets,
} from "./instagramDraft";

describe("instagramDraft", () => {
  it("strips access tokens and app secrets before browser storage", () => {
    const config = stripInstagramDraftSecrets({
      defaultInstanceKey: "instagram_scs",
      instances: [
        {
          instanceKey: "instagram_scs",
          houseKey: "scs",
          username: "cervejariaholywater",
          businessAccountId: "17841449236124079",
          accessToken: "token-scs",
          appSecret: "app-secret",
          webhookUrl: "https://example.com/webhook",
          enabled: true,
        },
      ],
    });

    expect(config.instances[0]?.accessToken).toBe("");
    expect(config.instances[0]?.appSecret).toBe("");
    expect(config.instances[0]).toMatchObject({
      username: "cervejariaholywater",
      businessAccountId: "17841449236124079",
      webhookUrl: "https://example.com/webhook",
    });
  });

  it("ignores secret values when computing the browser draft signature", () => {
    const base = {
      defaultInstanceKey: "instagram_scs",
      instances: [
        {
          instanceKey: "instagram_scs",
          houseKey: "scs",
          username: "cervejariaholywater",
          businessAccountId: "17841449236124079",
          accessToken: "token-a",
          appSecret: "secret-a",
          webhookUrl: "https://example.com/webhook",
          enabled: true,
        },
      ],
    };

    const rotatedSecrets = {
      ...base,
      instances: base.instances.map(instance => ({
        ...instance,
        accessToken: "token-b",
        appSecret: "secret-b",
      })),
    };

    expect(computeInstagramDraftSignature(base)).toBe(computeInstagramDraftSignature(rotatedSecrets));
  });

  it("sanitizes stored instance drafts and drops secret values from old browser payloads", () => {
    const sanitized = sanitizeInstagramDraftInstance(
      {
        instanceKey: "instagram_scs",
        houseKey: "scs",
        username: "cervejariaholywater",
        businessAccountId: "17841449236124079",
        accessToken: "old-token",
        appSecret: "old-secret",
        webhookUrl: "https://example.com/webhook",
        enabled: true,
      },
      {
        instanceKey: "instagram_scs",
        houseKey: "scs",
        username: "",
        businessAccountId: "",
        accessToken: "",
        appSecret: "",
        webhookUrl: "https://example.com/webhook",
        enabled: false,
      }
    );

    expect(sanitized.accessToken).toBe("");
    expect(sanitized.appSecret).toBe("");
    expect(sanitized).toMatchObject({
      instanceKey: "instagram_scs",
      houseKey: "scs",
      username: "cervejariaholywater",
      businessAccountId: "17841449236124079",
      webhookUrl: "https://example.com/webhook",
      enabled: true,
    });
  });
});
