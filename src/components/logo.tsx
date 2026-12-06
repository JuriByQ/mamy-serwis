import { cn } from "@/lib/utils";

/** Znak „C”: „m” z kabla RJ45 w akcencie aplikacji (--primary). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 112 112" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="112" height="112" rx="26" className="fill-primary" />
      <path
        d="M22,92 V48 C22,26 54,26 54,48 V74 V48 C54,26 94,26 94,48 V64"
        fill="none"
        stroke="#fff"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M88,62 H100 L103,71 H85 Z" fill="#fff" />
      <rect x="82" y="70" width="24" height="30" rx="3" fill="#fff" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={85.4 + 3.7 * i} y="86" width="1.9" height="12" className="fill-primary" />
      ))}
    </svg>
  );
}

/** Znak z napisem; czytnik ekranu słyszy „mamyserwis” raz. */
export function Logo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="mamyserwis" className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span aria-hidden="true" className="text-lg tracking-tight">
        <b className="font-bold">mamy</b>
        <span className="font-normal">serwis</span>
      </span>
    </span>
  );
}
