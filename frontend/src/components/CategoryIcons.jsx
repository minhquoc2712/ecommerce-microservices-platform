/**
 * Dual-tone line icons inspired by Phong Cach Xanh's "Danh muc chinh" category cards:
 * #0f172a crisp dark linework + #5532f0 / #2563eb royal-indigo accent fills.
 */
export function CategoryIcon({ category, className = 'h-14 w-14' }) {
  const key = String(category || '').toLowerCase();

  if (key.includes('mice') || (key.includes('mouse') && !key.includes('pad') && !key.includes('acc'))) {
    // Gaming Mice
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M20 25C20 16.7157 25.3726 11 32 11C38.6274 11 44 16.7157 44 25V39C44 47.8366 38.6274 54 32 54C25.3726 54 20 47.8366 20 39V25Z"
          stroke="currentColor"
          strokeWidth="2.6"
        />
        <path
          d="M21.2 42.5C22.8 48.2 26.9 52.5 32 52.5C37.1 52.5 41.2 48.2 42.8 42.5C39.5 45.2 35.9 46.5 32 46.5C28.1 46.5 24.5 45.2 21.2 42.5Z"
          fill="#2563EB"
        />
        <rect x="29.5" y="17" width="5" height="10" rx="2.5" fill="#2563EB" stroke="currentColor" strokeWidth="2" />
        <path d="M32 6V11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('keyboard')) {
    // Keyboards (Mechanical & HE)
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M32 12C32 9.5 35 9.5 35 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="8" y="18" width="48" height="30" rx="5" stroke="currentColor" strokeWidth="2.6" fill="#FFFFFF" />
        {/* Top key row */}
        <rect x="13" y="23" width="5" height="4.5" rx="1" fill="#0F172A" />
        <rect x="20" y="23" width="5" height="4.5" rx="1" fill="#2563EB" />
        <rect x="27" y="23" width="5" height="4.5" rx="1" fill="#0F172A" />
        <rect x="34" y="23" width="5" height="4.5" rx="1" fill="#0F172A" />
        <rect x="41" y="23" width="10" height="4.5" rx="1" fill="#0F172A" />
        {/* Middle key row (WASD highlight) */}
        <rect x="13" y="30" width="5" height="4.5" rx="1" fill="#2563EB" />
        <rect x="20" y="30" width="5" height="4.5" rx="1" fill="#2563EB" />
        <rect x="27" y="30" width="5" height="4.5" rx="1" fill="#2563EB" />
        <rect x="34" y="30" width="5" height="4.5" rx="1" fill="#0F172A" />
        <rect x="41" y="30" width="10" height="4.5" rx="1" fill="#0F172A" />
        {/* Spacebar row */}
        <rect x="13" y="37.5" width="6" height="4.5" rx="1" fill="#0F172A" />
        <rect x="21" y="37.5" width="22" height="4.5" rx="1.2" fill="#2563EB" />
        <rect x="45" y="37.5" width="6" height="4.5" rx="1" fill="#0F172A" />
      </svg>
    );
  }

  if (key.includes('pad')) {
    // Mousepads
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect x="10" y="16" width="44" height="32" rx="5" stroke="currentColor" strokeWidth="2.6" fill="#FFFFFF" />
        <path d="M41 44L50 35V43C50 43.5523 49.5523 44 49 44H41Z" fill="#2563EB" />
        <path d="M40 44L50 34" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('accessor')) {
    // Mouse Accessories (Skates & 8K Dongles)
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M18 22C21 14 43 14 46 22C47 24.5 44.5 26 42 25.2C36 23.5 28 23.5 22 25.2C19.5 26 17 24.5 18 22Z"
          stroke="currentColor"
          strokeWidth="2.6"
          fill="#FFFFFF"
        />
        <rect x="22" y="29" width="20" height="6" rx="3" stroke="#2563EB" strokeWidth="2.6" fill="#DBEAFE" />
        <path
          d="M18 42C21 50 43 50 46 42C47 39.5 44.5 38 42 38.8C36 40.5 28 40.5 22 38.8C19.5 38 17 39.5 18 42Z"
          stroke="currentColor"
          strokeWidth="2.6"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key.includes('headset') || key.includes('audio')) {
    // Gaming Headsets & IEMs
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M16 33V29C16 20.1634 23.1634 13 32 13C40.8366 13 48 20.1634 48 29V33"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <rect x="12" y="31" width="8" height="15" rx="4" fill="#2563EB" stroke="currentColor" strokeWidth="2.4" />
        <rect x="44" y="31" width="8" height="15" rx="4" fill="#2563EB" stroke="currentColor" strokeWidth="2.4" />
        <path d="M48 46C48 50.5 43 53 35 53H31" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="29" cy="53" r="2.5" fill="#2563EB" />
      </svg>
    );
  }

  if (key.includes('chair')) {
    // Ergonomic Chairs
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M23 12H41C42.6 12 43.8 13.5 43.4 15.1L40.5 29C40.1 30.8 38.5 32 36.7 32H27.3C25.5 32 23.9 30.8 23.5 29L20.6 15.1C20.2 13.5 21.4 12 23 12Z"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="#FFFFFF"
        />
        <rect x="26.5" y="23" width="11" height="5" rx="2" fill="#2563EB" />
        <path d="M16 27H21M43 27H48" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M18 27V36H46V27" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="21" y="36" width="22" height="5" rx="2.5" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.5" />
        <path d="M32 41V50M32 50L22 54M32 50L42 54" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="22" cy="55.5" r="2" fill="#2563EB" />
        <circle cx="32" cy="55.5" r="2" fill="#2563EB" />
        <circle cx="42" cy="55.5" r="2" fill="#2563EB" />
      </svg>
    );
  }

  // Laptops (default / creator & gaming laptops)
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="13" y="15" width="38" height="25" rx="3.5" stroke="currentColor" strokeWidth="2.6" fill="#FFFFFF" />
      <path d="M25 26L30 31L39 22" stroke="#2563EB" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M8 43H56L53 48H11L8 43Z"
        fill="#DBEAFE"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="27" y="43" width="10" height="2.2" rx="1" fill="#2563EB" />
    </svg>
  );
}
