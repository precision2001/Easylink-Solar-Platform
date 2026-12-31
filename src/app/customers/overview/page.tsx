import { redirect } from "next/navigation";

/** The old address of the customer's Home, kept for saved links. */
export default function CustomerOverviewPage() {
  redirect("/customers/dashboard");
}
