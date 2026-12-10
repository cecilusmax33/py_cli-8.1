import "./globals.css";

export const metadata = {
  title: "PyCLI Studio — Python CLI Scaffolder by Catalyst Vector AIA",
  description:
    "Build industrial-strength Python command line tools: interactive Click scaffolder, live CLI simulator, CliRunner testing guide, and PEP 621 packaging. Free preview; full project download with a subscription.",
};

const SIBLINGS = [
  ["SecDork AI", "https://dorkshield.vercel.app"],
  ["ReelMind Studio", "https://reelmind-studio.vercel.app"],
  ["VideoSuite AI", "https://videosuite-ai.vercel.app"],
  ["MindStudio", "https://mindstudio-appbuilder.vercel.app"],
  ["AST Forge", "https://execode-1.vercel.app"],
  ["Aegis Terminal Academy", "https://aegis-terminal-pied.vercel.app"],
];

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="crosspromo">
          <div className="crosspromo-head">
            <img src="/brand/catalyst-vector-icon.webp" alt="" width="28" height="28" />
            <span>More from Catalyst Vector AIA</span>
          </div>
          <nav>
            {SIBLINGS.map(([name, url]) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer">{name}</a>
            ))}
          </nav>
          <p className="credit">PyCLI Studio by Catalyst Vector AIA — Autonomous Intelligence Accelerators</p>
        </footer>
      </body>
    </html>
  );
}
