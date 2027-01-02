"use client";

import { usePortalHome } from "@/components/customer/home3d/PortalHomeContext";
import { ButtonLink, Skeleton } from "@/components/customer/portal/PortalParts";
import { balanceCents, formatCents, isDepositDue, isOpen, type Quote } from "@/lib/quotes";

/** The accepted quote if there is one, otherwise the newest one still open. */
export function quoteToPay(quotes: Quote[]): Quote | null {
  const newest = [...quotes].sort((a, b) => b.version - a.version || b.createdAt.localeCompare(a.createdAt));
  return newest.find((q) => q.status === "ACCEPTED") ?? newest.find((q) => isOpen(q)) ?? null;
}

/** Total, deposit and balance straight from the customer's own quote. Hidden when there is no quote. */
export function PaymentPlan() {
  const { quotes } = usePortalHome();
  if (quotes === null) return <Skeleton className="h-44" />;
  const q = quoteToPay(quotes);
  if (!q) return null;
  const accepted = q.status === "ACCEPTED";
  const due = isDepositDue(q);

  return (
    <section className="hp-card">
      <div className="hp-head">
        <div>
          <h2 className="hp-h2">{accepted ? "Your system" : "Your quote is ready"}</h2>
          <p>
            {q.title}, quote {q.number}
          </p>
        </div>
        <ButtonLink href="/customers/pricing" variant={due || !accepted ? "primary" : "quiet"}>
          {due ? "Pay my deposit" : accepted ? "View my quote" : "Review and accept"}
        </ButtonLink>
      </div>
      <dl className="hp-money">
        <div>
          <dt>Total price</dt>
          <dd>{formatCents(q.totalCents)}</dd>
          {q.stcDiscountCents + q.rebateCents > 0 ? <small>After your rebates</small> : null}
        </div>
        <div>
          <dt>Deposit</dt>
          <dd>{formatCents(q.depositCents)}</dd>
          <small>{q.depositPaidAt ? "Paid" : due ? "Ready to pay" : "When you accept"}</small>
        </div>
        <div>
          <dt>Balance</dt>
          <dd>{formatCents(balanceCents(q))}</dd>
          <small>After your deposit</small>
        </div>
      </dl>
    </section>
  );
}
