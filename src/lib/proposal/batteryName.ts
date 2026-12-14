/**
 * Pack size written in a battery model name.
 *
 * "SAJ B2 9.6kWh (2 × 5.0 kWh modules)" is a 9.6 kWh pack. The 5.0 is one
 * module, so a figure after a multiply sign or inside parentheses is ignored.
 * When the name only states a module size, this returns undefined and the
 * caller keeps the quoted usable kWh.
 */
export function packKwhFromBatteryName(model: string | null | undefined): number | undefined {
  if (!model) return undefined;
  const pack: number[] = [];
  for (const match of model.matchAll(/(\d+(?:\.\d+)?)\s*kWh/gi)) {
    const at = match.index ?? 0;
    const before = model.slice(Math.max(0, at - 6), at);
    if (/[×x]\s*$/i.test(before)) continue;
    const prior = model.slice(0, at);
    const open = prior.length - prior.replace(/\(/g, "").length;
    const close = prior.length - prior.replace(/\)/g, "").length;
    if (open !== close) continue;
    const value = Number.parseFloat(match[1] ?? "");
    if (Number.isFinite(value) && value > 0) pack.push(value);
  }
  if (!pack.length) return undefined;
  return Math.max(...pack);
}
