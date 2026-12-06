import { cn } from "cn";
import { stageIndex, STAGES } from "./stage";
import { STATUS_LABELS, type OrderStatus } from "./status";

export function StepBar({ status }: { status: OrderStatus }) {
  const current = stageIndex(status);
  return (
    <div>
      <ol aria-label="Etapy zlecenia" className="grid grid-cols-5 gap-1.5">
        {STAGES.map((stage, index) => (
          <li
            key={stage.label}
            aria-current={index === current ? "step" : undefined}
            className={cn(
              "text-muted-foreground min-w-0 border-t-[3px] pt-1.5 text-[11px] break-words sm:text-[12.5px]",
              current !== null && index < current && "border-foreground text-foreground",
              index === current && "border-primary text-primary font-semibold",
            )}
          >
            {stage.label}
          </li>
        ))}
      </ol>
      {current === null && (
        <p className="text-muted-foreground mt-1 text-[12.5px]">{STATUS_LABELS[status]}</p>
      )}
    </div>
  );
}
