import { getStatusForKey, storeEnabled } from "../../../lib/license.js";
import { generateFiles } from "../../../lib/scaffold.js";
import { makeZip } from "../../../lib/zip.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/download { key, options } -> project ZIP (subscription required)
export async function POST(req) {
  if (!storeEnabled()) return Response.json({ error: "license_store_not_configured" }, { status: 503 });
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  let status = null;
  try { status = await getStatusForKey(body.key); } catch {
    return Response.json({ error: "license_lookup_failed" }, { status: 503 });
  }
  if (!status || !status.active) {
    return Response.json({ error: "subscription_required", message: "An active PyCLI Studio subscription key is required to download the full project." }, { status: 402 });
  }
  const { options, files } = generateFiles(body.options || {});
  const zip = makeZip(files.map((f) => ({ path: `${options.name}/${f.path}`, content: f.content })));
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${options.name}.zip"`,
    },
  });
}
