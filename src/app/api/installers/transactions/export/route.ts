import { NextResponse } from "next/server";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";

/** CSV of the installer's transactions for their accountant. */
export async function GET() {
  const res = await backendAuthedFetch("installer", "/installer-transactions/export.csv", { headers: { Accept: "text/csv" } });
  if (res instanceof NextResponse) return res;
  return new NextResponse(await res.text(), {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="easylink-transactions.csv"',
    },
  });
}
