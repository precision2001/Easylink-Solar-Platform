/** Inline icons drawn to match the EasyLink pipeline card mock-ups. */

export function EasyLinkMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="16" cy="16" r="6.2" fill="#FFE135" />
      <path
        d="M16 4.2v3.4M16 24.4v3.4M4.2 16h3.4M24.4 16h3.4M7.4 7.4l2.4 2.4M22.2 22.2l2.4 2.4M7.4 24.6l2.4-2.4M22.2 9.8l2.4-2.4"
        stroke="#FFE135"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M20.2 27.6c6.4-1.4 11.2-6.6 12.2-13.2-6.8.6-12.4 4.6-14.8 10.8 1.2.8 2 1.6 2.6 2.4z"
        fill="#38BDF8"
      />
      <path d="M22.4 26.8c2.8-3.4 6.4-5.8 10.4-6.8" fill="none" stroke="#0B2744" strokeWidth="1.1" />
    </svg>
  );
}

export function LeafMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 19c8.8-1.2 14.2-7.4 15.4-15.4C12.2 4.8 6.2 10.4 5 19z"
        fill="none"
        stroke="#38BDF8"
        strokeWidth="1.7"
      />
      <path d="M7.2 16.6c3.2-3.4 6.8-6.2 11.2-8.2" fill="none" stroke="#38BDF8" strokeWidth="1.4" />
    </svg>
  );
}

export function GoldLeafMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14.2" fill="none" stroke="#F5D76E" strokeWidth="1.4" />
      <path d="M16 26c0-8 1.4-13.4 1.4-18.4" stroke="#F5D76E" strokeWidth="1.3" />
      <path d="M16 20.5c-4.4-1.2-7.2-4.4-8.2-8.6 4.6.4 7.6 3.2 8.2 8.6z" fill="#F5D76E" />
      <path d="M16.2 18.8c4.2-1.4 6.8-4.6 7.6-8.8-4.4.6-7.2 3.4-7.6 8.8z" fill="#FFE135" />
      <path d="M16 14.6c-3.2-1.6-4.8-4.2-5-7.4 3.4.8 5.2 3.2 5 7.4z" fill="#F5D76E" />
      <path d="M16.2 13.4c3-1.6 4.6-4.2 4.8-7.4-3.2.8-5 3.2-4.8 7.4z" fill="#FFE135" />
    </svg>
  );
}

export function PinIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M8 1.4a4.3 4.3 0 0 0-4.3 4.3c0 3.3 4.3 8.9 4.3 8.9s4.3-5.6 4.3-8.9A4.3 4.3 0 0 0 8 1.4zm0 5.8A1.5 1.5 0 1 1 8 4.2a1.5 1.5 0 0 1 0 3z"
        fill="#FFE135"
      />
    </svg>
  );
}

export function OverdueBang() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="#1a1200" />
      <path d="M8 4.1v5" stroke="#FFE135" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="8" cy="11.4" r="1" fill="#FFE135" />
    </svg>
  );
}

export function StarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.2 14.6 9l6.2.6-4.7 4.1 1.4 6.1L12 16.8 6.5 19.8l1.4-6.1L3.2 9.6 9.4 9z"
        fill="none"
        stroke="#FFE135"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BoltIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13.2 2.4 5.6 13.2h5.2L9.6 21.6l8.8-12.2h-5.4z" fill="#FFE135" />
    </svg>
  );
}

export function AuRingIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <text x="12" y="15.2" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FFE135">
        AU
      </text>
    </svg>
  );
}

export function AuShieldIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.6 20 5.4v6.3c0 5-3.4 8.4-8 9.7-4.6-1.3-8-4.7-8-9.7V5.4z"
        fill="none"
        stroke="#FFE135"
        strokeWidth="1.6"
      />
      <text x="12" y="14.4" textAnchor="middle" fontSize="7.2" fontWeight="800" fill="#FFE135">
        AU
      </text>
    </svg>
  );
}

