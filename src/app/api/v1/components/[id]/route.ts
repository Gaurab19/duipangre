import { COMPONENTS, getComponent } from "@/domain/components";
import { fail, ok } from "@/server/http";

export function generateStaticParams() {
  return COMPONENTS.map((c) => ({ id: c.id }));
}

/** GET /api/v1/components/{id} */
export async function GET(_req: Request, { params }: RouteContext<"/api/v1/components/[id]">) {
  const { id } = await params;
  const c = getComponent(id);
  return c ? ok(c) : fail(404, "not_found", `No component '${id}'.`);
}
