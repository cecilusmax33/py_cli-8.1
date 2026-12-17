"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BACKENDS, CONFTEST_SNIPPET, MODULES, generateFiles } from "../lib/scaffold.js";

const HARDENING = [
  ["rich", "Rich UI output"],
  ["stateful", "Stateful context (ctx.obj)"],
  ["verbose", "--verbose / --debug flags"],
  ["envFallback", "Env-var fallback for --config"],
];

export default function Home() {
  const [name, setName] = useState("nexus");
  const [modules, setModules] = useState(["deploy"]);
  const [hard, setHard] = useState({ rich: false, stateful: true, verbose: true, envFallback: false });
  const [backend, setBackend] = useState("hatchling");
  const [tab, setTab] = useState(0);
  const [copied, setCopied] = useState("");
  const [key, setKey] = useState("");
  const [license, setLicense] = useState(null);
  const [licenseMsg, setLicenseMsg] = useState("");
  const [downloading, setDownloading] = useState(false);
  const unlocked = !!license?.active;

  useEffect(() => {
    try {
      const saved = localStorage.getItem("pycli-license-key");
      if (saved) { setKey(saved); checkKey(saved); }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = useMemo(
    () => ({ name, modules, backend, ...hard }),
    [name, modules, backend, hard]
  );
  const { options: norm, files } = useMemo(() => generateFiles(options), [options]);
  const tabFiles = [files[0], files[3], files[5], files[2]];
  const current = tabFiles[Math.min(tab, tabFiles.length - 1)];

  async function checkKey(k) {
    const value = (k ?? key).trim();
    if (!value) { setLicenseMsg("Paste your subscription key first."); return; }
    setLicenseMsg("Checking…");
    try {
      const r = await fetch("/api/license/status", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: value }),
      });
      const d = await r.json();
      if (r.ok && d.success) {
        setLicense(d);
        setLicenseMsg(d.active
          ? `${d.plan === "power" ? "Power" : "Pro"} active until ${new Date(d.expiresAt).toLocaleDateString()}. All modules, backends, and ZIP download unlocked.`
          : "That subscription has expired — renew to unlock downloads.");
        try { localStorage.setItem("pycli-license-key", value); } catch {}
      } else {
        setLicense(null);
        setLicenseMsg("Key not recognized. Check it and try again.");
      }
    } catch { setLicenseMsg("Could not check the key right now."); }
  }

  async function download() {
    setDownloading(true);
    try {
      const r = await fetch("/api/download", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.trim(), options }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        setLicenseMsg(d.message || "Download needs an active subscription key.");
        return;
      }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${norm.name}.zip`; a.click();
      URL.revokeObjectURL(url);
      setLicenseMsg("Project ZIP downloaded. Unzip, `pip install -e .[dev]`, and ship it.");
    } catch { setLicenseMsg("Download failed — try again."); }
    finally { setDownloading(false); }
  }

  function copy(text, label) {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  // --- CLI simulator ---
  const [term, setTerm] = useState([]);
  const [cmd, setCmd] = useState("");
  const termRef = useRef(null);
  useEffect(() => { termRef.current?.scrollTo(0, termRef.current.scrollHeight); }, [term]);

  function simulate(raw) {
    const input = raw.trim();
    if (!input) return;
    if (input === "clear") { setTerm([]); return; }
    const out = [`$ ${input}`];
    const parts = input.split(/\s+/);
    const prog = parts[0] === norm.name || parts[0] === "python" ? norm.name : null;
    const args = parts[0] === "python" ? parts.slice(3) : parts.slice(1);
    if (input === "pytest" || input.endsWith("pytest -q")) {
      out.push("============================= test session starts ==============================");
      out.push(`collected ${2 + norm.modules.length + 1} items`);
      out.push(`tests/test_cli.py ${".".repeat(2 + norm.modules.length + 1)}  [100%]`);
      out.push(`============================== ${2 + norm.modules.length + 1} passed in 0.42s ===============================`);
    } else if (!prog) {
      out.push(`bash: ${parts[0]}: command not found  (try: ${norm.name} --help)`);
    } else if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
      out.push(`Usage: ${norm.name} [OPTIONS] COMMAND [ARGS]...`, "", `  ${norm.name}: industrial-strength command line tools.`, "", "Options:", "  --version  Show the version and exit.", "  --help     Show this message and exit.", "", "Commands:");
      norm.modules.forEach((m) => out.push(`  ${m.padEnd(10)} Run the ${m} workflow against TARGET.`));
    } else if (args[0] === "--version") {
      out.push(`${norm.name}, version 0.1.0`);
    } else if (norm.modules.includes(args[0])) {
      const target = args[1] || "default";
      if (hard.verbose) out.push(`[debug] ${args[0]} target=${target}`);
      out.push(`${args[0]}: ${target} ok`);
    } else {
      out.push(`Error: No such command '${args[0]}'.`, `Try '${norm.name} --help' for help.`);
    }
    setTerm((t) => [...t, ...out, ""]);
  }

  const tree = [
    `${norm.name}/`,
    "├── pyproject.toml",
    "├── README.md",
    "├── src/",
    `│   └── ${norm.pkg}/`,
    "│       ├── __init__.py",
    "│       ├── __main__.py",
    "│       └── cli.py",
    "└── tests/",
    "    ├── conftest.py",
    "    └── test_cli.py",
  ].join("\n");

  return (
    <>
      <header className="top">
        <a className="logo" href="/"><img className="mark" src="/brand/pycli-studio-logo.png" alt="" width="30" height="30" /> PyCLI Studio</a>
        <nav>
          <a href="#scaffolder">Scaffolder</a>
          <a href="#simulator">Simulator</a>
          <a href="#testing">Testing</a>
          <a href="#packaging">Packaging</a>
        </nav>
        <a className="cta" href="/buy">Subscribe</a>
      </header>
      <main>
        <section className="hero">
          <span className="badge">Python 3.10+ • Click 8.x • Pytest 8.x • Hatchling/UV</span>
          <h1>Build <span className="accent">Industrial-Strength</span> Python Command Line Tools</h1>
          <p className="lede">
            Scaffold a production-ready Click CLI in your browser — live-generated
            code, a working terminal simulator, CliRunner tests, and PEP 621
            packaging. Preview everything free; download the full project ZIP
            with a subscription.
          </p>
          <div className="pills">
            <span className="pill">Zero Global State</span>
            <span className="pill">CliRunner Isolated Testing</span>
            <span className="pill">PyPI Ready project.scripts</span>
          </div>
        </section>

        <section className="panel" aria-label="License">
          <div className="licensebar">
            <input type="text" placeholder="Subscription key (PC-XXXXXX-XXXXXX-XXXXXX)"
              value={key} onChange={(e) => setKey(e.target.value)} />
            <button className="ghost" style={{ margin: 0 }} onClick={() => checkKey()}>Check key</button>
            <a className="btn" style={{ margin: 0 }} href="/buy">Get Pro $5/mo</a>
          </div>
          {licenseMsg && <p className={unlocked ? "ok" : "status"}>{licenseMsg}</p>}
        </section>

        <section className="block" id="scaffolder">
          <h2>Scaffolder</h2>
          <p className="sub">Pick your options — the code on the right regenerates live.
            {!unlocked && " Free preview includes one module and Hatchling; a subscription unlocks every module, every backend, and the ZIP download."}</p>
          <div className="grid2">
            <div className="panel" style={{ marginTop: 0 }}>
              <label className="f" htmlFor="pkgname">CLI package / binary name</label>
              <input id="pkgname" type="text" value={name} onChange={(e) => setName(e.target.value)} />
              <label className="f">Feature modules</label>
              {MODULES.map((m, i) => {
                const locked = !unlocked && i > 0;
                return (
                  <label className="check" key={m}>
                    <input type="checkbox" disabled={locked} checked={modules.includes(m)}
                      onChange={(e) => setModules(e.target.checked ? [...modules, m] : modules.filter((x) => x !== m))} />
                    <span className="mono">{m}</span>
                    {locked && <span className="lock">🔒 subscription</span>}
                  </label>
                );
              })}
              <label className="f">Hardening</label>
              {HARDENING.map(([k, label]) => (
                <label className="check" key={k}>
                  <input type="checkbox" checked={hard[k]}
                    onChange={(e) => setHard({ ...hard, [k]: e.target.checked })} />
                  {label}
                </label>
              ))}
              <label className="f" htmlFor="backend">Packaging backend</label>
              <select id="backend" value={backend} onChange={(e) => setBackend(e.target.value)}>
                {Object.entries(BACKENDS).map(([id, b]) => (
                  <option key={id} value={id} disabled={!unlocked && id !== "hatchling"}>
                    {b.label}{!unlocked && id !== "hatchling" ? " 🔒" : ""}
                  </option>
                ))}
              </select>
              <label className="f">Target file tree</label>
              <div className="tree">{tree}</div>
              <button onClick={download} disabled={downloading}>
                {downloading ? "Preparing…" : unlocked ? `Download ${norm.name}.zip` : "Download full project ZIP 🔒"}
              </button>
              {!unlocked && <a className="btn ghost" href="/buy">Subscribe to unlock</a>}
            </div>
            <div>
              <div className="tabs">
                {tabFiles.map((f, i) => (
                  <button key={f.path} className={`tab mono ${i === Math.min(tab, 3) ? "on" : ""}`}
                    onClick={() => setTab(i)}>{f.path}</button>
                ))}
              </div>
              <pre className="code">{current.content}</pre>
              <button className="ghost" onClick={() => copy(current.content, current.path)}>
                {copied === current.path ? "Copied ✓" : `Copy ${current.path}`}
              </button>
            </div>
          </div>
        </section>

        <section className="block" id="simulator">
          <h2>Live CLI Simulator</h2>
          <p className="sub">Simulated terminal for your scaffold — try the presets or type a command
            like <code>{norm.name} {norm.modules[0]} production</code>.</p>
          <div className="term mono" ref={termRef}>
            {term.length === 0
              ? <span className="prompt">$</span>
              : term.join("\n")}
            {term.length === 0 && " # press a preset or type a command below"}
          </div>
          <div className="termrow">
            <input type="text" className="mono" placeholder={`${norm.name} --help`} value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { simulate(cmd); setCmd(""); } }} />
            <button style={{ margin: 0 }} onClick={() => { simulate(cmd); setCmd(""); }}>Run</button>
          </div>
          <div>
            <button className="ghost" onClick={() => simulate(`${norm.name} --help`)}>--help</button>
            <button className="ghost" onClick={() => simulate(`${norm.name} --version`)}>--version</button>
            <button className="ghost" onClick={() => simulate("pytest")}>run pytest</button>
            <button className="ghost" onClick={() => simulate("clear")}>Clear</button>
          </div>
        </section>

        <section className="block" id="testing">
          <h2>Testing with CliRunner</h2>
          <p className="sub">Click's test runner invokes your CLI in-process — fast, isolated, and honest about exit codes.</p>
          <div className="cards">
            <div className="card"><h3>Isolated filesystem</h3><p><code>runner.isolated_filesystem()</code> gives each test a throwaway working directory, so file-writing commands never touch your real tree.</p></div>
            <div className="card"><h3>Input &amp; prompts</h3><p>Pass <code>input="yes\n"</code> to <code>runner.invoke()</code> to answer <code>click.prompt</code> and confirmation dialogs deterministically.</p></div>
            <div className="card"><h3>Exception inspection</h3><p><code>result.exception</code> and <code>result.exit_code</code> separate clean exits from crashes — assert both, never just the output.</p></div>
          </div>
          <div className="panel">
            <h3 style={{ marginTop: 0 }} className="mono">tests/conftest.py</h3>
            <pre className="code" style={{ borderRadius: 12 }}>{CONFTEST_SNIPPET}</pre>
            <button className="ghost" onClick={() => copy(CONFTEST_SNIPPET, "conftest")}>
              {copied === "conftest" ? "Copied ✓" : "Copy conftest.py"}
            </button>
          </div>
        </section>

        <section className="block" id="packaging">
          <h2>Packaging &amp; PyPI</h2>
          <p className="sub">PEP 621 puts all project metadata in <code>pyproject.toml</code>. The
            <code> [project.scripts]</code> table maps your binary name to a Python callable —
            installing the package drops <code>{norm.name}</code> straight onto PATH, no shell wrappers.</p>
          <div className="steps">
            <div className="step"><b>1. Install editable</b><p><code>pip install -e ".[dev]"</code> — your console script resolves to the live source tree.</p></div>
            <div className="step"><b>2. Test</b><p><code>pytest</code> runs the CliRunner suite against the exact entry point users will call.</p></div>
            <div className="step"><b>3. Build</b><p><code>python -m build</code> produces an sdist and wheel via your chosen backend ({BACKENDS[backend].label}).</p></div>
            <div className="step"><b>4. Publish</b><p><code>twine upload dist/*</code> ships to PyPI; users install with <code>pipx install {norm.name}</code>.</p></div>
          </div>
        </section>

        <section className="block" id="rules">
          <h2>House Rules</h2>
          <div className="cards">
            <div className="card"><h3>Exit codes mean something</h3><p>0 for success, non-zero for failure. Scripts and CI depend on it — never exit 0 after an error.</p></div>
            <div className="card"><h3>Raise ClickException</h3><p>Expected failures become clean one-line errors with exit code 1, not tracebacks dumped on users.</p></div>
            <div className="card"><h3>stderr vs stdout</h3><p>Results go to stdout so they pipe cleanly; logs and debug go to stderr with <code>err=True</code>.</p></div>
            <div className="card"><h3>State lives on ctx.obj</h3><p>Shared options travel through the Click context — zero global state keeps tests isolated and parallel-safe.</p></div>
          </div>
        </section>
      </main>
    </>
  );
}
