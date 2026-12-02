import type { Metadata } from "next";
import { BookingFlow } from "@/components/booking/BookingFlow";

export const metadata: Metadata = {
  title: "Book a free site visit | EasyLink Solar",
  description: "Pick a time for a free solar and battery site visit or a call back from an EasyLink Solar specialist.",
  alternates: { canonical: "/book" },
};

type Props = { searchParams: Promise<{ i?: string | string[]; kind?: string | string[]; note?: string | string[] }> };

/**
 * easylinksolar.com.au/book (public), or /book?i=<token> (an installer's own link).
 * ?kind= opens on that kind when it is offered; ?note= pre-fills the notes box
 * (e.g. the customer page's drone-cleaning card), capped at 300 characters.
 */
export default async function BookPage({ searchParams }: Props) {
  const { i, kind, note } = await searchParams;
  const k = kind === "CALLBACK" || kind === "SITE_VISIT" || kind === "SERVICE" ? kind : null;
  const n = typeof note === "string" ? note.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 300) : "";
  return <BookingFlow installerToken={typeof i === "string" ? i : null} initialKind={k} initialNotes={n} />;
}
