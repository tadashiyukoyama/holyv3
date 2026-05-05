import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMock, getOpenAIConfigMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  getOpenAIConfigMock: vi.fn(),
}));

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
});

vi.mock("../modules/settings/openaiRuntime", () => ({
  getOpenAIConfig: getOpenAIConfigMock,
}));

import { analyzePublicMessage } from "./assistantBrain";

const consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);
const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

function buildInput(overrides: Partial<Parameters<typeof analyzePublicMessage>[0]> = {}) {
  return {
    channelCode: "whatsapp" as const,
    contactName: "Cesar",
    message: "oi",
    history: [],
    events: [],
    preferences: [],
    ...overrides,
  };
}

function buildValidOpenAiAnalysis() {
  return {
    analysisSource: "openai",
    intent: "faq",
    confidence: 0.77,
    house: {
      key: null,
      confidence: 0.4,
      evidence: [],
    },
    action: "reply",
    shouldClarify: false,
    clarificationType: "none",
    clarificationQuestion: null,
    serviceSector: "general",
    serviceUrgent: false,
    missingFields: [],
    responseSummary: "Resposta informativa",
    executionSummary: "Analise concluida",
    customerCapture: {
      needsName: false,
      needsPhone: false,
      needsCompany: false,
      shouldConfirmPhone: false,
    },
    reservationChange: {
      action: "none",
      targetFields: [],
      values: {
        date: null,
        time: null,
        partySize: null,
        name: null,
        phone: null,
      },
      pendingChange: null,
      reason: "no_reservation_change",
    },
    reservation: {
      step: null,
      houseKey: null,
      name: null,
      phone: null,
      email: null,
      date: null,
      time: null,
      partySize: null,
      missing: [],
    },
    shouldHandoff: false,
    confirmationRequired: false,
    handoffReason: null,
    draftReply: "Claro, posso ajudar.",
    notes: null,
  };
}

function readLoggedPayload(spy: typeof consoleInfoSpy, prefix: string) {
  const call = spy.mock.calls.find(([message]) => message === prefix);
  expect(call, `missing log: ${prefix}`).toBeTruthy();
  const payload = call?.[1];
  expect(typeof payload).toBe("string");
  return JSON.parse(payload as string);
}

