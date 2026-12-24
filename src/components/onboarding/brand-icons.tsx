/** Plain one-colour drawings of the three networks: Lucide no longer has
 *  brand logos. Same 24-unit canvas and stroke as its icons. */

interface IconProps {
  className?: string;
}

const LINE = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function InstagramIcon({ className }: IconProps) {
  return (
    <svg {...LINE} className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17 7h.01" />
    </svg>
  );
}

export function TikTokIcon({ className }: IconProps) {
  return (
    <svg {...LINE} className={className}>
      <path d="M13.5 3v12.5a4 4 0 1 1-4-4" />
      <path d="M13.5 3a5.5 5.5 0 0 0 5.5 5.5" />
    </svg>
  );
}

export function YouTubeIcon({ className }: IconProps) {
  return (
    <svg {...LINE} className={className}>
      <rect x="2" y="5" width="20" height="14" rx="4" />
      <path d="m10 9 5 3-5 3z" fill="currentColor" />
    </svg>
  );
}
