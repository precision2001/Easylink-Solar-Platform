import { NextResponse } from "next/server";
import { whoAmI } from "@/lib/booking/portal-auth";
import { getBrowserMapsKey } from "@/lib/server/browserMapsKey";

/**
 * The Maps browser key for the portal's 3D view of the customer's own address.
 * It is the same public key /designs hands to the page, given only to a
 * signed-in customer. CUSTOMER_HOME_MAP=0 in the server's .env turns the view
 * off (the portal then shows the example 3D home).
 */
export async function GET() {
  const me = await whoAmI("customer");
  if (!me) return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  const off = process.env["CUSTOMER_HOME_MAP"]?.trim() === "0";
  return NextResponse.json({ data: { key: off ? "" : await getBrowserMapsKey() } }, { headers: { "Cache-Control": "no-store" } });
}
