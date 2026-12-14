import { afterEach, describe, expect, it } from "vitest";
import { publicPromoLimiter } from "@/lib/installers/public-promo";
import { POST } from "./route";

const url = "http://www.easylinksolar.com.au/api/public/membership-promo";

function call(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "www.easylinksolar.com.au",
        origin: "https://www.easylinksolar.com.au",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

afterEach(() => {
  publicPromoLimiter.reset();
});

describe("POST /api/public/membership-promo", () => {
  it("does not need a login token and returns $0 due today for AILAUNCH", async () => {
    const res = await call({ code: "AILAUNCH", level: "standard" });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; data: { valid: boolean; dueToday: number; discountType: string } };
    expect(json.success).toBe(true);
    expect(json.data).toMatchObject({ valid: true, discountType: "FREE_MONTHS", dueToday: 0 });
    expect(JSON.stringify(json)).not.toMatch(/token|stripe|customer/i);
  });

  it("refuses a request that did not come from this site", async () => {
    const res = await call({ code: "AILAUNCH", level: "standard" }, { origin: "https://evil.example" });
    expect(res.status).toBe(403);
  });

  it("rate limits a single address", async () => {
    let status = 0;
    for (let i = 0; i < 31; i++) {
      status = (await call({ code: "NOPE", level: "elite" }, { "x-real-ip": "203.0.113.5" })).status;
    }
    expect(status).toBe(429);
  });
});
