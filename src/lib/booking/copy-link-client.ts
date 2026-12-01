/**
 * Browser helper for staff screens: fetch one customer's personal booking
 * link and copy it. The server only returns a link for a lead the signed-in
 * person can open.
 */
export type StaffPortal = "admin" | "installer";

export async function fetchLeadBookingLink(portal: StaffPortal, leadId: string): Promise<string> {
  const base = portal === "admin" ? "/api/admin/booking-link/leads" : "/api/installers/booking-link/leads";
  const r = await fetch(`${base}?leadId=${encodeURIComponent(leadId)}`, { cache: "no-store" });
  const j = (await r.json().catch(() => ({}))) as { data?: { link?: string }; message?: string };
  if (!r.ok || !j.data?.link) throw new Error(j.message || "Couldn't get the booking link.");
  return j.data.link;
}

/** Copies the customer's booking link; resolves to the link. */
export async function copyLeadBookingLink(portal: StaffPortal, leadId: string): Promise<string> {
  const link = await fetchLeadBookingLink(portal, leadId);
  await navigator.clipboard.writeText(link);
  return link;
}
