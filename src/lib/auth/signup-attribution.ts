/**
 * Referral and return-path values that ride along with a signup.
 * They are never form fields. A referral that cannot satisfy the schema is
 * dropped so a stale or short code cannot block creating the account.
 */
export function signupAttribution(params: {
  get(name: string): string | null;
}): { referralCode?: string; from?: string } {
  const referralCode = params.get("ref")?.trim() ?? "";
  const from = params.get("from")?.trim() ?? "";
  return {
    ...(referralCode.length >= 4 && referralCode.length <= 32
      ? { referralCode }
      : {}),
    ...(from.length > 0 && from.length <= 2048 ? { from } : {}),
  };
}

/** Copy shown after a successful create. Email still has to be verified. */
export function signupSuccessMessage(
  apiMessage: string | undefined,
  hasReturn: boolean,
): string {
  const fallback = hasReturn
    ? "Account created. Check your email to verify it, then sign in to continue where you left off."
    : "Account created. Check your email to verify it, then sign in.";
  const api = apiMessage?.trim();
  if (!api) return fallback;
  if (/email|verify/i.test(api)) return api;
  return `${api} Check your email to verify it, then sign in.`;
}
