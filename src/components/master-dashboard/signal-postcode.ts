/** How a postcode is drawn on Ops Signals. An IP postcode is the city centre and is marked approximate. */
export function signalPostcodeLabel(
  postcode: string | null | undefined,
  source: string | null | undefined,
): { text: string; approximate: boolean } | null {
  if (typeof postcode !== "string") return null;
  const code = postcode.trim();
  if (!/^\d{4}$/.test(code)) return null;
  const approximate = source === "ip";
  return { text: approximate ? `~${code}` : code, approximate };
}
