import { describe, expect, it } from "vitest";
import type { Quote } from "@/lib/quotes";
import { quoteToPay } from "./PaymentPlan";

const q = (o: Partial<Quote>) => ({ id: "a", version: 1, status: "SENT", createdAt: "2026-12-01", validUntil: "2999-01-01", ...o }) as Quote;

describe("quoteToPay", () => {
  it("prefers the accepted quote over a newer open one", () => {
    expect(quoteToPay([q({ id: "new", version: 3 }), q({ id: "ok", version: 2, status: "ACCEPTED" })])?.id).toBe("ok");
  });
  it("uses the newest open quote, never an expired or replaced one", () => {
    expect(quoteToPay([q({ id: "old" }), q({ id: "late", version: 4, validUntil: "2020-01-01" }), q({ id: "gone", version: 3, status: "SUPERSEDED" }), q({ id: "v2", version: 2 })])?.id).toBe("v2");
  });
  it("shows nothing when there is no quote", () => expect(quoteToPay([])).toBeNull());
});
