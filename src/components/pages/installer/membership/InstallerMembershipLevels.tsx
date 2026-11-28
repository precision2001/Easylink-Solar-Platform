"use client";

import Link from "next/link";
import { useState } from "react";
import s from "./membership.module.css";

/**
 * Public installer membership page (/installers/membership): Standard, Pro and
 * Elite, then a full comparison grouped by EasyLink AI entity.
 * Monthly billing only (owner decision, 17 Nov 2026).
 * Standard: first month free, then 30 designs a month; recharges of 30 designs up to 120.
 */

type TierKey = "std" | "pro" | "eli";

type Tier = {
  key: TierKey;
  cls: string;
  name: string;
  badge: string;
  tag: string;
  cta: string;
  /** [label, monthly price in AUD ex GST] per design-volume step. */
  steps: [string, number][];
  /** Standard only: price of one 30-design recharge. */
  recharge?: number;
  plus?: string;
  check: [string, string];
  features: string[];
};

const TIERS: Tier[] = [
  {
    key: "std",
    cls: s.std,
    name: "STANDARD",
    badge: "FIRST MONTH FREE",
    tag: "Core EasyLink AI to design, quote and win jobs",
    cta: "Start your free month",
    steps: [["30", 150], ["60", 150], ["90", 150], ["120", 150]],
    recharge: 199,
    check: ["#0B2540", "#FFFFFF"],
    features: [
      "EasyLink AI Roof Designer: faces, borders, obstructions and shade read per building",
      "Design Platform link for customers: three options plus the three-phase unlock",
      "Pricing Engine quotes from live wholesale prices, with STC and rebate checks",
      "Bill-upload sizing for solar, battery and EV charging",
      "EasyLink-branded PDF proposals with savings and export income",
      "Customers accept and pay in their portal: deposit, Zip and Afterpay",
      "Job kits ordered automatically from the cheapest warehouse with stock",
      "Buy Ready Sites from the EasyLink marketplace",
      "AI Datasheet Reader and CEC approved-product checks",
      "Sales Dashboard and email notifications",
      "Signal & Influencer Engine demo with sample signals",
    ],
  },
  {
    key: "pro",
    cls: s.pro,
    name: "PRO",
    badge: "MOST POPULAR",
    tag: "Your brand on every design, proposal and deal",
    cta: "Upgrade to Pro",
    steps: [["250", 549], ["500", 749], ["1K", 1049]],
    plus: "Everything in Standard, plus:",
    check: ["#0EA5E9", "#0B2540"],
    features: [
      "White-label Design Platform on your own website, in your colours",
      "Proposal Studio: section library, your themes, plus an animated version",
      "Create Ready Deals for customers to buy (EasyLink approved)",
      "EasyLink AI auto-assigns matching leads in your service areas",
      "Sizing without a bill, from postcode and retailer-plan usage",
      "Beautify Design for symmetrical, aligned panel layouts",
      "SLD Editor for single-line diagrams",
      "Two-way SMS, real-time bookings and the AI energy coach for your customers",
      "Next best action on every lead card, plus the Signal & Influencer Engine demo",
      "Integrations: OpenSolar, CRMs, Zapier",
    ],
  },
  {
    key: "eli",
    cls: s.elite,
    name: "ELITE",
    badge: "FULL EASYLINK AI",
    tag: "EasyLink AI finds, calls and follows up for you",
    cta: "Go Elite",
    steps: [["1K", 1290], ["2K", 1690], ["5K", 2490]],
    plus: "Everything in Pro, plus:",
    check: ["#FFE866", "#3B1D00"],
    features: [
      "Communication centre: EasyLink AI voice agent answers your number and dials your lists",
      "Multi-agent dialler, recordings, voicemail, call transcripts, summaries and coaching",
      "Signal & Influencer Engine for your own leads and customers",
      "Choose your own warehouses for every job kit",
      "Sell your excess leads to other installers as Ready Sites",
      "First right on EasyLink container leads in your areas",
      "Outlook and Gmail inboxes inside your portal",
      "Drone cleaning and maintenance plans to offer your customers",
      "Dedicated success manager",
    ],
  },
];

const SHARED: [string, string][] = [
  ["One Roof Designer", "Every portal, your website and your proposals use the same trained EasyLink AI roof pipeline."],
  ["Compliant by default", "Equipment checked against the CEC approved-products list; STCs only where they apply."],
  ["Customer consent first", "Customers control which installers see their data across the platform."],
  ["Linked portals", "Customer, installer and EasyLink operations portals share one record per job."],
];

