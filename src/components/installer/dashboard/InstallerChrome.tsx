"use client";

import { PlanGate } from "@/components/installer/dashboard/PlanLock";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

import { CartButton } from "@/components/cart/CartButton";
import { DashboardNotificationBell } from "@/components/dashboard/DashboardNotificationBell";
import { InstNav, installerPageLabel } from "@/components/installer/dashboard/InstNav";
import { previewNoticeFor } from "@/components/installer/dashboard/previewScreens";
import { PortalViewBar } from "@/components/installer/dashboard/PortalViewBar";
import { HowTo } from "@/components/installer/training/HowTo";
import { GettingStarted } from "@/components/installer/dashboard/GettingStarted";

/**
 * The installer portal's one navigation: the InstNav sidebar on large screens
 * and, below `lg`, a menu button that opens the same InstNav in a drawer. A
 * slim top bar carries the cart and notifications on every size. Every
 * installer page sits inside it, so no page needs its own header — older
 * pages that still render `InstallerHeader` get nothing extra (see
 * `useInsideInstallerChrome`).
 */
const InsideChrome = createContext(false);

/** True inside the installer dashboard layout, which already draws navigation. */
export function useInsideInstallerChrome(): boolean {
  return useContext(InsideChrome);
}

export function InstallerChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const preview = previewNoticeFor(pathname);
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);

  // A route change closes the drawer. Derived during render rather than in an
  // effect, so the new page never paints behind an open drawer.
  if (open && openedAt !== pathname) {
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <InsideChrome.Provider value>
      <div data-portal-look="ops" className="flex min-h-screen flex-col bg-[#F4F6FA] text-warm-ink lg:flex-row">
        <aside className="sticky top-0 hidden h-screen w-62 shrink-0 overflow-y-auto lg:block">
          <InstNav desktop />
        </aside>


        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 h-full w-full cursor-default bg-[#0B1A2E]/60"
              onClick={() => setOpen(false)}
            />
            <div
              id="installer-menu"
              role="dialog"
              aria-modal="true"
              aria-label="Installer menu"
              className="absolute inset-y-0 left-0 flex w-[min(86vw,300px)] flex-col overflow-y-auto shadow-xl"
              style={{ background: "#0B1A2E" }}
            >
              <div className="flex justify-end px-3 pt-3">
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                  className="flex size-11 items-center justify-center rounded-[10px] text-white hover:bg-white/10"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <InstNav onNavigate={() => setOpen(false)} />
            </div>
          </div>
        ) : null}

        <div className="group/page flex min-w-0 flex-1 flex-col">
          <PortalViewBar />
          {/*
            Top bar. Phones and tablets: menu, logo, cart, notifications.
            Large screens: just cart and notifications (the sidebar has the
            rest) — the tools every installer page had in the old header.
          */}
          <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-[#E3E8EF] bg-white px-3 lg:h-12 lg:px-6">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="installer-menu"
              onClick={() => {
                setOpenedAt(pathname);
                setOpen(true);
              }}
              className="flex size-11 items-center justify-center rounded-[10px] text-[#0F172A] hover:bg-[#F1F5F9] lg:hidden"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link
              href="/installers/dashboard/today"
              className="flex min-w-0 items-center gap-2 text-[#0F172A] no-underline lg:hidden"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-[#F68A0A]">
                <Image src="/images/solarDesignLogo.png" alt="" width={18} height={18} className="size-[18px] object-contain" />
              </span>
              <span className="truncate font-source-sans text-[17px] font-bold">EasyLink Solar</span>
            </Link>
            {/* Where you are, as in the Operations portal. Pages that draw their own breadcrumb keep theirs. */}
            <nav
              aria-label="Portal page"
              className="hidden min-w-0 truncate text-[13px] text-[#5B6B80] lg:block group-has-[nav[aria-label=Breadcrumb]]/page:lg:hidden"
            >
              Installer portal <span aria-hidden="true">/</span>{" "}
              <span className="font-semibold text-[#0F172A]">{installerPageLabel(pathname)}</span>
            </nav>
            <span className="flex-1" />
            <HowTo pathname={pathname} />
            <CartButton />
            <DashboardNotificationBell mode="installer" />
          </header>
          {preview ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-[#F6D58A] bg-[#FEF3C7] px-4 py-2.5 text-[13px] leading-[1.45] text-[#78350F] lg:px-6"
            >
              <span className="rounded-full bg-[#92400E] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-white">
                Preview · sample data
              </span>
              <span className="min-w-0 flex-[1_1_320px]">{preview}</span>
            </div>
          ) : null}
          <GettingStarted />
          <div className="min-w-0 flex-1"><PlanGate pathname={pathname}>{children}</PlanGate></div>
        </div>
      </div>
    </InsideChrome.Provider>
  );
}
