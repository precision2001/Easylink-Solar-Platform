import { NextResponse } from "next/server";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";
import { connectSignInUrl } from "@/lib/server/connect-federation";

export const dynamic = "force-dynamic";

function page(status: number, message: string) {
  const html = `<!doctype html><meta charset="utf-8"><title>Your phone</title>
<body style="font-family:system-ui,sans-serif;padding:24px;color:#1f2937"><h3 style="margin:0 0 8px">Phone sign-in</h3><p>${message.replace(/[<>&]/g, "")}</p></body>`;
  return new NextResponse(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

/** Signs an installer team member in to their business phone (Amazon Connect softphone), no Connect password. */
export async function GET() {
  const res = await backendAuthedFetch("installer", "/installer-phone/me/login");
  const body = (await res.json().catch(() => null)) as { message?: string; data?: { username?: string } } | null;
  if (!res.ok || !body?.data?.username) return page(res.status || 403, body?.message ?? "Sign in to the installer portal first.");
  try {
    return NextResponse.redirect(await connectSignInUrl(body.data.username, "/ccp-v2/"), 302);
  } catch (err) {
    console.error("[installer-phone-login] federation failed", err);
    return page(502, "The phone sign-in failed. Try again in a minute.");
  }
}