beforeEach(() => {
  fetchMock.mockReset();
  getOpenAIConfigMock.mockReset();
  getOpenAIConfigMock.mockReturnValue({ apiKey: "sk-test", model: "gpt-4o-mini" });
  vi.stubGlobal("fetch", fetchMock as unknown as typeof fetch);
  consoleInfoSpy.mockClear();
  consoleWarnSpy.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("deterministic reservation change planning", () => {
  it("marks a pending time change when the customer asks to change the reservation without giving the new value", async () => {
    getOpenAIConfigMock.mockReturnValue({ apiKey: undefined, model: "gpt-4o-mini" });

    const result = await analyzePublicMessage(
      buildInput({
        message: "quero mudar o horario",
        reservationDraft: {
          active: true,
          confirmationPending: true,
          step: "completed",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: "20:00:00",
          partySize: 4,
          pendingChange: null,
        },
      })
    );

    expect(result.analysisSource).toBe("deterministic");
    expect(result.intent).toBe("reservation");
    expect(result.shouldClarify).toBe(true);
    expect(result.clarificationType).toBe("time");
    expect(result.clarificationQuestion).toContain("horario");
    expect(result.reservationChange).toMatchObject({
      action: "update_reservation_draft",
      targetFields: ["time"],
      values: {
        time: null,
      },
      pendingChange: {
        field: "time",
        reason: "user_requested_change",
      },
    });
  });

  it("resolves a pending time change when the customer sends the new time", async () => {
    getOpenAIConfigMock.mockReturnValue({ apiKey: undefined, model: "gpt-4o-mini" });

    const result = await analyzePublicMessage(
      buildInput({
        message: "21h",
        reservationDraft: {
          active: true,
          confirmationPending: true,
          pendingChange: {
            field: "time",
            requestedAt: "2026-05-02T10:00:00.000Z",
            reason: "user_requested_change",
          },
          step: "completed",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: "20:00:00",
          partySize: 4,
        },
      })
    );

    expect(result.analysisSource).toBe("deterministic");
    expect(result.intent).toBe("reservation");
    expect(result.shouldClarify).toBe(false);
    expect(result.reservationChange).toMatchObject({
      action: "update_reservation_draft",
      targetFields: ["time"],
      values: {
        time: "21:00:00",
      },
      pendingChange: null,
    });
  });

  it("detects a party size change in the same message even when children are mentioned", async () => {
    getOpenAIConfigMock.mockReturnValue({ apiKey: undefined, model: "gpt-4o-mini" });

    const result = await analyzePublicMessage(
      buildInput({
        message: "quero mudar para 4 pessoas sendo 2 crianças",
        reservationDraft: {
          active: true,
          confirmationPending: true,
          step: "completed",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: "20:00:00",
          partySize: 6,
        },
      })
    );

    expect(result.analysisSource).toBe("deterministic");
    expect(result.intent).toBe("reservation");
    expect(result.shouldClarify).toBe(false);
    expect(result.reservationChange).toMatchObject({
      action: "update_reservation_draft",
      targetFields: ["partySize"],
      values: {
        partySize: 4,
      },
      pendingChange: null,
    });
  });
});

describe("analyzePublicMessage observability", () => {
  it("logs missing_api_key and returns the deterministic analysis when the key is absent", async () => {
    getOpenAIConfigMock.mockReturnValue({ apiKey: undefined, model: "gpt-4o-mini" });

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).not.toHaveBeenCalled();

    const skipped = readLoggedPayload(consoleWarnSpy, "public_assistant_analysis_openai_skipped");
    expect(skipped).toMatchObject({
      stage: "missing_api_key",
      attempt: 0,
      repairMode: false,
      model: "gpt-4o-mini",
      channelCode: "whatsapp",
    });
  });

  it("logs http_error when the provider returns a non-OK response", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      json: vi.fn(),
    });

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const httpFailures = consoleWarnSpy.mock.calls.filter(([message]) => message === "public_assistant_analysis_openai_result");
    expect(httpFailures).toHaveLength(2);
    expect(JSON.parse(httpFailures[0]?.[1] as string)).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "http_error",
      httpStatus: 503,
      model: "gpt-4o-mini",
    });
    expect(JSON.parse(httpFailures[1]?.[1] as string)).toMatchObject({
      attempt: 2,
      repairMode: true,
      stage: "http_error",
      httpStatus: 503,
    });
  });

  it("logs timeout when fetch aborts before receiving a response", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("The operation was aborted."), { name: "AbortError" }));

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const timeoutLog = JSON.parse(
      consoleWarnSpy.mock.calls.find(([message]) => message === "public_assistant_analysis_openai_result")?.[1] as string
    );
    expect(timeoutLog).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "timeout",
      model: "gpt-4o-mini",
    });
  });

  it("logs invalid_json when the completion content cannot be parsed", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: "{not-json",
            },
          },
        ],
      }),
    });

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const invalidJsonLog = JSON.parse(
      consoleWarnSpy.mock.calls.find(([message]) => message === "public_assistant_analysis_openai_result")?.[1] as string
    );
    expect(invalidJsonLog).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "invalid_json",
      httpStatus: 200,
    });
  });

  it("logs empty_response when the model returns blank content", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: "   ",
            },
          },
        ],
      }),
    });

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const emptyResponseLog = JSON.parse(
      consoleWarnSpy.mock.calls.find(([message]) => message === "public_assistant_analysis_openai_result")?.[1] as string
    );
    expect(emptyResponseLog).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "empty_response",
      httpStatus: 200,
    });
  });

  it("logs schema_validation_failed when the JSON parses but misses required fields", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                intent: "faq",
                confidence: 0.5,
              }),
            },
          },
        ],
      }),
    });

    const result = await analyzePublicMessage(buildInput());

    expect(result.analysisSource).toBe("deterministic");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const schemaFailureLog = JSON.parse(
      consoleWarnSpy.mock.calls.find(([message]) => message === "public_assistant_analysis_openai_result")?.[1] as string
    );
    expect(schemaFailureLog).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "schema_validation_failed",
      httpStatus: 200,
    });
    expect(Array.isArray(schemaFailureLog.schemaIssues)).toBe(true);
    expect(schemaFailureLog.schemaIssues.length).toBeGreaterThan(0);
  });

  it("logs success and returns the OpenAI analysis when the schema validates", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify(buildValidOpenAiAnalysis()),
            },
          },
        ],
      }),
    });

    const result = await analyzePublicMessage(buildInput());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.analysisSource).toBe("openai");

    const successLog = JSON.parse(
      consoleInfoSpy.mock.calls.find(([message]) => message === "public_assistant_analysis_openai_result")?.[1] as string
    );
    expect(successLog).toMatchObject({
      attempt: 1,
      repairMode: false,
      stage: "success",
      httpStatus: 200,
      model: "gpt-4o-mini",
    });
  });
});
