"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Installer Portal: Reviews from your customers, on real data. */

type Data = {
  average: number | null;
  count: number;
  asked: number;
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; leadId: string; customer: string | null; suburb: string | null }[];
};

const stars = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

export function InstallerReviewsLive() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/installers/reviews", { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(b?.message || `Request failed (${r.status})`);
        setData(b.data as Data);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load reviews"));
  }, []);

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
      <div>
        <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Installer account</div>
        <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">Reviews</h1>
        <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">EasyLink asks each customer for a review 7 days after their system goes live.</p>
      </div>
      {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
      {data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Average", data.average != null ? `${data.average} ★` : "—", "From your customers"],
            ["Reviews", String(data.count), "Left so far"],
            ["Asked", String(data.asked), "Review requests sent"],
          ].map(([k, v, s]) => (
            <div key={k} className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3">
              <div className="text-[12px] font-semibold text-[#5A6478]">{k}</div>
              <div className="text-[22px] font-extrabold">{v}</div>
              <div className="text-[11.5px] text-[#5A6478]">{s}</div>
            </div>
          ))}
        </div>
      )}
      <section className="rounded-2xl border border-[#DCE2EE] bg-white">
        {!data && !error && <p className="px-4 py-4 text-[13px] text-[#5A6478]">Loading…</p>}
        {data && data.reviews.length === 0 && <p className="px-4 py-4 text-[13px] text-[#5A6478]">No reviews yet.</p>}
        <ul className="m-0 list-none p-0">
          {data?.reviews.map((r) => (
            <li key={r.id} className="border-t border-[#EEF1F7] px-4 py-3 first:border-t-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] text-[#F6B20A]" aria-label={`${r.rating} stars`}>{stars(r.rating)}</span>
                <Link href={`/installers/dashboard/customers/record/${r.leadId}`} className="text-[13.5px] font-bold">{r.customer ?? "Customer"}</Link>
                {r.suburb && <span className="text-[12.5px] text-[#5A6478]">{r.suburb}</span>}
                <span className="ml-auto text-[12px] text-[#5A6478]">
                  {new Date(r.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" })}
                </span>
              </div>
              {r.comment && <p className="m-0 mt-1 text-[13.5px]">{r.comment}</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
