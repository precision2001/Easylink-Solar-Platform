/**
 * "Connect and monitor": the customer plugs in their inverter, battery and VPP
 * interest, and EasyLink gets one request. There is no device link or VPP
 * enrolment on the server yet, so this goes through the same contact-lead route
 * as the maintenance request, and nothing here says a device is connected.
 * App passwords are never asked for.
 */
export type PlugKey = "inverter" | "battery" | "vpp";

export const MAKERS: Record<"inverter" | "battery", readonly string[]> = {
  inverter: ["Sungrow", "Fox ESS", "GoodWe", "Fronius", "SolarEdge", "Sigenergy", "ESY Sunhome", "Another maker"],
  battery: ["Tesla", "Sungrow", "Fox ESS", "GoodWe", "AlphaESS", "Sigenergy", "ESY Sunhome", "Another maker"],
};
export const KEEP_BACK = [20, 30, 50] as const;

export type ConnectForm = {
  plugged: Record<PlugKey, boolean>;
  inverterMaker: string;
  inverterModel: string;
  batteryMaker: string;
  batteryModel: string;
  /** Battery charge the customer wants kept for their own home, %. */
  keepBack: number;
  watchAlerts: boolean;
  shareReadings: boolean;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
};
export type ConnectErrors = Partial<Record<"plugged" | "inverterMaker" | "batteryMaker" | "shareReadings" | "firstName" | "lastName" | "phone" | "email", string>>;

export function validateConnect(f: ConnectForm): ConnectErrors {
  const e: ConnectErrors = {};
  if (!Object.values(f.plugged).some(Boolean)) e.plugged = "Plug in at least one: your inverter, battery or VPP.";
  if (f.plugged.inverter && !f.inverterMaker) e.inverterMaker = "Choose who made your inverter.";
  if (f.plugged.battery && !f.batteryMaker) e.batteryMaker = "Choose who made your battery.";
  if (!f.firstName.trim()) e.firstName = "Enter your first name.";
  if (!f.lastName.trim()) e.lastName = "Enter your last name.";
  const digits = f.phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) e.phone = "Enter a phone number we can reach you on.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter an email address like name@example.com.";
  if (!f.shareReadings) e.shareReadings = "Tick this so EasyLink can set up the link and contact you.";
  return e;
}

export function buildConnectPayload(f: ConnectForm) {
  const device = (maker: string, model: string) => [maker, model.trim()].filter(Boolean).join(", ");
  const lines = ["Connect and monitor request — customer portal"];
  if (f.plugged.inverter) lines.push(`Inverter: ${device(f.inverterMaker, f.inverterModel)}`);
  if (f.plugged.battery) lines.push(`Battery: ${device(f.batteryMaker, f.batteryModel)}`);
  if (f.plugged.vpp) lines.push(`VPP (coming soon): contact them when it opens. They'd keep at least ${f.keepBack}% of the battery for the home.`);
  lines.push(`Fault alerts: ${f.watchAlerts ? "yes" : "no"}`, `Phone: ${f.phone.trim()}`);
  if (f.address.trim()) lines.push(`Property: ${f.address.trim()}`);
  lines.push("", "The customer agreed to EasyLink reading this system's data to set up monitoring, and to being contacted about this request.");
  if (f.plugged.vpp) lines.push("They have NOT agreed to anyone controlling the battery. That needs the VPP's own agreement.");
  return { firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), mobile: f.phone.trim(), address: f.address.trim(), message: lines.join("\n") };
}

export async function sendConnectRequest(f: ConnectForm, fetcher: typeof fetch = fetch): Promise<void> {
  const res = await fetcher("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(buildConnectPayload(f)) });
  const json = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(json.message || "We couldn't send your request. Please try again.");
}

/** The maker as it's listed here, from a product's brand or name. */
export function knownMaker(kind: "inverter" | "battery", text: string | null | undefined): string {
  const t = (text ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return t ? MAKERS[kind].find((m) => t.includes(m.toLowerCase().replace(/[^a-z]/g, ""))) ?? "" : "";
}
