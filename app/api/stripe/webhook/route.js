import { createHmac, timingSafeEqual } from "node:crypto";
import { PLANS, createLicenseForSession, expireSubscription, renewSubscription, storeEnabled } from "../../../../lib/license.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Manual Stripe signature verification against the RAW body.
// checkout.session.completed -> issue key; invoice.paid -> renew;
// customer.subscription.deleted -> expire.
function verify(rawBody, sigHeader, secret) {
  let timestamp = "";
  const signatures = [];
  for (const part of sigHeader.split(",")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq), v = part.slice(eq + 1);
    if (k === "t") timestamp = v;
    if (k === "v1") signatures.push(v);
  }
  if (!timestamp || !signatures.length) return false;
  const ts = parseInt(timestamp, 10);
  if (Number.isNaN(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  const buf = Buffer.from(expected, "utf8");
  return signatures.some((s) => {
    const b = Buffer.from(s, "utf8");
    return b.length === buf.length && timingSafeEqual(b, buf);
  });
}

export async function POST(req) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature");
  if (!sig || !verify(rawBody, sig, secret)) {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }
  let event;
  try { event = JSON.parse(rawBody); } catch {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }
  if (!storeEnabled()) return Response.json({ error: "license_store_not_configured" }, { status: 500 });
  const obj = event.data?.object ?? {};
  try {
    if (event.type === "checkout.session.completed") {
      const planId = obj.metadata?.plan;
      if (!planId || !(planId in PLANS)) {
        console.error("Stripe webhook: checkout.session.completed without valid metadata.plan");
        return Response.json({ received: true, error: "plan_missing" });
      }
      await createLicenseForSession(obj.id, planId, obj.subscription || null);
    } else if (event.type === "invoice.paid") {
      const sub = obj.subscription || obj.parent?.subscription_details?.subscription;
      if (sub) await renewSubscription(sub);
    } else if (event.type === "customer.subscription.deleted") {
      if (obj.id) await expireSubscription(obj.id);
    } else {
      return Response.json({ received: true, ignored: event.type });
    }
  } catch (err) {
    console.error("Stripe webhook handling failed:", err instanceof Error ? err.message : "unknown");
    return Response.json({ error: "handling_failed" }, { status: 500 });
  }
  return Response.json({ received: true });
}