/** "y" = included, "n" = not included, "Demo" = demo badge, anything else is shown as text. */
type Row = [string, string, string, string];
const GROUPS: { name: string; blurb: string; rows: Row[] }[] = [
  {
    name: "EasyLink AI Roof Designer",
    blurb: "Reads each roof face, border and obstruction and packs panels under EasyLink rules.",
    rows: [
      ["AI roof designs per month", "30 included, up to 120", "250–1K", "1K–5K"],
      ["Roof faces, borders, obstructions and steps read per building", "y", "y", "y"],
      ["Satellite, Street View and NSW SIX Maps cross-checks", "y", "y", "y"],
      ["Beautify Design: symmetrical, aligned layouts", "n", "y", "y"],
      ["Automatic designs for new leads in Quotes & Leads", "n", "y", "y"],
    ],
  },
  {
    name: "Design Platform",
    blurb: "Where customers design their own solar, battery and EV systems.",
    rows: [
      ["Customer design link", "EasyLink branded", "Your branding", "Your branding"],
      ["Three options plus the three-phase unlock", "y", "y", "y"],
      ["Battery and inverter compatibility guidance", "y", "y", "y"],
      ["White-label embed on your own website", "n", "y", "y"],
      ["AR preview of panels on the customer’s roof", "n", "y", "y"],
    ],
  },
  {
    name: "Pricing & Quote Engine",
    blurb: "Turns a design into a priced, compliant quote.",
    rows: [
      ["Live wholesale pricing", "y", "y", "y"],
      ["STC and rebate checks", "y", "y", "y"],
      ["Sizing from an uploaded bill", "y", "y", "y"],
      ["Sizing without a bill (postcode and retailer plan)", "n", "y", "y"],
      ["Edit quote line items and amounts", "y", "y", "y"],
    ],
  },
  {
    name: "Proposal Studio",
    blurb: "What the customer reads before they say yes.",
    rows: [
      ["PDF proposal", "EasyLink template", "Section library + your theme", "Section library + your theme"],
      ["Animated proposal", "n", "y", "y"],
      ["Savings with export income and bill credits", "y", "y", "y"],
    ],
  },
  {
    name: "Leads & Deals Marketplace",
    blurb: "How work reaches you and how you pass it on.",
    rows: [
      ["Buy Ready Sites", "y", "y", "y"],
      ["Create Ready Deals for customers to buy", "n", "y", "y"],
      ["Sell excess leads as Ready Sites", "n", "n", "y"],
      ["EasyLink lead allocation", "Open bids", "AI auto-assign", "First right in your areas"],
    ],
  },
  {
    name: "EasyLink AI Voice & Communication",
    blurb: "The contact centre that answers, dials and follows up.",
    rows: [
      ["EasyLink AI voice agent, inbound and outbound", "n", "n", "y"],
      ["Multi-agent dialler, recordings and voicemail", "n", "n", "y"],
      ["Call transcripts, summaries and coaching", "n", "n", "y"],
      ["Two-way SMS with customers", "n", "y", "y"],
      ["Outlook and Gmail inboxes in your portal", "n", "n", "y"],
      ["Customer notifications", "Email", "Email + SMS", "Email, SMS + voice"],
    ],
  },
  {
    name: "Signal & Influencer Engine",
    blurb: "Tracks every signal that moves a lead towards a sale.",
    rows: [
      ["Next best action on each lead card", "Demo", "y", "y"],
      ["Per-person Signal view (customer, lead, sale and beyond)", "Demo", "Demo", "y"],
      ["Glow alerts when a person’s signals change", "Demo", "Demo", "y"],
      ["Tracking when customers share designs with friends and family", "Demo", "Demo", "y"],
    ],
  },
  {
    name: "Supply & Job Kits",
    blurb: "Buys the bill of materials once a job is accepted.",
    rows: [
      ["Bill of materials sent to cart automatically", "y", "y", "y"],
      ["Cheapest warehouse with stock", "y", "y", "y"],
      ["Choose your own warehouses", "n", "n", "y"],
      ["OpenSolar connection", "n", "y", "y"],
    ],
  },
  {
    name: "Compliance & Engineering",
    blurb: "Paperwork and checks that keep jobs approvable.",
    rows: [
      ["AI Datasheet Reader", "y", "y", "y"],
      ["CEC approved-product checks", "y", "y", "y"],
      ["SLD Editor", "n", "y", "y"],
    ],
  },
  {
    name: "Customer Portal & Payments",
    blurb: "What your customers see after they say yes.",
    rows: [
      ["Accept and pay in the portal or by payment link", "y", "y", "y"],
      ["Deposit, 25% by default and adjustable per job", "y", "y", "y"],
      ["Zip and Afterpay", "y", "y", "y"],
      ["AI energy coach for your customers", "n", "y", "y"],
      ["Drone cleaning and maintenance plans", "n", "n", "y"],
    ],
  },
  {
    name: "Analytics & Support",
    blurb: "Seeing the numbers and getting help.",
    rows: [
      ["Free trial", "First month free", "n", "n"],
      ["Sales Dashboard", "Core", "Advanced", "Advanced + team"],
      ["Integrations (CRMs, Zapier)", "n", "y", "y"],
      ["Support", "Email", "Priority chat", "Dedicated success manager"],
    ],
  },
];

