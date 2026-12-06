"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Na telefonie długi opis zajmuje 4 wiersze, dopóki ktoś nie poprosi o całość. */
export function FaultText({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const element = ref.current!;
    const watch = new ResizeObserver(() =>
      setClipped(element.scrollHeight > element.clientHeight + 1),
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  return (
    <div>
      <p
        ref={ref}
        className={cn("break-words whitespace-pre-line", !open && "max-md:line-clamp-4")}
      >
        {text}
      </p>
      {!open && clipped && (
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-sm underline">
          Pokaż całość
        </button>
      )}
    </div>
  );
}
