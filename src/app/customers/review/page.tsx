"use client";

import { useEffect, useState } from "react";
import { CustomerDashboardHeader } from "@/components/customer/dashboard/CustomerDashboardHeader";
import { useAppSelector } from "@/lib/store/hooks";

/** Customer portal: review your installer, once your system has been live for a while. */

type Job = { leadId: string; address: string | null; installer: string | null; liveAt: string; review: { rating: number; comment: string | null } | null };

function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return (
    <div className="flex gap-1" role={onPick ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onPick}
          role={onPick ? "radio" : undefined}
          aria-checked={onPick ? value === n : undefined}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onPick?.(n)}
          className={`text-[30px] leading-none ${n <= value ? "text-[#F6B20A]" : "text-[#CBD5E1]"} disabled:cursor-default`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function ReviewCard({ job, onDone }: { job: Job; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(`/api/customers/reviews/${job.leadId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() || null }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't send your review");
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't send your review");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="rounded-[14px] border border-[#E3E8EF] bg-white p-5 text-[#0F172A]">
      <h2 className="m-0 text-[17px] font-bold">{job.installer ? `How did ${job.installer} do?` : "How did your installation go?"}</h2>
      <p className="m-0 mt-1 text-[13.5px] text-[#5B6B80]">{job.address}</p>
      {job.review ? (
        <div className="mt-3">
          <Stars value={job.review.rating} />
          {job.review.comment && <p className="mt-2 text-[14px]">{job.review.comment}</p>}
          <p className="mt-2 text-[13px] text-[#14532D]">Thanks for your review.</p>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <Stars value={rating} onPick={setRating} />
          <label className="text-[13px] text-[#5B6B80]">
            Anything to add? (optional)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} maxLength={2000}
              className="mt-1 block w-full rounded-lg border border-[#CBD5E1] p-3 text-[14px] text-[#0F172A]" />
          </label>
          {error && <p className="m-0 text-[13px] text-[#B91C1C]">{error}</p>}
          <button type="button" disabled={!rating || busy} onClick={() => void send()}
            className="h-11 w-fit rounded-xl bg-[#F68A0A] px-5 text-[14px] font-extrabold text-[#1A1208] disabled:opacity-40">
            {busy ? "Sending…" : "Send review"}
          </button>
        </div>
      )}
    </article>
  );
}

export default function CustomerReviewPage() {
  const user = useAppSelector((s) => s.customerAuth.user);
  const [jobs, setJobs] = useState<Job[] | null>(null);

  function load() {
    fetch("/api/customers/reviews", { cache: "no-store" })
      .then(async (r) => (r.ok ? ((await r.json()).data as Job[]) : []))
      .then(setJobs)
      .catch(() => setJobs([]));
  }
  useEffect(load, []);

  return (
    <div className="customer-page-bg flex min-h-screen flex-col">
      <CustomerDashboardHeader firstName={user?.firstName} lastName={user?.lastName} activeNav="project" />
      <main className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-4 px-4 py-5 md:px-5">
        <h1 className="m-0 font-source-sans text-[26px] font-bold text-white">Review your installer</h1>
        {!jobs && <p className="text-[14px] text-white/75">Loading…</p>}
        {jobs && jobs.length === 0 && (
          <div className="rounded-[14px] border border-[#E3E8EF] bg-white p-6 text-[14px] text-[#334155]">You can leave a review once your system is live.</div>
        )}
        {jobs?.map((j) => <ReviewCard key={j.leadId} job={j} onDone={load} />)}
      </main>
    </div>
  );
}
