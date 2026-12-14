/** Published launch code. The server still re-checks it before any charge. */
export const LAUNCH_PROMO_CODE = "AILAUNCH";

export type PromoValidation =
  | {
      available: true;
      valid: true;
      code: string;
      summary: string;
      discountType: "FREE_MONTHS" | "PERCENT_OFF";
      freeMonths: number;
      percentOff: number | null;
    }
  | { available: true; valid: false; message: string }
  | { available: false };

export type UnsignedDue =
  | { showAmount: true; dueToday: number; freeMonths: number; line: string | null; note: string | null }
  | { showAmount: false; note: string };

/**
 * What a signed-out checkout should show for "due today".
 * A code that could not be checked must not look like the full monthly price is due.
 */
export function unsignedDueToday(
  monthlyInc: number,
  code: string,
  validation: PromoValidation,
): UnsignedDue {
  const trimmed = code.trim().toUpperCase();
  if (validation.available && validation.valid) {
    if (validation.discountType === "FREE_MONTHS" && validation.freeMonths > 0) {
      return {
        showAmount: true,
        dueToday: 0,
        freeMonths: validation.freeMonths,
        line: validation.summary,
        note: null,
      };
    }
    if (validation.discountType === "PERCENT_OFF" && validation.percentOff) {
      return {
        showAmount: true,
        dueToday: Math.round(monthlyInc * (1 - validation.percentOff / 100) * 100) / 100,
        freeMonths: 0,
        line: validation.summary,
        note: null,
      };
    }
  }
  if (validation.available && !validation.valid) {
    return { showAmount: false, note: validation.message };
  }
  if (trimmed === LAUNCH_PROMO_CODE) {
    return {
      showAmount: false,
      note: "AILAUNCH is the launch offer for a free first month. We'll confirm the code when you sign in. Nothing is charged on this page.",
    };
  }
  if (trimmed) {
    return {
      showAmount: false,
      note: `We'll check ${trimmed} when you sign in. Nothing is charged on this page.`,
    };
  }
  return {
    showAmount: false,
    note: "Sign in to see what you pay today. Nothing is charged on this page until then.",
  };
}
