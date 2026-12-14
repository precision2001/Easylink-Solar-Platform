import { describe, expect, it } from "vitest";
import { parseInboundSms } from "../src/history/inbound-sms.js";

describe("inbound sms", () => {
  it("reads an End User Messaging two-way message", () => {
    expect(
      parseInboundSms({
        originationNumber: "+61400111222",
        destinationNumber: "+61495130329",
        messageKeyword: "KEYWORD_193801312483",
        messageBody: "Yes 8am works",
        inboundMessageId: "in-1",
        previousPublishedMessageId: "out-1",
      }),
    ).toEqual({ channel: "sms", from: "+61400111222", to: "+61495130329", contactId: "in-1", body: "Yes 8am works" });
  });

  it("ignores messages without a sender or id", () => {
    expect(parseInboundSms({ messageBody: "hi" })).toBeNull();
    expect(parseInboundSms({ originationNumber: "+61400111222" })).toBeNull();
    expect(parseInboundSms(null)).toBeNull();
  });
});
