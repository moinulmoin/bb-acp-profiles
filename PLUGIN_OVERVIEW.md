# ACP Profiles

**Lean, BB-flavored ACP agent profiles — zero forked binaries.**

When local ACP agents boot with their default personal configs inside [bb](https://getbb.app), they double-load local skills, auto-memory, local MCP servers, hooks, and hidden internal subagents on top of bb's own skills (`bb--skills`), memory (`memory`), MCP gateway (`bb--mcp-gateway`), and thread orchestration (`bb-pilot` / `bb thread spawn`).

**ACP Profiles** registers clean, stripped provider profiles directly through bb's official ACP bridge (`@get-bb/plugin-sdk/provider-bridge/acp`) using only each CLI's **official flags and environment overlays** — while keeping native context compaction, prompt caching, and OAuth intact.

## Highlights

- **7 official agents + Custom ACP:** `omp`, `opencode`, `agy` (Antigravity), `devin`, `pi` (`pi-acp`), `claude` (`claude-acp`), `codex` (`codex-acp`), plus any custom ACP binary.
- **BB-first defaults (`Clean Worker`):** strips duplicate native skills (and clears `nativeSkillRoots` so bb's composer stops double-listing them), native memory, native subagents, local MCPs, rules, extensions, and telemetry.
- **Pilot-aware (`bb-pilot` integration):** automatically detects when `bb-pilot` is running and unlocks the **Pilot** preset (orchestrator tools, zero hidden internal subagents) while remaining 100% standalone.
- **Multi-instance / multi-account isolation:** point profiles at isolated directories (`omp --profile`, `agy --gemini-dir` + `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `PI_CODING_AGENT_DIR`, or isolated XDG roots) — automatically discovers existing `~/.bb/agy-accounts/*` dirs with zero re-login.
- **Live registration & ACP probing:** create, edit, toggle, or probe profiles from the native **ACP Profiles** UI panel or `bb acp-profile` CLI — providers update live in bb's picker without reloading.