export function ShieldCheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.6 20 5.4v6.3c0 5-3.4 8.4-8 9.7-4.6-1.3-8-4.7-8-9.7V5.4z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="m8.2 12.1 2.5 2.5 5.2-5.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="4.1" fill="#FFE135" />
      <path
        d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M5.1 18.9l1.7-1.7M17.2 6.8l1.7-1.7"
        stroke="#FFE135"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PanelSunIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14.2" fill="none" stroke="#FFE135" strokeWidth="1.5" />
      <circle cx="20.4" cy="10.2" r="3.1" fill="#FFE135" />
      <path d="M20.4 5.4v1.6M20.4 13.4v1.6M15.6 10.2h1.6M23.6 10.2h1.6" stroke="#FFE135" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M7.4 22.6h13.4l3.2-8.2H10.6z" fill="#123152" stroke="#FFE135" strokeWidth="1.2" />
      <path d="M10.2 22.6 12.8 14.4M14.4 22.6 16.4 14.4M18.6 22.6 20 14.4M8.8 19.8h13.2M9.6 17.2h12.4" stroke="#7DD3FC" strokeWidth="0.7" />
    </svg>
  );
}

export function LeafCircleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14.2" fill="none" stroke="#FFE135" strokeWidth="1.5" />
      <path d="M9 22c7.4-1 12-6.2 13-13.2C14.4 9.8 9.8 14.6 9 22z" fill="#FFE135" />
    </svg>
  );
}

export function ChartIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M6 24V16h4v8zm7 0V12h4v12zm7 0V8h4v16z" fill="#FFE135" />
      <path d="M7 14.5 14 10l5 3 7-8" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <path d="M22.4 5.2H27v4.6" fill="none" stroke="#FFE135" strokeWidth="1.6" />
    </svg>
  );
}

export function BatteryBoltIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="4.5" width="12" height="16.5" rx="2.2" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <rect x="9.2" y="2.4" width="5.6" height="2.4" rx="0.6" fill="#FFE135" />
      <path d="M13.1 8.2 9.4 13h3l-1.1 4.6 4.3-5.6h-3z" fill="#FFE135" />
    </svg>
  );
}

export function HouseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 11.2 12 4.4l8 6.8V20H4z" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <path d="M10 20v-6h4v6" fill="none" stroke="#FFE135" strokeWidth="1.6" />
    </svg>
  );
}

export function LinkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M9.4 14.6 8 16a3.4 3.4 0 0 1-4.8-4.8l2.6-2.6A3.4 3.4 0 0 1 10.6 8"
        fill="none"
        stroke="#FFE135"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M14.6 9.4 16 8a3.4 3.4 0 0 1 4.8 4.8l-2.6 2.6A3.4 3.4 0 0 1 13.4 16"
        fill="none"
        stroke="#FFE135"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CalendarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="15" rx="2" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <path d="M3.5 10h17M8 3.5v4M16 3.5v4" stroke="#FFE135" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function PeopleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8" r="2.6" fill="none" stroke="#FFE135" strokeWidth="1.5" />
      <circle cx="16.2" cy="9" r="2.1" fill="none" stroke="#FFE135" strokeWidth="1.5" />
      <path d="M3.8 18.6c.4-3.2 2.6-5 5.2-5s4.8 1.8 5.2 5" fill="none" stroke="#FFE135" strokeWidth="1.5" />
      <path d="M14.2 18.6c.3-2.2 1.6-3.6 3.4-3.6 1.5 0 2.7.9 3.2 2.4" fill="none" stroke="#FFE135" strokeWidth="1.5" />
    </svg>
  );
}

