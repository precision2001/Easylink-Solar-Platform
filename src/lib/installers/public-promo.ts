/**
 * Promo codes a signed-out visitor may check. The paid checkout still asks
 * the backend, which re-checks the code before Stripe charges anything.
 * Anything not listed here is simply "not valid" — the response never names
 * other codes, who they belong to, or how many times they have been used.
 */
import { createRateLimiter } from "@/lib/server/rate-limit";

const LAUNCH = {
  code: "AILAUNCH",
  summary: "First month free",
  discountType: "FREE_MONTHS" as const,
  freeMonths: 1,
  percentOff: null,
};

const LEVELS = new Set(["standard", "pro", "elite"]);

/** Enough for someone comparing levels, not for scraping. */
export const publicPromoLimiter = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

export type PublicPromoResult =
  | {
      valid: true;
      code: string;
      summary: string;
      discountType: "FREE_MONTHS" | "PERCENT_OFF";
      freeMonths: number;
      percentOff: number | null;
      /** Inc-GST amount charged today. A free month is 0. */
      dueToday: number;
    }
  | { valid: false; message: string };

export function quotePublicPromo(input: {
  code: unknown;
  level: unknown;
}): { status: number; body: { success?: boolean; message?: string; data?: PublicPromoResult } } {
  const level = typeof input.level === "string" ? input.level.trim().toLowerCase() : "";
  if (!LEVELS.has(level)) {
    return { status: 400, body: { message: "Choose a membership level." } };
  }
  const code = typeof input.code === "string" ? input.code.trim().toUpperCase() : "";
  if (!code) {
    return { status: 400, body: { message: "Enter a promotion code." } };
  }
  if (code !== LAUNCH.code) {
    return {
      status: 200,
      body: { success: true, data: { valid: false, message: "That code is not valid." } },
    };
  }
  return {
    status: 200,
    body: {
      success: true,
      data: {
        valid: true,
        code: LAUNCH.code,
        summary: LAUNCH.summary,
        discountType: LAUNCH.discountType,
        freeMonths: LAUNCH.freeMonths,
        percentOff: LAUNCH.percentOff,
        dueToday: 0,
      },
    },
  };
}
