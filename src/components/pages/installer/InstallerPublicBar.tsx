import Link from "next/link";

/** Light bar for installer pages that are not inside the signed-in portal. */
export function InstallerPublicBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex min-h-16 max-w-[1180px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2">
        <Link href="/installers/landing" className="whitespace-nowrap font-source-sans text-[18px] font-extrabold text-[#0B1A2E] no-underline">
          EasyLink <span className="text-[#F68A0A]">Solar</span>
          <span className="ml-2 text-[12px] font-bold uppercase tracking-[0.08em] text-[#5B6B80]">Installers</span>
        </Link>
        <nav className="flex items-center gap-4 text-[14px] font-semibold text-[#0B1A2E]">
          <Link href="/installers/membership" className="no-underline hover:underline">
            Membership
          </Link>
          <Link href="/installers/auth" className="no-underline hover:underline">
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
