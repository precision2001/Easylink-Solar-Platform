/**
 * Installer screens that are built from the designs but not yet connected to
 * the installer's own data. Everything they show — people, jobs, payouts,
 * counts — is example content, so the layout labels them (InstallerChrome).
 *
 * When a screen is wired to real data, delete its line here and the notice
 * disappears. Keep this list honest: a live screen marked "sample" erodes
 * trust as much as a sample screen passed off as live.
 */
const GENERIC =
  "This screen isn’t connected to your account yet. The people, jobs and figures on it are examples, not your data.";

export const PREVIEW_SCREENS: Record<string, string> = {
  "/installers/dashboard/ai-assistant": GENERIC,
  "/installers/dashboard/solar-designer":
    "The installer solar designer isn’t connected to your customers yet. The customer, roof and quote shown are examples — don’t send them to customers.",
  "/installers/dashboard/service-areas":
    "Your service areas list at the top is live and saved. The availability and job-type settings below it are examples and aren’t saved yet.",
  "/installers/dashboard/documents": GENERIC,
  "/installers/dashboard/plan":
    "Membership details aren’t connected yet. The plan, usage and prices shown are examples.",
  "/installers/dashboard/inbox": GENERIC,
  "/installers/dashboard/campaigns": GENERIC,
  "/installers/dashboard/ai-agents":
    "Your business phone number at the top is live. The AI agents, routing and limits below are examples until the agents are switched on.",
};

/** The notice for this route, or undefined for a screen that shows real data. */
export function previewNoticeFor(pathname: string | null): string | undefined {
  if (!pathname) return undefined;
  const hit = Object.keys(PREVIEW_SCREENS)
    .filter((route) => pathname === route || pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  return hit ? PREVIEW_SCREENS[hit] : undefined;
}
