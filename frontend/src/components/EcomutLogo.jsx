import { useId } from 'react';

export function EcomutCartIcon({ className = 'h-9 w-9' }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 120 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="64" y1="22" x2="64" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A68EF9" />
          <stop offset="55%" stopColor="#7B5CF5" />
          <stop offset="100%" stopColor="#5330EE" />
        </linearGradient>
      </defs>
      <path
        d="M11 16H27.5C30.4 16 32.9 18 33.6 20.8L36.2 31"
        stroke="#9E86F7"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M30.5 27H104.5C108.1 27 110.8 30.3 110.1 33.8L101.4 74.3C100.8 77.1 98.3 79 95.5 79H42.2C39.3 79 36.8 77 36.3 74.1L27.9 33.6C27.2 30.2 29.8 27 33.3 27H30.5Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M79.2 55.6H60.1C60.6 59.1 63.3 61.2 67.3 61.2C70.1 61.2 72.3 60.3 74.1 58.7L78.4 62.9C75.7 65.7 71.9 67.2 66.9 67.2C58.2 67.2 52.6 61.6 52.6 53.4C52.6 45.2 58.2 39.5 66.3 39.5C74.6 39.5 79.6 45 79.6 53.2C79.6 54.1 79.5 54.9 79.2 55.6ZM60.1 50.6H72.3C71.9 47.4 69.6 45.3 66.3 45.3C63 45.3 60.7 47.4 60.1 50.6Z"
        fill="#FFFFFF"
      />
      <circle cx="48" cy="93.5" r="8.5" fill="#F25C22" />
      <circle cx="86" cy="93.5" r="8.5" fill="#F25C22" />
    </svg>
  );
}

/**
 * Official Group 4 "ecomut" brand lockup (Mockup PDF Page 1).
 * - variant="compact": horizontal header lockup (cart icon + italic "ecomut")
 * - variant="hero": vertical centered lockup for Auth left panel (large cart icon + "ecomut" + "E-Commerce · HCMUT")
 */
export default function EcomutLogo({ variant = 'compact', theme = 'light' }) {
  if (variant === 'hero') {
    return (
      <div className="flex flex-col items-center text-center select-none">
        <div className="rounded-3xl bg-white/10 p-5 shadow-lg shadow-indigo-950/20 backdrop-blur-xs">
          <EcomutCartIcon className="h-28 w-28 drop-shadow-md" />
        </div>
        <span className="mt-6 text-5xl font-black tracking-tight text-white italic">
          ecomut
        </span>
        <span className="mt-2.5 text-base font-medium tracking-wide text-indigo-100">
          E-Commerce · HCMUT
        </span>
      </div>
    );
  }

  const wordColor = theme === 'dark' ? 'text-white' : 'text-[#1e1354]';
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <EcomutCartIcon className="h-8 w-8 shrink-0" />
      <span className={`text-xl font-black tracking-tight italic ${wordColor}`}>
        ecomut
      </span>
    </span>
  );
}
