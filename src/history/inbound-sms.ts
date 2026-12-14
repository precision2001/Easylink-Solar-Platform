/**
 * Two-way SMS from AWS End User Messaging: each reply to an EasyLink number is published to
 * SNS topic easylink-inbound-sms as JSON with originationNumber, destinationNumber,
 * messageBody and inboundMessageId. This turns one into the contact-events input.
 */
export type InboundSms = { channel: "sms"; from: string; to?: string; contactId: string; body: string };

export function parseInboundSms(message: unknown): InboundSms | null {
  if (!message || typeof message !== "object") return null;
  const m = message as Record<string, unknown>;
  const from = typeof m.originationNumber === "string" ? m.originationNumber : "";
  const id = typeof m.inboundMessageId === "string" ? m.inboundMessageId : "";
  if (!from || !id) return null;
  return {
    channel: "sms",
    from,
    to: typeof m.destinationNumber === "string" ? m.destinationNumber : undefined,
    contactId: id,
    body: typeof m.messageBody === "string" ? m.messageBody : "",
  };
}
