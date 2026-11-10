import { cn } from "@/lib/cn";

/** Selector de sabor para aguas (no cambia el precio). */
export function FlavorPicker({
  flavors,
  value,
  onChange,
  className,
}: {
  flavors: string[];
  value: string;
  onChange: (next: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-sm font-medium text-ink">Sabor</p>
      <div
        role="radiogroup"
        aria-label="Sabor del agua"
        className="flex flex-wrap gap-2"
      >
        {flavors.map((flavor) => {
          const active = value === flavor;
          return (
            <button
              key={flavor}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(flavor)}
              className={cn(
                "min-h-11 rounded-[10px] border px-3 py-2 text-sm font-semibold transition",
                active
                  ? "border-terracotta bg-white text-ink shadow-[0_6px_18px_rgb(30_23_16_/0.10)] ring-1 ring-terracotta/35"
                  : "border-ink/10 bg-ink/[0.03] text-clay hover:border-ink/20 hover:bg-white/70 hover:text-ink",
              )}
            >
              {flavor}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-clay">El sabor no cambia el precio.</p>
    </div>
  );
}
