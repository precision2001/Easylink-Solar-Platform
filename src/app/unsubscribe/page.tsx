"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function Unsubscribe() {
  const token = useSearchParams().get("t") ?? "";
  const [state, setState] = useState<"working" | "done" | "error">("working");
  const [channel, setChannel] = useState<string>("");

  useEffect(() => {
    if (!token) {
      setState("error");
      return;
    }
    fetch("/api/unsubscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error();
        setChannel(b?.data?.channel === "sms" ? "text messages" : "emails");
        setState("done");
      })
      .catch(() => setState("error"));
  }, [token]);

  return (
    <main className="mx-auto max-w-[560px] px-6 py-16 text-[#0B1324]">
      <h1 className="text-[26px] font-bold">Unsubscribe</h1>
      {state === "working" && <p>One moment…</p>}
      {state === "done" && <p>You won&apos;t get any more marketing {channel} from this installer through EasyLink Solar. Messages about a job you&apos;ve booked still come through.</p>}
      {state === "error" && <p>That link didn&apos;t work. Please contact the business that messaged you and ask to be taken off their list.</p>}
    </main>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={null}>
      <Unsubscribe />
    </Suspense>
  );
}
