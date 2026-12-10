// Original template generation for PyCLI Studio (Catalyst Vector AIA).
// Produces a small, runnable Click project from the scaffolder options.

export const MODULES = ["deploy", "inspect", "sync"];
export const BACKENDS = {
  hatchling: { label: "Hatchling", requires: "hatchling", build: "hatchling.build" },
  flit: { label: "Flit Core", requires: "flit_core >=3.2,<4", build: "flit_core.buildapi" },
  setuptools: { label: "Setuptools", requires: "setuptools>=61", build: "setuptools.build_meta" },
};

export function sanitizeName(raw) {
  const cleaned = String(raw || "nexus").toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/^[^a-z]+/, "").slice(0, 40);
  return cleaned || "nexus";
}
export const pkgName = (name) => sanitizeName(name).replace(/-/g, "_");

export function normalizeOptions(o = {}) {
  const name = sanitizeName(o.name);
  const modules = MODULES.filter((m) => (o.modules || ["deploy"]).includes(m));
  return {
    name,
    pkg: pkgName(name),
    modules: modules.length ? modules : ["deploy"],
    rich: !!o.rich,
    stateful: !!o.stateful,
    verbose: !!o.verbose,
    envFallback: !!o.envFallback,
    backend: BACKENDS[o.backend] ? o.backend : "hatchling",
  };
}

function cliPy(o) {
  const cmds = o.modules.map((m) => `
@cli.command()
@click.argument("target", required=False, default="default")
@click.pass_context
def ${m}(ctx, target):
    """Run the ${m} workflow against TARGET."""
    ${o.verbose ? `if ctx.obj.get("verbose"):\n        click.echo(f"[debug] ${m} target={target}", err=True)\n    ` : ""}${o.rich ? `console.print(f"[bold green]${m}[/] -> {target}")` : `click.echo(f"${m}: {target} ok")`}
`).join("\n");
  return `"""${o.name} command line interface.

Generated with PyCLI Studio by Catalyst Vector AIA.
Zero global state: shared options travel on ctx.obj.
"""
import click
${o.rich ? "from rich.console import Console\n\nconsole = Console()\n" : ""}
__version__ = "0.1.0"


@click.group()
@click.version_option(__version__, prog_name="${o.name}")
${o.verbose ? '@click.option("--verbose/--no-verbose", default=False, help="Enable debug output on stderr.")\n@click.option("--debug", is_flag=True, help="Alias for --verbose.")\n' : ""}${o.envFallback ? '@click.option("--config", envvar="' + o.pkg.toUpperCase() + '_CONFIG", default=None, help="Config path (env fallback).")\n' : ""}@click.pass_context
def cli(ctx${o.verbose ? ", verbose, debug" : ""}${o.envFallback ? ", config" : ""}):
    """${o.name}: industrial-strength command line tools."""
    ctx.ensure_object(dict)
${o.stateful ? '    ctx.obj["state"] = {"runs": 0}\n' : ""}${o.verbose ? '    ctx.obj["verbose"] = verbose or debug\n' : ""}${o.envFallback ? '    ctx.obj["config"] = config\n' : ""}
${cmds}
if __name__ == "__main__":
    cli()
`;
}

function testPy(o) {
  const tests = o.modules.map((m) => `
def test_${m}_runs(runner):
    result = runner.invoke(cli, ["${m}", "demo"])
    assert result.exit_code == 0
    assert "${m}" in result.output
`).join("\n");
  return `"""CliRunner tests for ${o.name} — isolated, no global state."""
from click.testing import CliRunner

from ${o.pkg}.cli import cli


def test_help(runner):
    result = runner.invoke(cli, ["--help"])
    assert result.exit_code == 0
    assert "${o.name}" in result.output


def test_version(runner):
    result = runner.invoke(cli, ["--version"])
    assert result.exit_code == 0
${tests}
def test_unknown_command_fails(runner):
    result = runner.invoke(cli, ["nope"])
    assert result.exit_code != 0
    assert result.exception is not None
`;
}

function conftestPy() {
  return `import pytest
from click.testing import CliRunner


@pytest.fixture()
def runner():
    """A CliRunner with an isolated filesystem per test."""
    return CliRunner()
`;
}

function pyproject(o) {
  const b = BACKENDS[o.backend];
  const deps = ['"click>=8.1"', ...(o.rich ? ['"rich>=13"'] : [])].join(", ");
  return `[build-system]
requires = ["${b.requires}"]
build-backend = "${b.build}"

[project]
name = "${o.name}"
version = "0.1.0"
description = "Industrial-strength Python command line tools"
requires-python = ">=3.10"
dependencies = [${deps}]

[project.optional-dependencies]
dev = ["pytest>=8"]

# PEP 621 entry point: installing the package puts \`${o.name}\` on PATH.
[project.scripts]
${o.name} = "${o.pkg}.cli:cli"
${o.backend === "hatchling" ? `\n[tool.hatch.build.targets.wheel]\npackages = ["src/${o.pkg}"]\n` : o.backend === "setuptools" ? `\n[tool.setuptools.packages.find]\nwhere = ["src"]\n` : ""}
[tool.pytest.ini_options]
testpaths = ["tests"]
`;
}

function mainPy(o) {
  return `"""Allow \`python -m ${o.pkg}\`."""
from .cli import cli

if __name__ == "__main__":
    cli()
`;
}

function initPy() { return `"""Package marker."""\n__version__ = "0.1.0"\n`; }

function readme(o) {
  return `# ${o.name}\n\nGenerated with PyCLI Studio by Catalyst Vector AIA.\n\n## Develop\n\n\`\`\`bash\npip install -e ".[dev]"\npytest\n${o.name} --help\n\`\`\`\n\n## Publish\n\n\`\`\`bash\npython -m build\ntwine upload dist/*\n\`\`\`\n`;
}

export function generateFiles(rawOptions) {
  const o = normalizeOptions(rawOptions);
  return {
    options: o,
    files: [
      { path: `src/${o.pkg}/cli.py`, content: cliPy(o) },
      { path: `src/${o.pkg}/__init__.py`, content: initPy() },
      { path: `src/${o.pkg}/__main__.py`, content: mainPy(o) },
      { path: "tests/test_cli.py", content: testPy(o) },
      { path: "tests/conftest.py", content: conftestPy() },
      { path: "pyproject.toml", content: pyproject(o) },
      { path: "README.md", content: readme(o) },
    ],
  };
}

export const CONFTEST_SNIPPET = conftestPy();
