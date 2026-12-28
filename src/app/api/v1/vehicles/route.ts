import { BIKES, bikeTitle, hasModel } from "@/domain/catalog";
import { clampInt, ok } from "@/server/http";

/** GET /api/v1/vehicles?brand=&type=&q=&model=3d|pending&page=&pageSize= */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const brand = url.searchParams.get("brand");
  const type = url.searchParams.get("type");
  const model = url.searchParams.get("model");
  const q = url.searchParams.get("q")?.toLowerCase().trim();
  const page = clampInt(url.searchParams.get("page"), 1, 1, 1000);
  const pageSize = clampInt(url.searchParams.get("pageSize"), 20, 1, 100);

  const all = BIKES.filter(
    (b) =>
      (!brand || b.brand === brand) &&
      (!type || b.type === type) &&
      (!q || `${bikeTitle(b)} ${b.segment}`.toLowerCase().includes(q)) &&
      (!model || (model === "3d" ? hasModel(b) : model === "pending" ? !hasModel(b) : true)),
  );
  const items = all.slice((page - 1) * pageSize, page * pageSize).map((b) => ({ ...b, title: bikeTitle(b), hasModel: hasModel(b) }));
  return ok(items, { page, pageSize, total: all.length });
}