export function DroneIcon({ uid, size = 28 }: { uid: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-drone`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE135" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21.4" fill="none" stroke={`url(#${uid}-drone)`} strokeWidth="1.7" />
      <circle cx="13" cy="15" r="4.1" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <circle cx="35" cy="15" r="4.1" fill="none" stroke="#FFE135" strokeWidth="1.6" />
      <circle cx="13" cy="33" r="4.1" fill="none" stroke="#22D3EE" strokeWidth="1.6" />
      <circle cx="35" cy="33" r="4.1" fill="none" stroke="#22D3EE" strokeWidth="1.6" />
      <path d="M16.6 17.4 21 21.2M31.4 17.4 27 21.2M16.6 30.6 21 26.8M31.4 30.6 27 26.8" stroke="#F8FBFF" strokeWidth="1.5" />
      <rect x="19.2" y="20.4" width="9.6" height="7.4" rx="1.8" fill="#FFE135" />
      <circle cx="24" cy="24.1" r="1.5" fill="#08111F" />
      <path d="M24 27.8v3.2" stroke="#22D3EE" strokeWidth="1.4" />
    </svg>
  );
}

export function DroneGlyph({ size = 16, color = "#22D3EE" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="7.2" cy="8.2" r="3.1" fill="none" stroke={color} strokeWidth="1.5" />
      <circle cx="24.8" cy="8.2" r="3.1" fill="none" stroke={color} strokeWidth="1.5" />
      <circle cx="7.2" cy="23.8" r="3.1" fill="none" stroke={color} strokeWidth="1.5" />
      <circle cx="24.8" cy="23.8" r="3.1" fill="none" stroke={color} strokeWidth="1.5" />
      <path d="M10 10.2 13.4 13.4M22 10.2 18.6 13.4M10 21.8 13.4 18.6M22 21.8 18.6 18.6" stroke={color} strokeWidth="1.4" />
      <rect x="12.2" y="13.2" width="7.6" height="5.8" rx="1.4" fill={color} />
    </svg>
  );
}

export function ResidentialArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id={`${uid}-panel`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#FFE135" />
        </linearGradient>
      </defs>
      <ellipse cx="56" cy="90" rx="42" ry="5" fill="#38BDF8" opacity="0.18" />
      <path
        d="M18 56 56 24l38 32v32H18z"
        fill="#0B1F38"
        stroke="#FFE135"
        strokeWidth="2.1"
        filter={`url(#${uid}-glow)`}
      />
      <path d="M70 30v-8h8v14" fill="#0B1F38" stroke="#FFE135" strokeWidth="1.6" />
      <path d="M26 50 56 26l30 24" fill="none" stroke="#38BDF8" strokeWidth="1.3" />
      <path d="M32 48h30l6-12H38z" fill={`url(#${uid}-panel)`} stroke="#FFE135" strokeWidth="0.8" />
      <path d="M36 48 40 36M42 48 46 36M48 48 52 36M54 48 58 36M34 44h30M33 40h30" stroke="#0B1A2E" strokeWidth="0.7" />
      <rect x="48" y="64" width="16" height="24" fill="#08111F" stroke="#FFE135" strokeWidth="1.3" />
      <rect x="28" y="62" width="12" height="12" fill="#102844" stroke="#38BDF8" strokeWidth="1.1" />
      <path d="M34 62v12M28 68h12" stroke="#38BDF8" strokeWidth="0.8" />
      <rect x="74" y="62" width="12" height="12" fill="#102844" stroke="#38BDF8" strokeWidth="1.1" />
      <path d="M80 62v12M74 68h12" stroke="#38BDF8" strokeWidth="0.8" />
      <path d="M16 86c4-8 12-8 16 0M28 86c4-7 12-7 16 0M78 86c4-7 12-7 16 0" fill="#0E3A4A" stroke="#38BDF8" strokeWidth="1" />
      <path d="M96 86V62" stroke="#38BDF8" strokeWidth="1.4" />
      <path d="M96 64c-8-2-10-10-6-16 8 4 10 10 6 16z" fill="#22D3EE" opacity="0.9" />
      <path d="M96 70c8-2 11-9 7-15-8 3-10 9-7 15z" fill="#38BDF8" opacity="0.85" />
    </svg>
  );
}