const money = (n: number) => "$" + n.toLocaleString("en-AU");

function Check({ fill, stroke, label }: { fill: string; stroke: string; label?: string }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      style={{ verticalAlign: "middle" }}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <circle cx="12" cy="12" r="11" fill={fill} />
      <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cell({ v }: { v: string }) {
  if (v === "y") return <Check fill="#0B2540" stroke="#FFFFFF" label="Included" />;
  if (v === "n")
    return (
      <span className={s.dash} aria-label="Not included">
        —
      </span>
    );
  if (v === "Demo") return <span className={s.demo}>Demo</span>;
  return <>{v}</>;
}

const SIGN_UP = "/installers/auth";

/**
 * `embedded`: shown as a section inside another page (the installer landing page),
 * so it uses an h2 heading, less top padding and a #membership anchor.
 */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"
      strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : undefined, transition: "transform .2s" }}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function InstallerMembershipLevels({ embedded = false }: { embedded?: boolean }) {
  const [idx, setIdx] = useState<Record<TierKey, number>>({ std: 0, pro: 1, eli: 0 });
  // Cards and comparison groups start folded; a click in the middle opens them.
  const [cardsOpen, setCardsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const allOpen = GROUPS.every((g) => openGroups[g.name]);
  const toggleGroup = (name: string) => setOpenGroups((cur) => ({ ...cur, [name]: !cur[name] }));
  const setAllGroups = (open: boolean) =>
    setOpenGroups(Object.fromEntries(GROUPS.map((g) => [g.name, open])));

  const view = (t: Tier) => {
    const i = idx[t.key];
    const [label, price] = t.steps[i];
    let note = "Billed monthly";
    let vol = `AI roof designs per month: ${label}`;
    if (t.recharge) {
      note = `Free for your first month, then billed monthly. Includes 30 designs; recharge 30 more for ${money(t.recharge)} each, up to 120 a month.`;
      vol =
        i === 0
          ? "Designs this month: 30 included"
          : `Designs this month: ${label} (30 included + ${i} recharge${i > 1 ? "s" : ""}, ${money(i * t.recharge)})`;
    }
    return { i, label, price, note, vol, fill: `${Math.round(((i + 1) / t.steps.length) * 100)}%` };
  };

  return (
    <div className={`${s.page} ${embedded ? s.embedded : ""}`} id={embedded ? "membership" : undefined}>
      <div className={s.wrap}>
        <header className={s.hero}>
          <p className={s.eyebrow}>Installer membership</p>
          {embedded ? (
            <h2 className={`${s.title} ${s.display}`}>Choose how much of EasyLink AI works for your business</h2>
          ) : (
            <h1 className={`${s.title} ${s.display}`}>Choose how much of EasyLink AI works for your business</h1>
          )}
          <p className={s.lede}>
            Every level designs roofs, prices jobs and takes payments with EasyLink AI. Higher levels put your brand on every
            customer touch point and add the AI that finds, calls and follows up your leads.
          </p>
        </header>

        <div className={s.cards}>
          {TIERS.map((t) => {
            const v = view(t);
            return (
              <section key={t.key} className={`${s.card} ${t.cls}`} aria-labelledby={`h-${t.key}`}>
                <span className={s.badge}>{t.badge}</span>
                <div>
                  <h2 className={s.display} id={`h-${t.key}`}>
                    {t.key === "eli" ? (
                      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
                        <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="none" stroke="#FFE866" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                    {t.name}
                  </h2>
                  <p className={s.tag}>{t.tag}</p>
                </div>
                <div className={s.price}>
                  <span className={`${s.amt} ${s.display}`}>{money(v.price)}</span>
                  <span className={s.unit}>/month</span>
                </div>
                <p className={s.note}>{v.note}</p>
                <div className={s.vol}>
                  <p>{v.vol}</p>
                  <div className={s.track} aria-hidden="true">
                    <div className={s.fill} style={{ width: v.fill }} />
                  </div>
                  <div className={s.steps} role="group" aria-label={`${t.name}: AI roof designs per month`}>
                    {t.steps.map(([lbl], j) => (
                      <button
                        key={lbl}
                        type="button"
                        aria-pressed={j === v.i}
                        onClick={() => setIdx((cur) => ({ ...cur, [t.key]: j }))}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
                {t.plus ? <p className={s.plus}>{t.plus}</p> : null}
                <ul className={`${s.feat} ${cardsOpen ? "" : s.folded}`}>
                  {(cardsOpen ? t.features : t.features.slice(0, 3)).map((f) => (
                    <li key={f}>
                      <Check fill={t.check[0]} stroke={t.check[1]} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {t.features.length > 3 ? (
                  <button
                    type="button"
                    className={s.expand}
                    aria-expanded={cardsOpen}
                    onClick={() => setCardsOpen((v) => !v)}
                  >
                    {cardsOpen ? "Show less" : `Show all ${t.features.length} features`}
                    <Chevron open={cardsOpen} />
                  </button>
                ) : null}
                <Link className={s.cta} href={SIGN_UP}>
                  {t.cta}
                </Link>
              </section>
            );
          })}
        </div>


        <section id="compare" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <p className={s.eyebrow}>Compare membership levels</p>
          <h2 className={`${s.sec} ${s.display}`}>Every EasyLink AI touch point, level by level</h2>
          <p className={s.lede} style={{ maxWidth: 760 }}>
            Grouped by the AI entity that does the work, so you can see exactly where each level adds design, sales,
            communication and supply power.
          </p>
          <button type="button" className={s.expandAll} onClick={() => setAllGroups(!allOpen)} aria-expanded={allOpen}>
            {allOpen ? "Collapse every group" : "Expand every group"}
            <Chevron open={allOpen} />
          </button>
          <div className={s.tierBar} role="presentation">
            <span className={s.tbFeat}>Feature</span>
            {TIERS.map((t, n) => {
              const v = view(t);
              return (
                <span key={t.key} className={`${[s.s, s.p, s.e][n]} ${s.display}`}>
                  {t.name}
                  <span className={s.hp}>
                    {money(v.price)}/month
                    <small>{t.recharge ? "First month free" : `${v.label} designs/month`}</small>
                  </span>
                </span>
              );
            })}
          </div>
          <div className={s.groupGrid}>
            {GROUPS.map((g, gi) => {
              const open = !!openGroups[g.name];
              return (
                <button
                  key={g.name}
                  type="button"
                  className={`${s.gcard} ${open ? s.gopen : ""}`}
                  aria-expanded={open}
                  aria-controls={`grp-${gi}`}
                  onClick={() => {
                    toggleGroup(g.name);
                    if (!open)
                      requestAnimationFrame(() =>
                        document.getElementById(`grp-${gi}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
                      );
                  }}
                >
                  <b>{g.name}</b>
                  <span className={s.blurb}>{g.blurb}</span>
                  <span className={s.expand}>
                    {open ? "Hide" : `Show ${g.rows.length} features`}
                    <Chevron open={open} />
                  </span>
                </button>
              );
            })}
          </div>
          {GROUPS.map((g, gi) =>
            openGroups[g.name] ? (
              <div key={g.name} className={s.gpanel} id={`grp-${gi}`}>
                <div className={s.gpanelHead}>
                  <h3 className={s.display}>{g.name}</h3>
                  <button type="button" className={s.expand} onClick={() => toggleGroup(g.name)}>
                    Hide
                    <Chevron open />
                  </button>
                </div>
                <div className={s.gtableBox}>
                  <table className={s.gtable}>
                    <caption className={s.sr}>{g.name}: Standard, Pro and Elite</caption>
                    <colgroup>
                      <col style={{ width: "40%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "20%" }} />
                      <col style={{ width: "20%" }} />
                    </colgroup>
                    <thead>
                      <tr className={s.gthead}>
                        <th scope="col">Feature</th>
                        {TIERS.map((t) => (
                          <th key={t.key} scope="col">
                            {t.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map((r) => (
                        <tr key={r[0]} className={s.row}>
                          <th scope="row">{r[0]}</th>
                          <td>
                            <Cell v={r[1]} />
                          </td>
                          <td>
                            <Cell v={r[2]} />
                          </td>
                          <td>
                            <Cell v={r[3]} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null,
          )}
        </section>

        <section className={s.shared} aria-labelledby="every">
          <h2 id="every" className={s.display}>
            Every level is built on the same EasyLink AI
          </h2>
          <div className={s.tiles}>
            {SHARED.map(([title, body]) => (
              <div key={title} className={s.tile}>
                <b>{title}</b>
                <span>{body}</span>
              </div>
            ))}
          </div>
        </section>

        <footer className={s.foot}>
          <span>Prices in AUD, excluding GST. Change level or design volume at any time; unused designs don&apos;t roll over.</span>
          <a href="#compare">Compare every feature ↑</a>
        </footer>
      </div>
    </div>
  );
}
