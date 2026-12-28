import { MANUFACTURERS, bikesByBrand } from "@/domain/catalog";
import { ok } from "@/server/http";

/** GET /api/v1/manufacturers */
export async function GET() {
  return ok(MANUFACTURERS.map((m) => ({ ...m, vehicleCount: bikesByBrand(m.slug).length })), { total: MANUFACTURERS.length });
}
