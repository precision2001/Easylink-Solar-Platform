import { NextResponse } from "next/server";
import type { BrowserSettings } from "@/lib/public/browserSettings";

/** Read when asked, never at build time: the build server has no .env. */
export const dynamic = "force-dynamic";

/** Looked up by a variable name so the build can't write a value in here. */
function setting(name: string): string {
  return process.env[name]?.trim() ?? "";
}

/**
 * The settings browser code needs, read from the server's .env.
 *
 * Everything returned here is public. Add a setting by name only, and never
 * one that is a secret.
 */
export async function GET() {
  const settings: BrowserSettings = {
    backendApiBaseUrl: setting("NEXT_PUBLIC_BACKEND_API_BASE_URL").replace(/\/$/, ""),
    googleClientId: setting("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),
    livekitUrl: setting("NEXT_PUBLIC_LIVEKIT_URL"),
    // Clarity project IDs are public (they appear in the page's script tag); the stats tokens are not and stay on the backend.
    clarityWebsiteId: setting("CLARITY_WEBSITE_ID") || setting("NEXT_PUBLIC_CLARITY_PROJECT_ID"),
    clarityPortalsId: setting("CLARITY_PORTALS_ID"),
  };
  return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
}
