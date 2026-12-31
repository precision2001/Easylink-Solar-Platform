import type { ReactNode } from "react";

/**
 * A customer page's own content. The menu, header and 3D home around it come
 * from PortalFrame (src/components/customer/home3d), once for every page.
 */
export function CustomerPortalShell({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-6 pt-4 font-inter text-[#0F172A]">{children}</main>;
}

/** Page title block used at the top of every portal screen. */
export function PortalPageHeader({
  eyebrow,
  title,
  intro,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  intro?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow ? <p className="m-0 text-[13px] font-semibold text-[#5B6B80]">{eyebrow}</p> : null}
        <h1 className="m-0 font-source-sans text-[30px] font-extrabold leading-[1.15] tracking-[-0.01em] text-[#0F172A] sm:text-[34px]">
          {title}
        </h1>
        {intro ? <p className="m-0 max-w-[720px] text-[15px] leading-[1.55] text-[#475569]">{intro}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
