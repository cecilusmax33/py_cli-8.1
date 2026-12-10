export const dynamic = "force-dynamic";

export const metadata = {
  title: "PyCLI Studio · Subscription",
  description: "PyCLI Studio Pro $5/mo and Power $15/mo — full project ZIP downloads, all modules and packaging backends unlocked.",
};

export default function Buy() {
  const plans = [
    {
      name: "Pro", price: 5, best: true,
      href: process.env.NEXT_PUBLIC_STRIPE_LINK_PRO,
      features: [
        "Download the full project as ZIP",
        "All feature modules (deploy / inspect / sync)",
        "All packaging backends (Hatchling, Flit, Setuptools)",
        "License key delivered on screen after payment",
        "Cancel anytime",
      ],
    },
    {
      name: "Power", price: 15, best: false,
      href: process.env.NEXT_PUBLIC_STRIPE_LINK_POWER,
      features: [
        "Everything in Pro",
        "Priority support from Catalyst Vector AIA",
        "First access to new PyCLI Studio modules as they ship",
        "License key delivered on screen after payment",
        "Cancel anytime",
      ],
    },
  ];
  return (
    <main>
      <a href="/">← Back to PyCLI Studio</a>
      <h1>Subscription</h1>
      <p className="lede">
        The scaffolder preview, simulator, and guides are free. A subscription
        unlocks the full project ZIP download plus every module and packaging
        backend. Billed monthly, cancel anytime.
      </p>
      <div className="packs">
        {plans.map((p) => (
          <section key={p.name} className={p.best ? "pack best" : "pack"}>
            <h2>{p.name}</h2>
            <div className="price">${p.price} <span>/ month</span></div>
            <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            <a className="buy" href={p.href || "#"}>Subscribe to {p.name} — ${p.price}/mo</a>
          </section>
        ))}
      </div>
      <section className="panel">
        <h2>How it works</h2>
        <ol className="status">
          <li>Subscribe with any major card — no account needed here.</li>
          <li>Your license key appears on the confirmation screen right after payment. Save it somewhere safe.</li>
          <li>Paste the key into the license bar on the home page. Downloads and all options unlock while your subscription is active, and renew automatically each month.</li>
        </ol>
      </section>
    </main>
  );
}
