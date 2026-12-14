import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const baseProps: IconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "square",
  strokeLinejoin: "miter",
  "aria-hidden": true,
};

export function PackagingMark(props: IconProps) {
  return (
    <svg {...baseProps} width={28} height={28} {...props}>
      <path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5v-9Z" />
      <path d="M3 7.5L12 12l9-4.5" />
      <path d="M12 12v9" />
      <path d="M7.5 5.25L16.5 9.75" stroke="var(--terracotta)" strokeWidth={2.2} />
    </svg>
  );
}

export function LedgerIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="3" width="18" height="18" />
      <path d="M3 9h18" />
      <path d="M9 9v12" />
      <path d="M13 14h5" />
      <path d="M13 17.5h3.5" />
    </svg>
  );
}

export function ReceivableIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M4 4h16v16H4z" />
      <path d="M8 9h8" />
      <path d="M8 13h5" />
      <path d="M15.5 14.5l2.5 2.5 3-3.5" />
    </svg>
  );
}

export function SealLockIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="5" y="11" width="14" height="10" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      <path d="M12 15v2.5" />
    </svg>
  );
}

export function PressBatchIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="4" width="7" height="7" />
      <rect x="14" y="4" width="7" height="7" />
      <rect x="3" y="14" width="18" height="6" />
      <path d="M7 17h10" />
    </svg>
  );
}

export function DualLaneIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="3" width="7.5" height="18" />
      <rect x="13.5" y="3" width="7.5" height="18" />
      <path d="M5.5 8h2.5" />
      <path d="M5.5 12h2.5" />
      <path d="M16 8h2.5" />
      <path d="M16 15h2.5" />
    </svg>
  );
}

export function SunShiftIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
    </svg>
  );
}

export function MoonShiftIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z" />
    </svg>
  );
}

export function AlertGateIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M12 3L2 20h20L12 3Z" />
      <path d="M12 9.5v4.5" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function CheckStampIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="3" width="18" height="18" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  );
}

export function CloseMarkIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  );
}

export function CollapseRailIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M9 4v16" />
      <path d="M13 12h4" />
    </svg>
  );
}

export function MenuRailIcon(props: IconProps) {
  return (
    <svg {...baseProps} {...props}>
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

export function ExternalLinkIcon(props: IconProps) {
  return (
    <svg {...baseProps} width={16} height={16} {...props}>
      <path d="M14 4h6v6" />
      <path d="M10 14L20 4" />
      <path d="M18 13v7H4V6h7" />
    </svg>
  );
}
