"use client";

import Link from "next/link";
import { useId } from "react";
import { LEAD_STAGE_LABEL, initials, personName, type PipelineLead } from "@/lib/admin/leads-pipeline";
import { pipelineCardModel, type PipelineProjectType } from "@/lib/admin/pipeline-card";
import {
  ApartmentArt,
  AuRingIcon,
  AuShieldIcon,
  BatteryArt,
  BatteryBoltIcon,
  BoltIcon,
  CalendarIcon,
  ChartIcon,
  CommercialArt,
  DroneGlyph,
  DroneIcon,
  EasyLinkMark,
  FarmArt,
  GoldLeafMark,
  HouseIcon,
  LeafCircleIcon,
  LeafMark,
  LinkIcon,
  OverdueBang,
  PanelSunIcon,
  PeopleIcon,
  PinIcon,
  ResidentialArt,
  ShieldCheckIcon,
  SolarBatteryArt,
  StarIcon,
  SunIcon,
} from "./pipeline-card-icons";
import s from "./pipeline-lead-card.module.css";

function ProjectArt({ type, uid }: { type: PipelineProjectType; uid: string }) {
  if (type === "apartments") return <ApartmentArt uid={uid} />;
  if (type === "commercial") return <CommercialArt uid={uid} />;
  if (type === "farm") return <FarmArt uid={uid} />;
  if (type === "battery") return <BatteryArt uid={uid} />;
  if (type === "solarBattery") return <SolarBatteryArt uid={uid} />;
  return <ResidentialArt uid={uid} />;
}

function titleNode(type: PipelineProjectType, label: string) {
  if (type === "apartments") {
    return (
      <>
        Apartment Complex <em>Solar</em>
      </>
    );
  }
  if (type === "commercial") {
    return (
      <>
        Commercial <em>Solar</em>
      </>
    );
  }
  if (type === "solarBattery") {
    return (
      <>
        Solar + Battery <em>Extension</em>
      </>
    );
  }
  if (type === "farm") return <em>{label}</em>;
  return label;
}

function starsFor(rating: number | null | undefined) {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return null;
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return "★★★★★".slice(0, filled) + "☆☆☆☆☆".slice(0, 5 - filled);
}

function MetricIcon({ metricKey, type }: { metricKey: string; type: PipelineProjectType }) {
  if (metricKey === "rating") return <StarIcon size={15} />;
  if (metricKey === "capacity") {
    if (type === "apartments") return <PanelSunIcon size={16} />;
    if (type === "solarBattery") return <BatteryBoltIcon size={15} />;
    return <BoltIcon size={15} />;
  }
  if (type === "apartments") return <ChartIcon size={16} />;
  if (type === "solarBattery") return <BoltIcon size={15} />;
  return <AuShieldIcon size={16} />;
}

function BrandRow({ type }: { type: PipelineProjectType }) {
  if (type === "farm") {
    return (
      <span className={s.brand}>
        <GoldLeafMark size={18} />
        <span className={s.brandName}>
          Easy<span>Link</span>
        </span>
      </span>
    );
  }
  return (
    <span className={s.brand}>
      <EasyLinkMark size={18} />
      <span className={s.brandName}>
        Easy<span>Link</span>
      </span>
      {type === "residential" ? <LeafMark size={13} /> : null}
    </span>
  );
}