export function ApartmentArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-ap`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1B3B60" />
          <stop offset="100%" stopColor="#0B1A2E" />
        </linearGradient>
      </defs>
      <rect x="10" y="30" width="30" height="60" fill={`url(#${uid}-ap)`} stroke="#7DD3FC" strokeWidth="1.1" />
      <rect x="42" y="14" width="36" height="76" fill={`url(#${uid}-ap)`} stroke="#FFE135" strokeWidth="1.3" />
      <rect x="80" y="26" width="30" height="64" fill={`url(#${uid}-ap)`} stroke="#7DD3FC" strokeWidth="1.1" />
      <path d="M12 30h26l4-8H16z" fill="#1E3A5F" stroke="#FFE135" strokeWidth="0.9" />
      <path d="M46 14h28l4-8H50z" fill="#1E3A5F" stroke="#FFE135" strokeWidth="0.9" />
      <path d="M82 26h26l3-7H85z" fill="#1E3A5F" stroke="#FFE135" strokeWidth="0.9" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1].map((c) => <rect key={`a${r}${c}`} x={15 + c * 11} y={38 + r * 12} width="7" height="7" rx="0.6" fill="#FDE68A" opacity="0.88" />),
      )}
      {[0, 1, 2, 3, 4].map((r) =>
        [0, 1, 2].map((c) => <rect key={`b${r}${c}`} x={48 + c * 9} y={22 + r * 12} width="6" height="7" rx="0.6" fill="#FDE68A" opacity="0.92" />),
      )}
      {[0, 1, 2, 3].map((r) =>
        [0, 1].map((c) => <rect key={`c${r}${c}`} x={86 + c * 10} y={34 + r * 12} width="6" height="7" rx="0.6" fill="#FDE68A" opacity="0.85" />),
      )}
      <circle cx="18" cy="22" r="9" fill="#0B1A2E" stroke="#FFE135" strokeWidth="1.2" />
      <circle cx="20.4" cy="19.4" r="2.2" fill="#FFE135" />
      <path d="M12.4 26.4h9.2l1.8-4.4h-9.2z" fill="#123152" stroke="#FFE135" strokeWidth="0.7" />
    </svg>
  );
}

export function SolarBatteryArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-sb`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE135" />
          <stop offset="100%" stopColor="#F5B700" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="50" r="36" fill="#0B1A2E" stroke={`url(#${uid}-sb)`} strokeWidth="2.6" />
      <circle cx="60" cy="34" r="9" fill="none" stroke="#FFE135" strokeWidth="1.8" />
      <path d="M60 20v-5M60 53v-4M45 34h-5M80 34h-5M49 23l-3.4-3.4M74.4 23 78 19.6" stroke="#FFE135" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M34 70h34l8-16H42z" fill="#123152" stroke="#FFE135" strokeWidth="1.3" />
      <path d="M40 70 46 54M48 70 53 54M56 70 60 54M64 70 67 54M38 64h32M40 59h30" stroke="#7DD3FC" strokeWidth="0.7" />
      <rect x="70" y="50" width="18" height="28" rx="3.2" fill="#08111F" stroke="#FFE135" strokeWidth="1.5" />
      <rect x="75" y="46.5" width="8" height="4" rx="1" fill="#FFE135" />
      <path d="M80.4 56.5 75.2 64h4.2l-1.4 8.2 6.2-8.8h-4.2z" fill="#FFE135" />
    </svg>
  );
}

