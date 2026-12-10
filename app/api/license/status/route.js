import { getStatusForKey, storeEnabled } from "../../../../lib/license.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/license/status { key }
export async function POST(req) {
  if (!storeEnabled()) return Response.json({ success: false, error: "not_configured" }, { status: 503 });
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ success: false, error: "invalid_json" }, { status: 400 });
  }
  if (!body.key || typeof body.key !== "string") {
    return Response.json({ success: false, error: "key_required" }, { status: 400 });
  }
  try {
    const status = await getStatusForKey(body.key);
    if (!status) return Response.json({ success: false, error: "unknown_key" }, { status: 404 });
    return Response.json({ success: true, ...status });
  } catch {
    return Response.json({ success: false, error: "lookup_failed" }, { status: 500 });
  }
}
