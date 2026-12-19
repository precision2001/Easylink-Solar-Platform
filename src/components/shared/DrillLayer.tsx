"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  DRILL_EVENT, OPENABLE, drillApi, fmtDate, fmtMoney,
  type DrillFigureStart, type DrillLink, type DrillNode, type DrillStart,
} from "@/lib/drill";

/**
 * The drill-through panel for all three portals. A figure opens its records;
 * each record opens the records above and below it, its audit trail and,
 * for a job, the customer journey back to the first contact and the root.
 * The server checks who is asking at every level.
 */

type Level =
  | { type: "figure"; start: DrillFigureStart; tab: number }
  | { type: "record"; kind: string; id: string; label: string };

type Loaded = { links?: DrillLink[]; node?: DrillNode; error?: string };

const levelLabel = (l: Level) => (l.type === "figure" ? `${l.start.title} ${l.start.value}` : l.label);
const kindName: Record<string, string> = {
  lead: "Job", quote: "Quote", payment: "Payment", payout: "Payout", rcti: "RCTI", call: "Call", document: "Document",
  "kit-order": "Kit order", "site-signoff": "Site sign-off", commissioning: "Commissioning", handover: "Handover pack",
  submission: "Submission", journey: "Journey", campaign: "Campaign", "installer-campaign": "Campaign", "partner-site": "Website",
  org: "Installer business", user: "User", portal: "Portal", invoice: "Invoice",
};

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.message || (r.status === 403 ? "You can’t open this record." : `Couldn’t load this (${r.status})`));
  return b.data as T;
}

