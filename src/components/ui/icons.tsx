type IconProps = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function PlusIcon({ className }: IconProps) {
  return (<svg {...base} className={className}><path d="M12 5v14M5 12h14" /></svg>);
}
export function SearchIcon({ className }: IconProps) {
  return (<svg {...base} className={className}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
}
export function FilterIcon({ className }: IconProps) {
  return (<svg {...base} className={className}><path d="M4 6h16M7 12h10M10 18h4" /></svg>);
}
export function XIcon({ className }: IconProps) {
  return (<svg {...base} className={className}><path d="M18 6 6 18M6 6l12 12" /></svg>);
}
export function MoreIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}
export function ArrowLeftIcon({ className }: IconProps) {
  return (<svg {...base} className={className}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>);
}
