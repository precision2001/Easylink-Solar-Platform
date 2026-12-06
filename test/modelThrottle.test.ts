import { afterEach, describe, expect, it, vi } from "vitest";
import { BedrockModel, isThrottlingError } from "../src/ai/model.js";

function throttle(): Error {
  const err = new Error("Too many requests, please wait before trying again.");
  err.name = "ThrottlingException";
  return err;
}

const ok = {
  output: { message: { content: [{ text: '{"points":[]}' }] } },
  stopReason: "end_turn",
  usage: { inputTokens: 3, outputTokens: 4 },
};

describe("Bedrock throttling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("recognises a throttle and ignores other errors", () => {
    expect(isThrottlingError(throttle())).toBe(true);
    expect(isThrottlingError(Object.assign(new Error("slow"), { name: "TooManyRequestsException" }))).toBe(true);
    expect(isThrottlingError(Object.assign(new Error("slow"), { $metadata: { httpStatusCode: 429 } }))).toBe(true);
    expect(isThrottlingError(Object.assign(new Error("nope"), { name: "ValidationException" }))).toBe(false);
  });

  it("retries a throttled call, then returns the reply", async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValueOnce(throttle()).mockResolvedValueOnce(ok);
    const model = new BedrockModel({ fast: "fast", smart: "au.anthropic.claude-opus-5-5" }, { send } as never);
    const pending = model.converse({ tier: "smart", system: "s", messages: [{ role: "user", text: "hi" }] });
    await vi.runAllTimersAsync();
    const turn = await pending;
    expect(send).toHaveBeenCalledTimes(2);
    expect(turn.text).toBe('{"points":[]}');
    expect(turn.usage).toEqual({ inputTokens: 3, outputTokens: 4, cacheReadInputTokens: 0, cacheWriteInputTokens: 0 });
  });

  it("stops after three waits so one throttled call can be dropped", async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValue(throttle());
    const model = new BedrockModel({ fast: "fast", smart: "au.anthropic.claude-opus-5-5" }, { send } as never);
    const failed = model.converse({ tier: "smart", system: "s", messages: [{ role: "user", text: "hi" }] }).then(
      () => null,
      (err: Error) => err,
    );
    await vi.runAllTimersAsync();
    const err = await failed;
    expect(err?.name).toBe("ThrottlingException");
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("retries a throttled Astra call and does not send temperature", async () => {
    vi.useFakeTimers();
    const send = vi.fn().mockRejectedValueOnce(throttle()).mockResolvedValueOnce(ok);
    const model = new BedrockModel({ fast: "fast", smart: "global.openai.gpt-6.2-astra" }, { send } as never);
    const pending = model.converse({ tier: "smart", system: "s", messages: [{ role: "user", text: "hi" }], effort: "high" });
    await vi.runAllTimersAsync();
    const turn = await pending;
    expect(send).toHaveBeenCalledTimes(2);
    const input = send.mock.calls[0]?.[0].input as { inferenceConfig?: { temperature?: number; maxTokens?: number } };
    expect(input.inferenceConfig?.temperature).toBeUndefined();
    expect(turn.text).toBe('{"points":[]}');
  });

  it("does not retry an error that is not throttling", async () => {
    const send = vi.fn().mockRejectedValue(Object.assign(new Error("boom"), { name: "AccessDeniedException" }));
    const model = new BedrockModel({ fast: "fast", smart: "au.anthropic.claude-haiku-4-5-20251001-v1:0" }, { send } as never);
    await expect(model.converse({ tier: "smart", system: "s", messages: [{ role: "user", text: "hi" }] })).rejects.toThrow("boom");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
