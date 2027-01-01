import type { ReactNode } from "react";
import { QuoteStatusChip } from "@/components/quotes/QuoteParts";
import { balanceCents, depositLabel, expiresInText, formatCents, formatQuoteDate, isOpen, lineCategoryLabel, quoteAddress, quoteLines, quoteVersionLabel, type Quote, type QuoteLine } from "@/lib/quotes";

const COLOURS = ["#ffb300", "#2563eb", "#0ea5a4", "#7c5cff", "#f97316", "#475a86", "#0284c7", "#b45309"];
const nameOf = (l: QuoteLine) => [l.brand && !l.name.toLowerCase().startsWith(l.brand.toLowerCase()) ? l.brand : null, l.name].filter(Boolean).join(" ");

/** A quote for the customer: the whole price as one bar, cut into what it buys, with the government's share taken off the end. */
export function CustomerQuoteView({ quote, children }: { quote: Quote; children: ReactNode }) {
  const { equipment, extras } = quoteLines(quote);
  const lines = [...equipment, ...extras];
  const off = quote.stcDiscountCents + quote.rebateCents;
  const whole = Math.max(quote.subtotalCents, lines.reduce((s, l) => s + l.totalCents, 0), 1);
  const pct = (cents: number) => `${Math.max(0, (cents / whole) * 100)}%`;
  const address = quoteAddress(quote);
  const deposit = quote.totalCents > 0 ? Math.min(62, Math.max(44, (quote.depositCents / quote.totalCents) * 100)) : 50;
  return (
    <article className="mq" aria-label={quoteVersionLabel(quote)}>
      <div className="mq-main">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-bold tabular-nums text-[#475569]">{quoteVersionLabel(quote)}</span>
            <QuoteStatusChip quote={quote} />
          </div>
          <h3>{quote.title}</h3>
          <p className="mq-meta">
            {address ? <>{address}<br /></> : null}
            Valid until {formatQuoteDate(quote.validUntil)}{isOpen(quote) ? `. ${expiresInText(quote.validUntil)}` : ""}
          </p>
        </header>
        <div>
          <div className="mq-bar" role="img" aria-label={`${formatCents(quote.subtotalCents)} before discounts, ${formatCents(off)} taken off, ${formatCents(quote.totalCents)} to pay`}>
            {lines.length ? lines.map((l, i) => <i key={i} style={{ "--w": pct(l.totalCents), "--c": COLOURS[i % COLOURS.length], animationDelay: `${i * 90}ms` } as React.CSSProperties} />) : <i style={{ "--w": "100%", "--c": COLOURS[0] } as React.CSSProperties} />}
            {off > 0 ? <span className="mq-off" style={{ "--w": pct(off) } as React.CSSProperties}>{off / whole > 0.14 ? "Taken off" : ""}</span> : null}
          </div>
          <p className="mq-scale">
            <span>Full price <b>{formatCents(quote.subtotalCents)}</b></span>
            {off > 0 ? <span className="off">STCs and rebates <b>−{formatCents(off)}</b></span> : null}
          </p>
        </div>
        {lines.length ? (
          <ul className="mq-items">
            {lines.map((l, i) => (
              <li key={i} style={{ "--c": COLOURS[i % COLOURS.length] } as React.CSSProperties}>
                <i />
                <span><b>{nameOf(l)}</b><small>{l.category && lineCategoryLabel(l.category) !== "Item" ? lineCategoryLabel(l.category) : "Installation and extras"}{l.quantity > 1 ? `, ${l.quantity} at ${formatCents(l.unitPriceCents)} each` : ""}</small></span>
                <span className="amt">{formatCents(l.totalCents)}</span>
              </li>
            ))}
            {quote.stcDiscountCents > 0 ? <li className="less" style={{ "--c": "#15803d" } as React.CSSProperties}><i /><span><b>STC discount</b><small>Federal small-scale technology certificates, already applied</small></span><span className="amt">−{formatCents(quote.stcDiscountCents)}</span></li> : null}
            {quote.rebateCents > 0 ? <li className="less" style={{ "--c": "#15803d" } as React.CSSProperties}><i /><span><b>Rebates</b></span><span className="amt">−{formatCents(quote.rebateCents)}</span></li> : null}
          </ul>
        ) : (
          <p className="mq-meta">The itemised list isn&rsquo;t available for this version. The price here is the full quoted price.</p>
        )}
        {quote.notes?.trim() ? <div><b className="text-[16px]">Notes from EasyLink</b><p className="mq-meta whitespace-pre-wrap">{quote.notes}</p></div> : null}
      </div>
      <div className="mq-pay">
        <header><span>You pay, including GST</span><b>{formatCents(quote.totalCents)}</b></header>
        <div className="mq-split" style={{ "--dep": `${deposit}%` } as React.CSSProperties}>
          <div><span>{depositLabel(quote)}</span><strong>{formatCents(quote.depositCents)}</strong><span>{quote.depositPaidAt ? `Paid ${formatQuoteDate(quote.depositPaidAt)}` : "When you accept"}</span></div>
          <div><span>Balance</span><strong>{formatCents(balanceCents(quote))}</strong><span>On completion</span></div>
        </div>
        <div className="mq-do">{children}</div>
      </div>
    </article>
  );
}
