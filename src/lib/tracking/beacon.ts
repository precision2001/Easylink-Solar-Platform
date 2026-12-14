/** A path we are willing to record. Query strings are dropped so a token in the URL is not stored. */
export function beaconPath(pathname: string): string | null {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || path.length > 120) return null;
  return path;
}
