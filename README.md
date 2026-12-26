# bb-acp-profiles

[![CI](https://github.com/moinulmoin/bb-acp-profiles/actions/workflows/ci.yml/badge.svg)](https://github.com/moinulmoin/bb-acp-profiles/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![bb plugin](https://img.shields.io/badge/bb-plugin-black.svg)](https://getbb.app/marketplace)

**Lean, BB-flavored ACP agent profiles for [bb](https://getbb.app).**

Run official local ACP coding agents (`omp`, `opencode`, `agy`, `devin`, `pi`, `claude`, `codex`, or custom ACPs) as fast, low-bloat BB workers — using **100% official CLI flags and environment overlays**, zero modified binaries, and BB's own official ACP bridge and dialects.

---

## Why?

When you run a local CLI inside bb with its default personal setup, you pay twice:
- bb provides **skills** (`bb--skills`), **memory** (`memory` / `bb-pilot` Drives), **MCP** (`bb--mcp-gateway`), and **delegation** (`bb thread spawn`).
- Meanwhile the local CLI *also* loads your entire local skill catalog, auto-memory, local MCP schemas, rules, hooks, and hidden subagents on every single turn.

For example, stripping native skills, rules, and project auto-context on `omp` cuts its fresh system prompt nearly in half (**~48.5% fewer bytes** before even trimming MCP schemas and unused tools) while keeping native context compaction and prompt caching intact.

**bb-acp-profiles** gives you a native bb UI + CLI to build clean profiles that register live as first-class providers in bb.

### Screenshots

![ACP Profiles Panel](./screenshots/acp-profiles-panel.png)

![New ACP Profile Modal](./screenshots/acp-profile-modal.png)

---

## Supported Official Agents

| Agent | ACP Entrypoint | BB Dialect | Official Strip & Isolation Knobs |
|---|---|---|---|
| **OMP** | `omp --mode=acp` | `omp` | `--no-skills`, `--no-rules`, `--no-context-files`, `--no-extensions`, `--no-lsp`, `--only-mcp=`, `--tools=...`, `--profile`, `--max-cost`, `--max-time` |
| **OpenCode** | `opencode acp` | `opencode` | `OPENCODE_CONFIG_CONTENT` JSON overlay (`mcp`, `instructions`, `permission.task`), isolated `XDG_CONFIG_HOME` / `XDG_DATA_HOME` |
| **Antigravity (`agy`)** | `agy acp` | `antigravity` | `--include-default-customizations=false`, `--disable-telemetry`, `--process-per-session`, `--gemini-dir <dir>` + `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1` |
| **Devin CLI** | `devin acp` | `acp` | `--process-model in-process`, `--agent-type` (`default`/`review`/`codemap`/`summarizer`), isolated XDG root |
| **Pi** | `npx -y pi-acp` | `acp` | `PI_CODING_AGENT_DIR`, hidden bb `nativeSkillRoots` |
| **Claude Code** | `npx -y @zed-industries/claude-code-acp` | `acp` | `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, telemetry off, `CLAUDE_CONFIG_DIR` |
| **Codex** | `npx -y @zed-industries/codex-acp` | `acp` | `CODEX_HOME`, hidden bb `nativeSkillRoots` |
| **Custom ACP** | Any binary | Selectable | Custom command, args, env, and bb ACP dialect |

---

## Smart Presets (`bb-pilot` aware)

- **Clean Worker** *(default everywhere)*: minimal coding tools; native skills, memory, subagents, local MCPs, rules, extensions, and telemetry stripped; native compaction stays enabled.
- **Pilot** *(auto-unlocked when [`bb-pilot`](https://github.com/moinulmoin/bb-pilot) is running)*: tuned for long-lived Pilot threads — delegates strictly through `bb thread spawn` / Drives instead of spawning hidden internal subagents.
- **Custom**: toggle any individual switch, add official extra flags/env, and preview the exact launch command live.

---

## Install

```sh
bb plugin install https://github.com/moinulmoin/bb-acp-profiles
```

Or from a local checkout:

```sh
npm install
bb plugin build
bb plugin install /path/to/bb-acp-profiles
```

---

## CLI Usage

```sh
# Detect installed official CLIs and discovered multi-instance directories (e.g. ~/.bb/agy-accounts/*)
bb acp-profile detect

# Create a clean OMP worker with spend & time guardrails
bb acp-profile create omp-worker --agent omp --name "OMP · Clean Worker" --max-cost 5 --max-time 20m

# Create an isolated Antigravity account profile reusing an existing ~/.bb/agy-accounts dir
bb acp-profile create agy-acct2 --agent agy --name "Antigravity #2 · Worker" --instance-dir ~/.bb/agy-accounts/agy-2

# Create a read-only Devin review worker
bb acp-profile create devin-review --agent devin --name "Devin · Reviewer"

# Verify with a live ACP JSON-RPC initialize handshake
bb acp-profile probe omp-worker

# List, toggle, or remove profiles
bb acp-profile list
bb acp-profile disable omp-worker
bb acp-profile enable omp-worker
bb acp-profile delete omp-worker
```

---

## Development

```sh
npm install
npm run typecheck
npm run build
npm run check:publish
```

## License

MIT
