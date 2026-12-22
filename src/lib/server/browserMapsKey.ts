import { connection } from "next/server";

/**
 * The Google Maps key the browser uses, read from the server's .env when the
 * page is requested.
 *
 * Browser code can't read `process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
 * itself: Next.js writes NEXT_PUBLIC_ values in at build time, and the build
 * runs in CodeBuild, which has no .env. The site then went live with no key
 * and Google stamped the map "For development purposes only" (Dec 2026).
 * Server components call this and hand the key down as a prop.
 *
 * Never falls back to GOOGLE_MAPS_API_KEY: that one is for server calls only
 * and must not reach the browser.
 */
export async function getBrowserMapsKey(): Promise<string> {
  // Wait for a real request, so the page is never prerendered without a key.
  await connection();
  // Looked up by a variable name so the build can't write a value in here.
  const name = "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY";
  const key = process.env[name]?.trim() ?? "";
  if (!key) console.error(`${name} is not set: Google Maps will show its development watermark.`);
  return key;
}
