"use client";

import { useState, type FormEvent } from "react";
import { askEasylinkAi } from "@/components/ai-chat/EasylinkAiChatbot";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";

const ASK_SUGGESTIONS = [
  "How much will I save each year?",
  "Do I qualify for the battery rebate?",
  "What happens at the site visit?",
];

/** "Ask anything" bar: hands the question to the EasyLink AI assistant. */
export function AskEasylinkBar({ placeholder }: { placeholder?: string }) {
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    askEasylinkAi(q.trim() || undefined);
    setQ("");
  }

  return (
    <form role="search" onSubmit={submit} className="relative flex min-w-0 flex-1 gap-2" aria-label="Ask EasyLink AI">
      <label htmlFor="portal-ask" className="sr-only">
        Ask EasyLink AI anything about your solar
      </label>
      <div className="relative min-w-0 flex-1">
        <PortalIcon name="spark" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#F68A0A]" />
        <input
          id="portal-ask"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder={placeholder ?? "Ask EasyLink AI anything"}
          autoComplete="off"
          className="h-12 w-full rounded-[14px] border border-[#CBD5E1] bg-white pl-11 pr-4 text-[15px] text-[#0F172A] placeholder:text-[#7A8AA0] focus-visible:border-[#0B1A2E] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B1A2E]/10"
        />
        {focused && !q ? (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 hidden rounded-[14px] border border-[#E3E8EF] bg-white p-2 shadow-[0_12px_32px_rgba(15,23,42,0.12)] sm:block">
            <p className="m-0 px-2 pb-1 pt-1 text-[12px] font-semibold text-[#5B6B80]">Try asking</p>
            {ASK_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  askEasylinkAi(s);
                  setFocused(false);
                }}
                className="block w-full rounded-[10px] px-2 py-2 text-left text-[14px] text-[#0F172A] hover:bg-[#F4F6FA]"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <button
        type="submit"
        aria-label="Ask"
        className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-[#0B1A2E] text-[#FFE866] hover:bg-[#16304F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        <PortalIcon name="send" size={20} />
      </button>
    </form>
  );
}
