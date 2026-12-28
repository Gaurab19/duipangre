import { COMPONENTS } from "@/domain/components";
import { ok } from "@/server/http";

/** GET /api/v1/components?type=motorcycle|scooter&category=&q= */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const category = url.searchParams.get("category");
  const q = url.searchParams.get("q")?.toLowerCase().trim();
  const items = COMPONENTS.filter(
    (c) =>
      (!type || !c.only || c.only === type) &&
      (!category || c.category === category) &&
      (!q || `${c.name} ${c.aka.join(" ")}`.toLowerCase().includes(q)),
  );
  return ok(items, { total: items.length });
}
