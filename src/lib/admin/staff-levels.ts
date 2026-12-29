/** EasyLink staff levels, as the server enforces them (solar_panel_backend staff-levels/level-rules.ts). */
export type StaffLevel = "OWNER" | "MANAGER" | "SUPPORT" | "FINANCE" | "VIEWER";
export const LEVELS: { key: StaffLevel; label: string; can: string }[] = [
  { key: "OWNER", label: "Owner", can: "Everything, including who has access." },
  { key: "MANAGER", label: "Manager", can: "Everything except staff access, approving or paying installers, and refunds." },
  { key: "SUPPORT", label: "Support", can: "Leads, customers, jobs, messages, installer notes and password resets. Can't see payout runs or job profit." },
  { key: "FINANCE", label: "Finance", can: "Payments, payouts, refunds, orders, invoices and plans. Can look at everything else." },
  { key: "VIEWER", label: "Viewer", can: "Can look, can't change anything." },
];
export const levelLabel = (l: string) => LEVELS.find((x) => x.key === l)?.label ?? l;
export const maySendMoney = (l: StaffLevel | null) => l === "OWNER" || l === "FINANCE";
export const mayStartRun = (l: StaffLevel | null) => maySendMoney(l) || l === "MANAGER";
