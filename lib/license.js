import { createHash, randomBytes } from "node:crypto";

// PyCLI Studio subscription plans (user-chosen): Pro $5/mo, Power $15/mo.
// A license key is issued on checkout, renewed on invoice.paid, and
// expires when the subscription is deleted (or ~35 days after last payment).
export const PLANS = {
  pro: { id: "pro", name: "Pro", priceUsd: 5 },
  power: { id: "power", name: "Power", priceUsd: 15 },
};
const ACCESS_DAYS = 35;

export function storeConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}
export const storeEnabled = () => storeConfig() !== null;

const KEY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function seg() {
  const b = randomBytes(6);
  return Array.from(b, (x) => KEY_ALPHABET[x % KEY_ALPHABET.length]).join("");
}
export const generateLicenseKey = () => `PC-${seg()}-${seg()}-${seg()}`;
export const normalizeKey = (k) => String(k).trim().toUpperCase().replace(/\s+/g, "");
export const hashKey = (k) => createHash("sha256").update(normalizeKey(k)).digest("hex");

async function redis(...args) {
  const cfg = storeConfig();
  if (!cfg) throw new Error("License store is not configured");
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`License store request failed (HTTP ${res.status})`);
  const data = await res.json();
  if (data.error) throw new Error(`License store error: ${data.error}`);
  return data.result;
}

// pc:meta:<sha256>   -> JSON { plan, expiresAt, subscriptionId, createdAt }
// pc:session:<id>    -> JSON { key, plan }  (success-page display)
// pc:sub:<subId>     -> sha256 of the license key
const metaKey = (h) => `pc:meta:${h}`;
const sessionKey = (id) => `pc:session:${id}`;
const subKey = (id) => `pc:sub:${id}`;
const expiryFromNow = () => new Date(Date.now() + ACCESS_DAYS * 864e5).toISOString();

export async function createLicenseForSession(sessionId, planId, subscriptionId) {
  const existingRaw = await redis("GET", sessionKey(sessionId));
  if (existingRaw) return { ...JSON.parse(existingRaw), created: false };
  const key = generateLicenseKey();
  const hash = hashKey(key);
  const meta = { plan: planId, expiresAt: expiryFromNow(), subscriptionId: subscriptionId || null, createdAt: new Date().toISOString() };
  await redis("SET", metaKey(hash), JSON.stringify(meta));
  if (subscriptionId) await redis("SET", subKey(subscriptionId), hash);
  const record = { key, plan: planId };
  const set = await redis("SET", sessionKey(sessionId), JSON.stringify(record), "NX");
  if (set === null) {
    const winner = await redis("GET", sessionKey(sessionId));
    if (winner) return { ...JSON.parse(winner), created: false };
  }
  return { ...record, created: true };
}

export async function getLicenseForSession(sessionId) {
  const raw = await redis("GET", sessionKey(sessionId));
  if (!raw) return null;
  const record = JSON.parse(raw);
  const status = await getStatusForKey(record.key);
  return { ...record, expiresAt: status?.expiresAt || null };
}

export async function getStatusForKey(licenseKey) {
  if (!licenseKey || typeof licenseKey !== "string") return null;
  const raw = await redis("GET", metaKey(hashKey(licenseKey)));
  if (!raw) return null;
  const meta = JSON.parse(raw);
  return { plan: meta.plan, expiresAt: meta.expiresAt, active: new Date(meta.expiresAt).getTime() > Date.now() };
}

export async function renewSubscription(subscriptionId) {
  const hash = await redis("GET", subKey(subscriptionId));
  if (!hash) return false;
  const raw = await redis("GET", metaKey(hash));
  if (!raw) return false;
  const meta = JSON.parse(raw);
  meta.expiresAt = expiryFromNow();
  await redis("SET", metaKey(hash), JSON.stringify(meta));
  return true;
}

export async function expireSubscription(subscriptionId) {
  const hash = await redis("GET", subKey(subscriptionId));
  if (!hash) return false;
  const raw = await redis("GET", metaKey(hash));
  if (!raw) return false;
  const meta = JSON.parse(raw);
  meta.expiresAt = new Date().toISOString();
  await redis("SET", metaKey(hash), JSON.stringify(meta));
  return true;
}
