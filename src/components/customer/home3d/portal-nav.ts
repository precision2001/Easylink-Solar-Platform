import type { PortalIconName } from "@/components/customer/portal/PortalIcon";
import type { CustomerPortalNavKey } from "@/utils/constant";

/** One menu for every customer page: seven places in the home, each with its pages. */
export type PortalPage = { key: CustomerPortalNavKey | "review" | "connect"; label: string; href: string; soon?: boolean };
export type PortalPlace = { label: string; short?: string; icon: PortalIconName; pages: PortalPage[] };

export const PORTAL_PLACES: PortalPlace[] = [
  { label: "My home", short: "Home", icon: "home", pages: [{ key: "dashboard", label: "Home", href: "/customers/dashboard" }] },
  {
    label: "Design", icon: "design",
    pages: [
      { key: "designs", label: "My design", href: "/customers/design" },
      { key: "ar", label: "See it on my home", href: "/customers/see-it" },
      { key: "works", label: "Additional works", href: "/customers/works" },
    ],
  },
  {
    label: "Price", icon: "dollar",
    pages: [
      { key: "pricing", label: "Price and rebates", href: "/customers/pricing" },
      { key: "products", label: "Products", href: "/customers/products" },
      { key: "payments", label: "Payments", href: "/customers/payments" },
    ],
  },
  {
    label: "Install", icon: "project",
    pages: [
      { key: "project", label: "My project", href: "/customers/project" },
      { key: "installer", label: "My installer", href: "/customers/installer" },
      { key: "book", label: "Book a time", href: "/customers/book" },
      { key: "review", label: "Review", href: "/customers/review" },
    ],
  },
  {
    label: "Energy", icon: "bolt",
    pages: [
      { key: "energy", label: "My energy", href: "/customers/energy" },
      { key: "vpp", label: "VPP", href: "/customers/vpp", soon: true },
      { key: "coach", label: "Energy coach", href: "/customers/energy-coach", soon: true },
      { key: "maintenance", label: "Maintenance", href: "/customers/solar-maintenance" },
    ],
  },
  { label: "Connect", icon: "plug", pages: [{ key: "connect", label: "Connect and monitor", href: "/customers/connect" }] },
  {
    label: "Help", icon: "messages",
    pages: [
      { key: "messages", label: "Messages", href: "/customers/messages" },
      { key: "voice", label: "Talk to EasyLink AI", href: "/customers/voice" },
      { key: "privacy", label: "My data and consent", href: "/customers/privacy" },
      { key: "profile", label: "My account", href: "/customers/profile" },
    ],
  },
];

/** The place and page for an address; null for pages outside the signed-in portal (landing, sign in). */
export function portalPageFor(pathname: string | null): { place: PortalPlace; page: PortalPage } | null {
  const path = (pathname ?? "").replace(/\/+$/, "");
  for (const place of PORTAL_PLACES) {
    for (const page of place.pages) if (path === page.href || path.startsWith(`${page.href}/`)) return { place, page };
  }
  return null;
}
