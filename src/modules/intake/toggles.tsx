import { cn } from "cn";

/** Prawdziwe pole `radio` albo `checkbox` w stylu pigułki; fokus i stan widać na całej pigułce. */
export function Toggle({
  type,
  name,
  value,
  label,
  checked,
  onChange,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "bg-card relative flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm",
        "has-[:checked]:border-primary has-[:checked]:bg-tone-blue has-[:checked]:text-primary has-[:checked]:font-medium",
        "has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-3",
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        checked={checked}
        onChange={onChange ? (event) => onChange(event.target.checked) : undefined}
      />
      {label}
    </label>
  );
}
