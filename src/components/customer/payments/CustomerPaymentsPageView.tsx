"use client";

import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { useCallback, useEffect, useState } from "react";
import {
  CUSTOMER_PAYMENT_STATUS_LABELS,
  fetchCustomerPayments,
  formatPaymentAmount,
  type CustomerPayment,
  type PaymentStatus,
} from "@/lib/customers/payments";
import { MyOrders } from "@/components/cart/MyOrders";
import { PaymentPlan } from "@/components/customer/payments/PaymentPlan";
import { ButtonLink, EmptyCard, Skeleton } from "@/components/customer/portal/PortalParts";

const STATUS_TONE: Record<PaymentStatus, string> = {
  PAID: "good",
  PENDING: "wait",
  FAILED: "bad",
  CANCELLED: "plain",
  REFUNDED: "plain",
};

const KIND_LABEL: Record<CustomerPayment["kind"], string> = {
  SERVICE: "Installer service",
  PRODUCT_ORDER: "Product order",
  // Added after this page was written: fixed-price website packages,
  // and the deposit taken against an accepted quote.
  AD_QUOTE: "Quote package",
  QUOTE_DEPOSIT: "Deposit",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-AU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function CustomerPaymentsPageView() {
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal: { cancelled: boolean }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCustomerPayments({ limit: 100 });
      if (!signal.cancelled) setPayments(data);
    } catch (err) {
      if (!signal.cancelled) {
        setError(err instanceof Error ? err.message : "Could not load your payments");
      }
    } finally {
      if (!signal.cancelled) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    void load(signal);
    return () => {
      signal.cancelled = true;
    };
  }, [load]);

  return (
    <div className="flex flex-col">
      <main className="flex w-full flex-1 flex-col">
        <PortalPageHeader title="Payments" intro="What your system costs, what you've paid and every receipt, in one place." />
        <PaymentPlan />

        {loading ? (
          <Skeleton className="h-40" />
        ) : error ? (
          <EmptyCard
            icon="payments"
            title="We couldn't load your payments"
            actions={
              <button type="button" className="hp-btn" onClick={() => void load({ cancelled: false })}>
                Try again
              </button>
            }
          >
            {error}
          </EmptyCard>
        ) : payments.length === 0 ? (
          <EmptyCard icon="payments" title="No payments yet" actions={<ButtonLink href="/customers/products" variant="dark">Browse products</ButtonLink>}>
            Your deposit, product orders and any charge from your installer will be listed here with a receipt.
          </EmptyCard>
        ) : (
          <section className="hp-card">
            <div className="hp-head">
              <h2 className="hp-h2">Payment history</h2>
            </div>
            <ul className="hp-pays">
              {payments.map((payment) => (
                <li key={payment.id}>
                  <div className="min-w-0">
                    <b>{payment.description}</b>
                    <span>
                      {KIND_LABEL[payment.kind]}, {formatDate(payment.paidAt ?? payment.createdAt)}
                    </span>
                    {payment.receiptUrl ? (
                      <a href={payment.receiptUrl} target="_blank" rel="noopener noreferrer" className="hp-text-link ml-4">
                        Receipt
                      </a>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <div className="hp-amt">{formatPaymentAmount(payment)}</div>
                    <span className="hp-pill" data-tone={STATUS_TONE[payment.status]}>
                      {CUSTOMER_PAYMENT_STATUS_LABELS[payment.status]}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <MyOrders portal="customer" />
      </main>
    </div>
  );
}
