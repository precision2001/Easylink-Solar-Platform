/**
 * Installer screens that are built from the designs but not yet connected to
 * the installer's own data. Everything they show — people, jobs, payouts,
 * counts — is example content, so the layout labels them (InstallerChrome).
 *
 * When a screen is wired to real data, delete its line here and the notice
 * disappears. Keep this list honest: a live screen marked "sample" erodes
 * trust as much as a sample screen passed off as live.
 *
 * Every installer screen is on real data as of 13 Dec 2026, so the list is empty.
 */
export const PREVIEW_SCREENS: Record<string, string> = {};

/** The notice for this route, or undefined for a screen that shows real data. */
export function previewNoticeFor(pathname: string | null): string | undefined {
  if (!pathname) return undefined;
  const hit = Object.keys(PREVIEW_SCREENS)
    .filter((route) => pathname === route || pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  return hit ? PREVIEW_SCREENS[hit] : undefined;
}
