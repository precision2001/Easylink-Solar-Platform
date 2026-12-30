import Icon from "../../ui/Icons";

type DesignsHeroFooterProps = {
  /** The steps in order; the sun sits on the current one. */
  steps: string[];
  current: number;
  onBack?: () => void;
  onNext?: () => void;
  showBack?: boolean;
  showNext?: boolean;
  /** Label for the last step's button (default "Finish"). */
  finishLabel?: string;
  /** True while Finish (the last step's `onNext`) is persisting the design. */
  finishing?: boolean;
  /** A button centred between Back and Finish (the proposal's Download your proposal). */
  centre?: { label: string; onClick: () => void } | null;
};

/** The day's journey: a line from dawn to a finished design, with Back and Next under it. */
export function DesignsHeroFooter({
  steps,
  current,
  onBack,
  onNext,
  finishLabel = "Finish",
  showBack = false,
  showNext = false,
  finishing = false,
  centre = null,
}: DesignsHeroFooterProps) {
  const last = steps.length - 1;
  const onLast = current === last;
  const at = `${(current / last) * 100}%`;
  return (
    // 98%, not solid: a solid band makes Chrome trim the 3D canvas behind it at the top.
    <div className="relative z-20 mt-auto w-full bg-[#04102a]/98 pb-7 pt-4">
      <a href="/3d/installation-types/credits.txt" target="_blank" rel="noreferrer" className="absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 font-source-sans text-[12px] text-white/70 underline-offset-2 hover:underline">
        3D credits
      </a>
      <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-8 lg:px-12">
        <p className="mb-2 text-center font-source-sans text-[14px] font-semibold text-white md:hidden">
          Step {current + 1} of {steps.length} · {steps[current]}
        </p>
        <div className="px-3 md:px-9">
          <div className="relative h-[6px] rounded-full bg-white/20" role="progressbar" aria-label="Design progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={current + 1} aria-valuetext={steps[current]}>
            <div className="h-full rounded-full bg-[linear-gradient(90deg,#4b6cb7,#f79009_55%,#fde047)] transition-[width] duration-1000 ease-in-out motion-reduce:transition-none" style={{ width: at }} />
            <span aria-hidden className="dz-sun absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-1000 ease-in-out motion-reduce:transition-none" style={{ left: at }} />
          </div>
          <ol aria-hidden className="relative mt-2 hidden h-5 md:block">
            {steps.map((step, index) => (
              <li
                key={step}
                className={`absolute -translate-x-1/2 whitespace-nowrap font-source-sans text-[13px] leading-5 ${index === current ? "font-bold text-design-next" : index < current ? "text-white" : "text-white/70"}`}
                style={{ left: `${(index / last) * 100}%` }}
              >
                {step}
              </li>
            ))}
          </ol>
        </div>
        {(showBack || showNext) && (
          <div className={`mt-2 flex items-center justify-between gap-3 ${centre ? "flex-wrap sm:flex-nowrap" : ""}`}>
            <div className="flex-1">
              {showBack && (
                <button type="button" onClick={onBack} className="inline-flex min-h-12 w-full min-w-[120px] max-w-[190px] items-center justify-center gap-3 rounded-2xl bg-design-next font-source-sans text-[18px] font-bold text-[#14181f] transition hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7fe3ff]">
                  <Icon name="ArrowRight" className="size-6 rotate-180" />
                  Back
                </button>
              )}
            </div>
            {centre ? (
              <button type="button" onClick={centre.onClick} className="order-first min-h-12 w-full basis-full rounded-2xl border border-[#7fe3ff]/60 bg-[#0c4a7a] px-6 font-source-sans text-[17px] font-semibold text-white transition hover:bg-[#0f5a94] sm:order-none sm:w-auto sm:basis-auto">
                {centre.label}
              </button>
            ) : null}
            <div className="flex flex-1 justify-end">
              <button
                type="button"
                onClick={onNext}
                disabled={onLast && finishing}
                className={`inline-flex min-h-12 w-full min-w-[120px] max-w-[190px] items-center justify-center gap-3 rounded-2xl bg-design-next font-source-sans text-[18px] font-bold text-[#14181f] transition hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7fe3ff] disabled:cursor-not-allowed disabled:opacity-70 ${showNext ? "" : "pointer-events-none invisible"}`}
              >
                {onLast ? (finishing ? "Saving…" : finishLabel) : "Next"}
                <Icon name="ArrowRight" className="size-6" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