export function DrillLayer() {
  const path = usePathname() ?? "";
  const api = drillApi(path);
  const [stack, setStack] = useState<Level[]>([]);
  const [data, setData] = useState<Record<string, Loaded>>({});
  const [msg, setMsg] = useState("");
  const from = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const heading = useRef<HTMLHeadingElement | null>(null);

  const keyOf = (l: Level) => (l.type === "figure" ? `f:${l.start.title}:${l.tab}:${l.start.tabs[l.tab]?.ids.length}` : `r:${l.kind}:${l.id}`);
  const top = stack[stack.length - 1];

  useEffect(() => {
    const onOpen = (e: Event) => {
      const { start, from: el } = (e as CustomEvent<{ start: DrillStart; from: HTMLElement | null }>).detail;
      from.current = el;
      setMsg("");
      setStack([start.type === "figure" ? { type: "figure", start, tab: 0 } : { type: "record", kind: start.kind, id: start.id, label: start.label ?? kindName[start.kind] ?? start.kind }]);
    };
    window.addEventListener(DRILL_EVENT, onOpen);
    return () => window.removeEventListener(DRILL_EVENT, onOpen);
  }, []);

  // Load whatever the top level needs.
  useEffect(() => {
    if (!top || !api) return;
    const k = keyOf(top);
    if (data[k]) return;
    let live = true;
    const load = async (): Promise<Loaded> => {
      if (top.type === "figure") {
        const tab = top.start.tabs[top.tab];
        if (!tab || !tab.ids.length) return { links: [] };
        const links: DrillLink[] = [];
        for (let i = 0; i < tab.ids.length; i += 200) {
          links.push(...(await getJson<DrillLink[]>(`${api}/list/${tab.kind}?ids=${encodeURIComponent(tab.ids.slice(i, i + 200).join(","))}`)));
        }
        return { links };
      }
      return { node: await getJson<DrillNode>(`${api}/node/${top.kind}/${encodeURIComponent(top.id)}`) };
    };
    load().then((v) => live && setData((d) => ({ ...d, [k]: v }))).catch((e: unknown) => live && setData((d) => ({ ...d, [k]: { error: e instanceof Error ? e.message : "Couldn’t load this" } })));
    return () => { live = false; };
  }, [top, api, data]);

  const close = useCallback(() => {
    setStack([]);
    from.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!stack.length) return;
    heading.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>("button, a[href]")].filter((x) => x.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1]!.focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0]!.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [stack.length, close]);

  if (!stack.length || !top) return null;
  const loaded = data[keyOf(top)];
  const levelNo = top.type === "figure" ? (top.start.parts ? "0–2" : "0–1") : String(stack.length + (stack[0]?.type === "figure" && stack[0].start.parts ? 1 : 0));
  const push = (l: DrillLink) => { setMsg(""); setStack((s) => [...s, { type: "record", kind: l.kind, id: l.id, label: l.kind === "journey" ? "Journey" : l.label }]); };

  const rowsForCsv = (): string[][] => {
    if (top.type === "figure") return [["Record", "Detail", "Amount", "Date"], ...(loaded?.links ?? []).map((l) => [l.label, l.sub ?? "", l.cents != null ? String(l.cents / 100) : "", l.at ?? ""])];
    const n = loaded?.node;
    if (!n) return [];
    return [["Section", "Item", "Value"], ...n.fields.map((f) => ["Details", f.label, f.money && typeof f.value === "number" ? String(f.value / 100) : String(f.value ?? "")]), ...n.groups.flatMap((g) => g.items.map((i) => [g.label, i.label, i.cents != null ? String(i.cents / 100) : i.sub ?? ""]))];
  };
  const copyCsv = async () => {
    const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
    try { await navigator.clipboard.writeText(rowsForCsv().map((r) => r.map(q).join(",")).join("\n")); setMsg("Copied as CSV."); } catch { setMsg("Your browser blocked copying."); }
  };

  const LinkRow = ({ l }: { l: DrillLink }) => {
    const opens = OPENABLE.has(l.kind);
    const inner = (
      <>
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold ${opens ? "text-[#1A56DB] underline" : ""}`}>{l.label}</span>
          {(l.sub || l.at) && <span className="block text-[12.5px] text-[#5A6478]">{[l.sub, l.at ? fmtDate(l.at) : null].filter(Boolean).join(" · ")}</span>}
        </span>
        {l.cents != null && <span className="shrink-0 font-semibold tabular-nums">{fmtMoney(l.cents)}</span>}
      </>
    );
    return (
      <li className="border-t border-[#EEF1F7] first:border-t-0">
        {opens ? (
          <button type="button" onClick={() => push(l)} className="flex w-full cursor-pointer items-start gap-3 border-0 bg-transparent px-1 py-2.5 text-left text-[14px] hover:bg-[#F4F6FA]">{inner}</button>
        ) : (
          <div className="flex items-start gap-3 px-1 py-2.5 text-[14px]">{inner}</div>
        )}
      </li>
    );
  };

  return (
    <div className="fixed inset-0 z-[1000]" role="presentation">
      <div className="absolute inset-0 bg-[rgba(10,15,25,.45)]" onClick={close} />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="drill-title" className="absolute right-0 top-0 flex h-full w-full max-w-[760px] flex-col bg-white text-[#0B1324] shadow-2xl">
        <div className="border-b border-[#DCE2EE] px-5 pb-3 pt-4">
          <nav aria-label="Drill-down path" className="mb-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]">
            {stack.map((l, i) => i < stack.length - 1 ? (
              <span key={i} className="flex items-center gap-1.5">
                <button type="button" onClick={() => setStack((s) => s.slice(0, i + 1))} className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-[#1A56DB] underline">{levelLabel(l)}</button>
                <span className="text-[#5A6478]">›</span>
              </span>
            ) : <b key={i}>{levelLabel(l)}</b>)}
          </nav>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="drill-title" ref={heading} tabIndex={-1} className="m-0 text-[20px] font-bold outline-none">
                {top.type === "figure" ? top.start.title : loaded?.node?.title ?? top.label}
                <span className="ml-2 inline-block rounded-full bg-[#F68A0A] px-2 py-0.5 align-middle text-[11.5px] font-bold text-[#2A1500]">Level {levelNo}</span>
              </h2>
              {top.type === "figure" && <div className="mt-1 text-[32px] font-extrabold leading-tight">{top.start.value}</div>}
              <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">{top.type === "figure" ? top.start.formula : loaded?.node?.subtitle ?? kindName[top.kind]}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {stack.length > 1 && <button type="button" onClick={() => setStack((s) => s.slice(0, -1))} className="h-11 cursor-pointer rounded-xl border border-[#DCE2EE] bg-[#F4F6FA] px-3 font-semibold">← Back</button>}
              <button type="button" onClick={close} aria-label="Close" className="h-11 w-11 cursor-pointer rounded-xl border border-[#DCE2EE] bg-[#F4F6FA] text-[18px]">✕</button>
            </div>
          </div>
          {top.type === "figure" && top.start.tabs.length > 1 && (
            <div role="tablist" className="mt-3 flex flex-wrap gap-2">
              {top.start.tabs.map((t, i) => (
                <button key={i} role="tab" aria-selected={i === top.tab} type="button" onClick={() => setStack((s) => [...s.slice(0, -1), { ...top, tab: i }])}
                  className={`h-9 cursor-pointer rounded-full border px-3 text-[13px] font-semibold ${i === top.tab ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#DCE2EE] bg-[#F4F6FA]"}`}>
                  {t.label} ({t.ids.length})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {!api && <p className="text-[14px]">Drill-through works inside the portals only.</p>}
          {loaded?.error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[14px] text-[#7F1D1D]">{loaded.error}</p>}
          {api && !loaded && <p className="text-[14px] text-[#5A6478]">Loading…</p>}

          {top.type === "figure" && (
            <>
              {top.start.missing && <p className="rounded-xl bg-[#FFFBEB] px-4 py-2 text-[13.5px] text-[#78350F]">{top.start.missing}</p>}
              {top.start.parts && (
                <section className="mb-3">
                  <h3 className="m-0 mt-2 text-[15px] font-bold">Level 1 · the parts</h3>
                  <ul className="m-0 mt-1 list-none p-0">
                    {top.start.parts.map((p) => <li key={p.label} className="flex justify-between border-t border-[#EEF1F7] py-2 text-[14px] first:border-t-0"><span>{p.label}</span><b className="tabular-nums">{fmtMoney(p.cents)}</b></li>)}
                    <li className="flex justify-between border-t-2 border-[#0B1324] py-2 text-[14px] font-extrabold"><span>= {top.start.title}</span><span className="tabular-nums">{fmtMoney(top.start.parts.reduce((s, p) => s + p.cents, 0))}</span></li>
                  </ul>
                </section>
              )}
              {loaded?.links && (
                <section>
                  <h3 className="m-0 mt-2 text-[15px] font-bold">Level {top.start.parts ? 2 : 1} · the records</h3>
                  {loaded.links.length === 0 ? <p className="text-[14px] text-[#5A6478]">No records behind this figure for this period.</p> : (
                    <>
                      <ul className="m-0 mt-1 list-none p-0">{loaded.links.map((l) => <LinkRow key={`${l.kind}:${l.id}`} l={l} />)}</ul>
                      <div className="flex justify-between border-t-2 border-[#0B1324] py-2 text-[14px] font-extrabold">
                        <span>{loaded.links.length} record{loaded.links.length === 1 ? "" : "s"}</span>
                        {loaded.links.some((l) => l.cents != null) && <span className="tabular-nums">{fmtMoney(loaded.links.reduce((s, l) => s + (l.cents ?? 0), 0))}</span>}
                      </div>
                      {top.start.tabs[top.tab] && loaded.links.length < top.start.tabs[top.tab]!.ids.length && (
                        <p className="m-0 text-[12.5px] text-[#5A6478]">{top.start.tabs[top.tab]!.ids.length - loaded.links.length} more you don’t have access to.</p>
                      )}
                    </>
                  )}
                </section>
              )}
            </>
          )}

          {top.type === "record" && loaded?.node && (() => {
            const n = loaded.node;
            return (
              <>
                <dl className="m-0 mt-1 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-x-4 gap-y-2 text-[14px]">
                  {n.fields.filter((f) => f.value != null && f.value !== "").map((f) => (
                    <div key={f.label}><dt className="text-[12.5px] text-[#5A6478]">{f.label}</dt><dd className="m-0 font-semibold">{f.money && typeof f.value === "number" ? fmtMoney(f.value) : f.date ? fmtDate(String(f.value)) : String(f.value)}</dd></div>
                  ))}
                </dl>
                {n.text && (
                  <section className="mt-4">
                    <h3 className="m-0 text-[15px] font-bold">{n.text.label}</h3>
                    <p className="mt-1 max-h-[320px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#F4F6FA] p-3 text-[13.5px]">{n.text.body}</p>
                  </section>
                )}
                {n.groups.map((g) => (
                  <section key={g.label} className="mt-4">
                    <h3 className="m-0 text-[15px] font-bold">{g.label}</h3>
                    <ul className="m-0 mt-1 list-none p-0">{g.items.map((l) => <LinkRow key={`${g.label}:${l.kind}:${l.id}:${l.label}`} l={l} />)}</ul>
                    {g.totalCents != null && <div className="flex justify-between border-t-2 border-[#0B1324] py-2 text-[14px] font-extrabold"><span>Total</span><span className="tabular-nums">{fmtMoney(g.totalCents)}</span></div>}
                    {!!g.more && <p className="m-0 text-[12.5px] text-[#5A6478]">and {g.more} more</p>}
                  </section>
                ))}
                {n.up.length > 0 && (
                  <section className="mt-4">
                    <h3 className="m-0 text-[15px] font-bold">{n.kind === "journey" ? "Before the first contact" : "Goes back to"}</h3>
                    <ul className="m-0 mt-1 list-none p-0">{n.up.map((l) => <LinkRow key={`up:${l.kind}:${l.id}`} l={l} />)}</ul>
                  </section>
                )}
                {n.note && <p className={`mt-4 rounded-xl px-4 py-2 text-[13.5px] ${n.root ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F4F6FA] text-[#39445A]"}`}>{n.root ? "✓ " : ""}{n.note}</p>}
                {n.audit && (
                  <section className="mt-4">
                    <h3 className="m-0 text-[15px] font-bold">Audit trail</h3>
                    {n.audit.length === 0 ? <p className="m-0 mt-1 text-[13.5px] text-[#5A6478]">No changes recorded on this record.</p> : (
                      <ol className="m-0 mt-2 list-none border-l-[3px] border-[#F68A0A] p-0">
                        {n.audit.map((a, i) => (
                          <li key={i} className="py-1.5 pl-3 text-[13.5px]"><b>{a.summary}</b><span className="block text-[12.5px] text-[#5A6478]">{fmtDate(a.at)} · {a.by ?? "System"} · {a.action}</span></li>
                        ))}
                      </ol>
                    )}
                  </section>
                )}
              </>
            );
          })()}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[#DCE2EE] px-5 py-3">
          <button type="button" onClick={copyCsv} className="h-11 cursor-pointer rounded-xl border border-[#DCE2EE] bg-[#F4F6FA] px-3 font-semibold">Copy as CSV</button>
          <p role="status" className="m-0 text-[13px] text-[#5A6478]">{msg}</p>
        </div>
      </div>
    </div>
  );
}
