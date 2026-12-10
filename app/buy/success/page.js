"use client";
import { useEffect, useState } from "react";

export default function Success() {
  const [status, setStatus] = useState("Fetching your license key…");
  const [record, setRecord] = useState(null);

  useEffect(() => {
    const sessionId = new URLSearchParams(location.search).get("session_id");
    if (!sessionId) {
      setStatus("No checkout session found in this link. If you just subscribed, check the confirmation link from Stripe.");
      return;
    }
    let attempts = 0;
    let timer;
    async function fetchKey() {
      attempts++;
      try {
        const r = await fetch("/api/license/key-for-session?session_id=" + encodeURIComponent(sessionId));
        const d = await r.json();
        if (r.ok && d.success && d.key) {
          setRecord(d);
          setStatus("Here's your PyCLI Studio license key:");
          try { localStorage.setItem("pycli-license-key", d.key); } catch {}
          return;
        }
      } catch {}
      if (attempts < 8) {
        setStatus("Payment received — issuing your key…");
        timer = setTimeout(fetchKey, 2000);
      } else {
        setStatus("Your key is taking longer than usual to issue. Refresh this page in a minute — your subscription is safe.");
      }
    }
    fetchKey();
    return () => clearTimeout(timer);
  }, []);

  return (
    <main>
      <h1>Subscription active 🎉</h1>
      <p className="status">{status}</p>
      {record && (
        <>
          <div className="keybox">
            <div className="key">{record.key}</div>
            <div className="status">
              {record.plan === "power" ? "Power" : "Pro"} plan
              {record.expiresAt ? ` · active until ${new Date(record.expiresAt).toLocaleDateString()} (renews monthly)` : ""}
            </div>
          </div>
          <p className="warn">
            Save this key somewhere safe — it's how the app knows your
            subscription, and it can't be recovered if lost. It's also saved
            in this browser automatically.
          </p>
          <button onClick={(e) => { navigator.clipboard.writeText(record.key); e.target.textContent = "Copied ✓"; }}>
            Copy key
          </button>
        </>
      )}
      <a className="btn ghost" href="/">Back to PyCLI Studio</a>
      <p className="status">
        Paste the key into the license bar on the home page to unlock ZIP
        downloads and every module and backend.
      </p>
    </main>
  );
}
