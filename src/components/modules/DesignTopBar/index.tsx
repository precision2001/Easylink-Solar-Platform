"use client";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "../../ui/Icons";

type Lang = "en-uk" | "en-au";

const LANGUAGES: { value: Lang; label: string; flag: string }[] = [
  { value: "en-uk", label: "English", flag: "/images/home/uk-flag.png" },
  { value: "en-au", label: "Australia", flag: "/images/home/au-flag.png" },
];

export type DesignTopBarCenter = {
  title: string;
  subtitle: string;
  /** A small picture beside the title (the design platform: the chosen site). */
  imageSrc?: string;
};

type DesignTopBarProps = {
  /** Step counter + title/subtitle shown between the logo and controls — kept
   * outside the scrollable step content so it never needs scrolling to see. */
  center?: DesignTopBarCenter;
  className?: string;
  /** The page behind is light: navy text, and the yellow logo on a navy disc. */
  onLight?: boolean;
};

export function DesignTopBar({ center, className = "", onLight = false }: DesignTopBarProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [language, setLanguage] = useState<Lang>("en-uk");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const selected = LANGUAGES.find((l) => l.value === language) ?? LANGUAGES[0];
  const isDesignPage = pathname === "/customers/design";

  return (
    <div
      className={`flex ${onLight ? "dz-page min-h-[var(--dz-head)]" : "mx-auto w-[calc(100%-32px)] sm:w-[min(1284px,calc(100%-148px))]"} ${
        center || onLight ? "items-center justify-between gap-4" : "items-start justify-between"
      } ${center && onLight ? "lg:grid lg:grid-cols-[1fr_minmax(0,auto)_1fr]" : ""} ${className}`}
    >
      <div className={center ? "flex shrink-0 items-center gap-3" : "contents"}>
        <Image
          src={isDesignPage ? "/images/home/solar-design-logo.png" : "/images/home/solar-maintenance-logo.png"}
          alt="EasyLink Solar"
          width={isDesignPage ? 66 : 80}
          height={isDesignPage ? 66 : 80}
          className={`cursor-pointer ${onLight ? "size-[42px] rounded-full bg-[#0b1736] p-1 shadow-[0_8px_24px_rgba(90,50,0,0.3)] sm:size-[81px]" : "size-14 opacity-90 sm:size-auto"}`}
          onClick={() => router.push("/")}
        />
      </div>

      {center ? (
        <div className={`flex min-w-0 flex-1 items-center justify-center gap-4 font-source-sans ${onLight ? "text-[#0b1736]" : "text-white"}`}>
          {center.imageSrc ? (
            <Image src={center.imageSrc} alt="" width={96} height={68} unoptimized className="hidden h-[60px] w-auto sm:block" />
          ) : null}
          <div className="min-w-0 text-center sm:text-left">
            <h1 className="line-clamp-2 text-balance text-[clamp(16px,2.2vw,30px)] font-extrabold leading-[1.15]">{center.title}</h1>
            <p data-clarity-mask="true" className={`hidden truncate text-[15px] leading-snug sm:block ${onLight ? "" : "text-white/80"}`}>{center.subtitle}</p>
          </div>
        </div>
      ) : null}

      <div className="flex h-full shrink-0 items-center gap-[16px] justify-self-end z-20">
        <button
          type="button"
          aria-label="Help"
          className={`grid size-[20px] place-items-center ${onLight ? "rounded-full bg-white/90 ring-[6px] ring-white/90 text-[#0b1736] [&_path]:stroke-[#0b1736]" : "text-gold-2"}`}
        >
          <Icon name="CircleQuestion" />
        </button>

        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={open}
            className="flex h-[40px] items-center gap-[4px] rounded-full bg-white pl-[12px] pr-[10px]"
          >
            <Image src={selected.flag} alt="UK" width={18} height={18} />
            <span className="font-source-sans text-[14px] leading-[20px] tracking-[-0.1504px] text-muted-label whitespace-nowrap">
              {selected.label}
            </span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`text-muted-label transition-transform ${open ? "rotate-180" : ""}`}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {open && (
            <div
              role="listbox"
              aria-label="Language"
              className="absolute right-0 top-[calc(100%+4px)] z-30 min-w-full overflow-hidden rounded-[12px] bg-white py-[4px] shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.value}
                  type="button"
                  role="option"
                  aria-selected={lang.value === language}
                  onClick={() => {
                    setLanguage(lang.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-[8px] px-[12px] py-[8px] text-left transition-colors hover:bg-gray-3 ${
                    lang.value === language ? "bg-gray-4" : ""
                  }`}
                >
                  <Image src={lang.flag} alt="UK" width={18} height={18} />
                  <span className="font-source-sans text-[14px] leading-[20px] tracking-[-0.1504px] text-muted-label whitespace-nowrap">
                    {lang.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
