import { BIKES, bikeTitle, getBike, hasModel } from "@/domain/catalog";
import { fail, ok } from "@/server/http";

export function generateStaticParams() {
  return BIKES.map((b) => ({ slug: b.slug }));
}

/** GET /api/v1/vehicles/{slug} */
export async function GET(_req: Request, { params }: RouteContext<"/api/v1/vehicles/[slug]">) {
  const { slug } = await params;
  const bike = getBike(slug);
  if (!bike) return fail(404, "not_found", `No vehicle '${slug}'.`);
  return ok({ ...bike, title: bikeTitle(bike), hasModel: hasModel(bike) });
}
