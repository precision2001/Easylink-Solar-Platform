"use client";

import { useEffect, useRef, useState } from "react";
import { VIEW_INFO_COOKIE, VIEW_ROUTE, readViewInfo, type ViewInfo } from "@/lib/auth/portal-view";

const BACK = "/master/installers";

function current(): ViewInfo | null {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${VIEW_INFO_COOKIE}=`))?.slice(VIEW_INFO_COOKIE.length + 1);
  return raw ? readViewInfo(decodeURIComponent(raw)) : null;
}

/** Shown to EasyLink staff viewing this portal. Leaves the portal when the view ends, in every open tab. */
export function PortalViewBar() {
  const [view, setView] = useState<(ViewInfo & { left: number }) | null>(null);
  const started = useRef<string | null>(null);

  useEffect(() => {
    const check = () => {
      const now = current();
      if (now) started.current ??= now.until;
      if (!started.current) return;
      const left = now ? Math.ceil((Date.parse(now.until) - Date.now()) / 60_000) : 0;
      if (!now || now.until !== started.current || left <= 0) return window.location.replace(BACK);
      setView({ ...now, left });
    };
    check();
    const timer = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, []);

  if (!view) return null;
  return (
    <div role="status" className="sticky top-0 z-[45] flex flex-wrap items-center gap-x-3 gap-y-2 border-b-2 border-[#5B21B6] bg-[#EDE9FE] px-4 py-2 text-[14px] text-[#3B0764] lg:px-6">
      <span className="min-w-0 flex-[1_1_240px]"><b data-clarity-mask="true">Viewing {view.name}&apos;s portal.</b> Nothing can be changed. {view.left} min left.</span>
      <button type="button" className="min-h-11 rounded-[10px] bg-[#4C1D95] px-4 text-[14px] font-bold text-white hover:bg-[#3B0764]" onClick={() => void fetch(VIEW_ROUTE, { method: "DELETE" }).finally(() => window.location.replace(BACK))}>Stop viewing</button>
    </div>
  );
}
