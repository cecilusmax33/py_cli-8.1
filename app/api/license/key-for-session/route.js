import { getLicenseForSession, storeEnabled } from "../../../../lib/license.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/license/key-for-session?session_id=cs_...
export async function GET(req) {
  const sessionId = new URL(req.url).searchParams.get("session_id");
  if (!sessionId) return Response.json({ success: false, error: "session_id_required" }, { status: 400 });
  if (!storeEnabled()) return Response.json({ success: false, error: "not_found" }, { status: 404 });
  try {
    const record = await getLicenseForSession(sessionId);
    if (!record) return Response.json({ success: false, error: "not_found" }, { status: 404 });
    return Response.json({ success: true, key: record.key, plan: record.plan, expiresAt: record.expiresAt });
  } catch {
    return Response.json({ success: false, error: "lookup_failed" }, { status: 500 });
  }
}
