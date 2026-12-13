"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useInstallerCustomers } from "@/components/installer/dashboard/InstallerCustomersProvider";
import { LiveShell, State } from "./Shell";

/**
 * Solar designer on real data: pick one of your customers and open the
 * EasyLink designer for them. Designs save to the customer's record and
 * their portal, priced from the EasyLink Pricing Engine.
 */
export function SolarDesignerLive() {
  const { customers, loading } = useInstallerCustomers();
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return customers
      .map((c) => ({ id: c.id, name: `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email || "Customer", address: c.address ?? null, email: c.email ?? null }))
      .filter((c) => !s || `${c.name} ${c.address ?? ""} ${c.email ?? ""}`.toLowerCase().includes(s));
  }, [customers, q]);

  return (
    <LiveShell eyebrow="Design & sizing" title="Solar designer" intro="Design a system for one of your customers: roof, panels, inverter, battery and price. The design saves to their customer record and shows in their portal. Prices come from the EasyLink Pricing Engine at your trade price.">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your customers" aria-label="Search your customers" className="min-w-[260px] rounded-lg border border-[#DCE2EE] px-3 py-2 text-[13px]" />
        <Link href="/installers/dashboard/customers" className="text-[13px] font-semibold">Add a customer</Link>
      </div>
      <State error={null} loading={loading && customers.length === 0} empty={!loading && rows.length === 0} emptyText={customers.length ? "No customers match that search." : "You have no customers yet. Add one first, then design their system here."} />
      {rows.length > 0 && (
        <ul className="m-0 list-none overflow-hidden rounded-2xl border border-[#DCE2EE] bg-white p-0">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 border-t border-[#EEF1F7] px-4 py-3 text-[13px] first:border-t-0">
              <span className="grow"><strong>{c.name}</strong>{c.address ? <span className="text-[#5A6478]"> · {c.address}</span> : null}</span>
              <Link href="/installers/dashboard/customers" className="font-semibold">Customer record</Link>
              <Link href={`/designs?customerId=${c.id}`} className="rounded-lg bg-[#0B1A2E] px-3 py-1.5 font-semibold text-white no-underline">New design</Link>
            </li>
          ))}
        </ul>
      )}
    </LiveShell>
  );
}
