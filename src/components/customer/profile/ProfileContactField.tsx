import { PortalIcon, type PortalIconName } from "@/components/customer/portal/PortalIcon";

export function ProfileContactField({ icon, label, value }: { icon: PortalIconName; label: string; value: string }) {
  return (
    <div className="hp-fact">
      <span>
        <PortalIcon name={icon} size={22} />
      </span>
      <div className="min-w-0">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  );
}
