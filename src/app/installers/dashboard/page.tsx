import { redirect } from "next/navigation";

export default function InstallerDashboardIndexPage() {
  redirect("/installers/dashboard/today");
}