export function BatteryArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-bat`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="45%" stopColor="#A3E635" />
          <stop offset="100%" stopColor="#FFE135" />
        </linearGradient>
        <linearGradient id={`${uid}-house`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3A2A08" />
          <stop offset="100%" stopColor="#0B1A2E" />
        </linearGradient>
      </defs>
      <path d="M18 82V48L60 16l42 32v34z" fill={`url(#${uid}-house)`} opacity="0.95" />
      <rect x="44" y="28" width="32" height="54" rx="7" fill="#08111F" stroke={`url(#${uid}-bat)`} strokeWidth="2.8" />
      <rect x="54" y="22" width="12" height="7" rx="1.6" fill="#FFE135" />
      <rect x="50" y="36" width="20" height="8" rx="1.6" fill="#FFE135" />
      <rect x="50" y="47" width="20" height="8" rx="1.6" fill="#C6E84A" />
      <rect x="50" y="58" width="20" height="8" rx="1.6" fill="#5EE0C0" />
      <rect x="50" y="69" width="20" height="8" rx="1.6" fill="#22D3EE" />
    </svg>
  );
}

export function FarmArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="100%" stopColor="#FFE135" />
        </radialGradient>
      </defs>
      <circle cx="90" cy="24" r="13" fill={`url(#${uid}-sun)`} />
      <path
        d="M90 4v6M90 38v6M70 24h6M104 24h6M76 10l4 4M100 34l4 4M76 38l4-4M100 14l4-4"
        stroke="#FFE135"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M6 88 30 56h68l16 32z" fill="#123152" stroke="#7DD3FC" strokeWidth="1.1" />
      <path d="M18 80h82M22 72h74M28 64h62" stroke="#7DD3FC" strokeWidth="0.8" />
      <path d="M38 56 28 88M54 56 50 88M70 56v32M86 56l6 32" stroke="#FFE135" strokeWidth="0.7" opacity="0.85" />
      <g transform="translate(42 30)">
        <circle cx="6" cy="5" r="3.2" fill="none" stroke="#FFE135" strokeWidth="1.3" />
        <circle cx="24" cy="5" r="3.2" fill="none" stroke="#FFE135" strokeWidth="1.3" />
        <path d="M9 7.2 13 11M21 7.2 17 11" stroke="#F8FBFF" strokeWidth="1.2" />
        <rect x="11" y="10" width="8" height="5.2" rx="1.2" fill="#FFE135" />
        <path d="M15 15.2v5.4" stroke="#FFE135" strokeWidth="1.2" />
        <path d="M12 24.5 15 20.6 18 24.5" fill="#FFE135" opacity="0.7" />
      </g>
    </svg>
  );
}

export function CommercialArt({ uid }: { uid: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#245784" />
          <stop offset="100%" stopColor="#0B1A2E" />
        </linearGradient>
      </defs>
      <rect x="6" y="30" width="64" height="60" fill={`url(#${uid}-glass)`} stroke="#9BD7F5" strokeWidth="1.2" />
      <path d="M10 30h52l6-10H16z" fill="#1E3A5F" stroke="#FFE135" strokeWidth="1" />
      <path d="M16 30 20 20M24 30 28 20M32 30 36 20M40 30 44 20M48 30 52 20" stroke="#7DD3FC" strokeWidth="0.6" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`${r}${c}`} x={12 + c * 18} y={38 + r * 12} width="13" height="8" fill="#FDE68A" opacity="0.72" />
        )),
      )}
      <circle cx="96" cy="40" r="18" fill="#FFE135" />
      <circle cx="96" cy="40" r="18" fill="none" stroke="#F5B700" strokeWidth="1.4" />
      <path
        d="M96 16v5M96 59v5M72 40h5M115 40h5M79 23l3.4 3.4M109.6 53.6 113 57M79 57l3.4-3.4M109.6 26.4 113 23"
        stroke="#FFE135"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path d="M86 46h16l3-8H89z" fill="#1A1200" />
      <path d="M89 46 91.4 38M93.4 46 95.2 38M97.8 46 99 38M87.4 43.2h15.2" stroke="#FFE135" strokeWidth="0.6" />
    </svg>
  );
}
