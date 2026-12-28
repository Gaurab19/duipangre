/**
 * Consistent JSON envelopes for /api/v1.
 *   success: { data, meta? }
 *   error:   { error: { code, message, details? } }
 * Every response carries an x-request-id for tracing.
 */

export function requestId() {
  return crypto.randomUUID();
}

export function ok<T>(data: T, meta?: Record<string, unknown>, init: { status?: number; id?: string } = {}) {
  return Response.json(meta ? { data, meta } : { data }, {
    status: init.status ?? 200,
    headers: { "x-request-id": init.id ?? requestId() },
  });
}

export function fail(status: number, code: string, message: string, details?: unknown, id?: string) {
  return Response.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status, headers: { "x-request-id": id ?? requestId() } },
  );
}

export function clampInt(v: string | null, def: number, min: number, max: number) {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}
