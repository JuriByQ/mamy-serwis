import { cn } from "@/lib/utils";

const PINS = [85.4, 89.1, 92.8, 96.5, 100.2];

/** Znak „C” (płytka i wtyczka) z nazwą; kolory z tokenów. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="mamyserwis" className={cn("flex items-center gap-2", className)}>
      <svg viewBox="0 0 112 112" aria-hidden="true" className="size-[30px] shrink-0">
        <rect width="112" height="112" rx="26" className="fill-primary" />
        <path
          d="M22,92 V48 C22,26 54,26 54,48 V74 V48 C54,26 94,26 94,48 V64"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary-foreground"
        />
        <path d="M88,62 H100 L103,71 H85 Z" className="fill-primary-foreground" />
        <rect x="82" y="70" width="24" height="30" rx="3" className="fill-primary-foreground" />
        {PINS.map((x) => (
          <rect key={x} x={x} y="86" width="1.9" height="12" className="fill-primary" />
        ))}
      </svg>
      <span className="text-xl tracking-tight">
        <b className="font-bold">mamy</b>serwis
      </span>
    </span>
  );
}
