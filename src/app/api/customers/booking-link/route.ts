import { NextResponse } from "next/server";
import { bookingLinkFor, bookingLinksConfigured, makeLinkToken } from "@/lib/booking/link-token";
import { whoAmI } from "@/lib/booking/portal-auth";
import { KIND_TEXT, sayWhen } from "@/lib/booking/rules";
import { bookingServiceConfigured, BookingError, findLead, findOrCreateLead, upcomingBookingForLead } from "@/lib/booking/service";
import { loadBookingSettings } from "@/lib/booking/settings-store";

export const runtime = "nodejs";

/**
 * Customer portal > Book a time: the signed-in customer's own booking token,
 * so bookings attach to their EasyLink record. Creates the record if the
 * customer has an account but no enquiry yet.
 */
export async function GET(req: Request) {
  // ?summary=1 → for the portal's "next step" cards: never creates a record.
  const summary = new URL(req.url).searchParams.get("summary") === "1";
  const me = await whoAmI("customer");
  if (!me) return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  if (!bookingServiceConfigured() || !bookingLinksConfigured()) {
    return NextResponse.json({ message: "Online booking isn't available yet. Please call us." }, { status: 503 });
  }
  try {
    let lead = await findLead(me.phone, me.email);
    if (summary) {
      const settings = await loadBookingSettings();
      const open = settings.live && (settings.kinds.SITE_VISIT.enabled || settings.kinds.CALLBACK.enabled);
      const next = lead ? await upcomingBookingForLead(lead.id).catch(() => null) : null;
      return NextResponse.json({
        data: {
          open,
          booking: next
            ? { label: KIND_TEXT[next.kind].label, kind: next.kind, when: sayWhen(next.startAt), manageUrl: bookingLinkFor({ type: "booking", id: next.id }) }
            : null,
        },
      });
    }
    if (!lead && me.email && me.phone) {
      lead = (
        await findOrCreateLead(
          { name: [me.firstName, me.lastName].filter(Boolean).join(" ") || "Customer", phone: me.phone, email: me.email, address: "", smsOk: false },
          "Customer portal - booking",
        )
      ).lead;
    }
    if (!lead) return NextResponse.json({ data: { token: null } });
    return NextResponse.json({ data: { token: makeLinkToken({ type: "lead", id: lead.id }) } });
  } catch (e) {
    const status = e instanceof BookingError ? e.status : 502;
    return NextResponse.json({ message: "Couldn't open booking. Please try again or call us." }, { status });
  }
}
