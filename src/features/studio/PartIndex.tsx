import type { ComponentCategory, ComponentInfo } from "@/domain/types";
import { CATEGORY_COLOR, CATEGORY_LABEL } from "@/domain/components";

/** Every explained part on this drivetrain, grouped by category. Nothing ranked. */
export function PartIndex({ components, onPick }: { components: ComponentInfo[]; onPick: (id: string) => void }) {
  const groups = new Map<ComponentCategory, ComponentInfo[]>();
  for (const c of components) groups.set(c.category, [...(groups.get(c.category) ?? []), c]);

  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([category, items]) => (
        <section key={category}>
          <div className="flex items-baseline gap-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[category] }} aria-hidden="true" />
            <h3 className="label">{CATEGORY_LABEL[category]}</h3>
            <span className="text-[11px] tabular-nums text-faint">{items.length}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {items.map((c) => (
              <button key={c.id} className="chip" onClick={() => onPick(c.id)}>{c.name}</button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
