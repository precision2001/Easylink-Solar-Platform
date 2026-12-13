"use client";

import { useCallback, useEffect, useState } from "react";

type Item = { name: string; qty: number; unitExGstCents: number | null };
type Order = { id: string; number: string; status: string; items: Item[]; totalExGstCents: number; neededBy: string | null; notes: string | null; createdAt: string; customer: string | null; jobAddress: string | null; installer: string | null };

const API = "/api/admin/cc/job-paperwork/kit-orders";
const money = (c: number) => `$${(c / 100).toLocaleString("en-AU", { minimumFractionDigits: 2 })}`;
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }) : "—");
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12.5px] font-semibold disabled:opacity-50";

/** Ops: installer kit orders. Confirming ticks the job's "Equipment ordered" step. */
export function KitOrdersOps() {
  const [rows, setRows] = useState<Order[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await fetch(API, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load kit orders");
      setRows(b.data);
      setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load kit orders"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function set(id: string, status: "confirmed" | "delivered" | "cancelled") {
    const note = status === "cancelled" ? window.prompt("Why is this order cancelled? The installer sees this.") : status === "confirmed" ? window.prompt("Delivery date or note for the installer (optional)") ?? "" : "";
    if (status === "cancelled" && !note) return;
    setBusy(id);
    try {
      const r = await fetch(`${API}/${id}/status`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note: note || null }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.message || "That didn't save");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "That didn't save"); } finally { setBusy(null); }
  }

  return (
    <section aria-labelledby="kit-h" className="m-6 rounded-[14px] border border-[#E3E8EF] bg-white p-4">
      <h2 id="kit-h" className="m-0 text-[16px] font-bold">Installer kit orders</h2>
      <p className="mb-2 mt-1 text-[13px] text-[#475569]">Kit installers ordered for their jobs, at trade price from the Pricing Engine. Confirming moves the job to Equipment ordered and tells the installer.</p>
      {err && <p role="alert" className="m-0 mb-2 text-[13px] font-semibold text-[#991B1B]">{err}</p>}
      {rows?.length === 0 && <p className="m-0 text-[13px] text-[#475569]">No kit orders yet.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[#475569]"><th className="py-1.5">Order</th><th>Installer · job</th><th>Items</th><th className="text-right">Ex GST</th><th>Needed</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-t border-[#EEF1F7] align-top">
                  <td className="py-2"><strong>{o.number}</strong><div className="text-[12px] text-[#475569]">{day(o.createdAt)}</div></td>
                  <td>{o.installer}<div className="text-[12px] text-[#475569]">{o.customer} · {o.jobAddress}</div></td>
                  <td><ul className="m-0 pl-4">{o.items.map((i, k) => <li key={k}>{i.qty} × {i.name}</li>)}</ul>{o.notes && <div className="text-[12px] text-[#475569]">{o.notes}</div>}</td>
                  <td className="text-right">{money(o.totalExGstCents)}</td>
                  <td>{day(o.neededBy)}</td>
                  <td className="capitalize">{o.status}</td>
                  <td className="whitespace-nowrap text-right">
                    {o.status === "submitted" && <><button type="button" className={btn} disabled={busy === o.id} onClick={() => set(o.id, "confirmed")}>Confirm</button>{" "}</>}
                    {o.status === "confirmed" && <><button type="button" className={btn} disabled={busy === o.id} onClick={() => set(o.id, "delivered")}>Delivered</button>{" "}</>}
                    {["submitted", "confirmed"].includes(o.status) && <button type="button" className={btn} disabled={busy === o.id} onClick={() => set(o.id, "cancelled")}>Cancel</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