export function PipelineLeadCard({
  lead,
  busy = false,
}: {
  lead: PipelineLead;
  busy?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const model = pipelineCardModel(lead);
  const variant =
    model.type === "apartments"
      ? s.apartments
      : model.type === "farm"
        ? s.farm
        : model.type === "battery"
          ? s.battery
          : model.type === "commercial"
            ? s.commercial
            : "";
  const starText = starsFor(lead.rating);

  return (
    <Link
      href={`/master/customers/${lead.id}`}
      draggable={false}
      className={`${s.shell} ${variant}`}
      aria-label={`${model.customerName}, ${model.typeLabel}`}
    >
      <span className={s.inner}>
        <span className={s.top}>
          <BrandRow type={model.type} />
          {lead.owner ? (
            <span title={`Owner: ${personName(lead.owner)}`} className={s.owner}>
              {initials(lead.owner)}
            </span>
          ) : (
            <span title="No owner yet" className={s.ownerEmpty} />
          )}
        </span>

        <span className={s.hero}>
          <span className={s.art}>
            <ProjectArt type={model.type} uid={uid} />
          </span>
          <span className={s.copy}>
            <strong className={s.title}>{titleNode(model.type, model.typeLabel)}</strong>
            <span className={s.customer}>{model.customerName}</span>
            {model.location ? (
              <span className={s.location}>
                <PinIcon />
                <span>{model.location}</span>
              </span>
            ) : null}
            {model.overdueLabel ? (
              <span className={s.overdue}>
                {model.overdueLabel} <OverdueBang />
              </span>
            ) : null}
          </span>
        </span>

        {model.type === "commercial" ? (
          <span className={s.split}>
            <span className={s.splitBox}>
              <span>{model.overdue ? "Status" : "Stage"}</span>
              <strong>{model.overdueLabel ?? LEAD_STAGE_LABEL[lead.stage]}</strong>
            </span>
            <span className={s.splitBox}>
              <span>Capacity</span>
              <strong>{model.metrics[1]?.value}</strong>
            </span>
          </span>
        ) : null}

        {model.type === "battery" || model.type === "farm" || model.type === "commercial" ? (
          <span className={s.copy}>
            {model.type === "farm" ? (
              <span className={s.metricIconRow}>
                <BoltIcon size={14} />
                <span className={s.metricLabel}>Capacity</span>
              </span>
            ) : (
              <span className={s.metricLabel}>{model.type === "commercial" ? "Value" : "Capacity"}</span>
            )}
            <strong className={s.metricValue} style={{ fontSize: 18, textAlign: "left" }}>
              {model.type === "commercial" ? model.valueLabel : model.metrics[1]?.value}
            </strong>
            {starText ? (
              <span className={s.stars}>{starText}</span>
            ) : (
              <span className={s.metricHint}>
                {model.ratingHint}: {model.ratingLabel}
              </span>
            )}
          </span>
        ) : (
          <span className={s.metrics}>
            {model.metrics.map((m) => (
              <span key={m.key} className={s.metric}>
                <span className={s.metricGlyph}>
                  <MetricIcon metricKey={m.key} type={model.type} />
                </span>
                <span className={s.metricLabel}>{m.label}</span>
                <span className={s.metricValue}>{m.value}</span>
                <span className={s.metricHint}>{m.hint}</span>
              </span>
            ))}
          </span>
        )}

        {model.type === "battery" ? (
          <span className={s.badges}>
            <span className={s.au}>
              <AuRingIcon size={14} /> AU COMPLIANT
            </span>
            <span className={`${s.au} ${s.auCyan}`}>
              <DroneGlyph size={14} /> {model.droneCleaning ? "DRONE VERIFIED" : "DRONE READY"}
            </span>
          </span>
        ) : model.type === "farm" ? (
          <span className={s.au}>
            <DroneGlyph size={13} color="#FFE135" />
            {model.droneCleaning ? "SMART CLEANING · DRONE OPTIMIZED" : "AU MADE · DRONE CLEANING"}
          </span>
        ) : model.type === "commercial" ? (
          <span className={s.badges}>
            <span className={s.au}>
              <StarIcon size={12} /> EASYLINK CERTIFIED
            </span>
            <span className={`${s.au} ${s.auCyan}`}>
              <DroneGlyph size={13} /> AU LOCAL SUPPORT
            </span>
          </span>
        ) : model.type === "solarBattery" ? (
          <span className={s.au}>
            <AuShieldIcon size={14} /> AUSTRALIAN COMPLIANT
          </span>
        ) : model.type === "apartments" ? (
          <span className={s.iconStrip}>
            <span>
              <DroneGlyph size={13} color="#FFE135" /> Drone
            </span>
            <span>
              <CalendarIcon size={13} /> Schedule
            </span>
            <span>
              <ShieldCheckIcon size={13} /> Support
            </span>
          </span>
        ) : (
          <span className={s.au}>
            <AuShieldIcon size={14} /> AU · Australian Owned
          </span>
        )}

        {model.type === "solarBattery" ? (
          <span className={s.iconStrip}>
            <span>
              <LeafCircleIcon size={14} /> Clean
            </span>
            <span>
              <HouseIcon size={13} /> Built
            </span>
            <span>
              <LinkIcon size={13} /> EasyLink
            </span>
          </span>
        ) : null}

        {model.type === "farm" ? (
          <span className={s.iconStrip}>
            <span>
              <SunIcon size={13} /> Clean
            </span>
            <span>
              <PeopleIcon size={13} /> Local
            </span>
            <span>
              <ShieldCheckIcon size={13} /> AU
            </span>
          </span>
        ) : null}

        {model.type !== "battery" ? (
          <span className={s.drone}>
            <DroneIcon uid={uid} />
            <span className={s.droneCopy}>
              <span className={s.droneTitle}>Drone Cleaning</span>
              <span className={s.droneHint}>
                {model.droneCleaning ? "Membership on this lead" : "EasyLink panel care"}
              </span>
            </span>
            <span className={s.dronePill}>
              <ShieldCheckIcon size={11} /> Open lead
            </span>
          </span>
        ) : null}

        <span className={s.next}>
          {model.nextTitle ? (
            <span className={s.nextTitle} title={model.nextTitle}>
              {model.nextTitle}
            </span>
          ) : null}
          <span className={`${s.nextDue} ${model.overdue ? s.nextDueLate : ""}`}>{model.dueText}</span>
        </span>
        {busy ? <span className={s.busy}>Moving…</span> : null}
      </span>
    </Link>
  );
}
