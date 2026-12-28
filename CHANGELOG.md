# Changelog

All notable changes to `bb-acp-profiles` are documented in this file.

## [0.1.1] - 2026-12-28

### Fixed
- **Git/Marketplace installs:** moved `@get-bb/plugin-sdk` from `devDependencies` to `dependencies` because `host.ts` imports `@get-bb/plugin-sdk/provider-bridge/acp` (bundled from the plugin's own install, and Git installs omit `devDependencies`).

## [0.1.0] - 2026-12-26

### Added
- **7 official ACP adapters + Custom ACP:** `omp`, `opencode`, `agy` (Antigravity), `devin`, `pi`, `claude`, `codex`, and custom ACP binaries using 100% official CLI flags and environment overlays.
- **BB official ACP bridge (`host.ts`):** re-exports `@get-bb/plugin-sdk/provider-bridge/acp` (`experimental_acpProviderBridge`) so profiles inherit BB's built-in dialects (`omp`, `opencode`, `antigravity`, `grok`, `fx`, `acp`), plus host CLI detection and live `experimental_probeAcpAgent` handshakes.
- **Live dynamic provider registration (`server.ts`):** creating, editing, toggling, or deleting a profile updates bb's provider picker immediately with zero plugin reload.
- **Smart presets (`Clean Worker` & `Pilot`):** defaults to `Clean Worker` everywhere and automatically unlocks the `Pilot` preset when `bb-pilot` is running.
- **Multi-instance / account isolation:** first-class support for isolated directories and named profiles (`omp --profile`, `agy --gemini-dir` + `AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `PI_CODING_AGENT_DIR`, XDG roots) with automatic host discovery of existing `~/.bb/agy-accounts/*` directories.
- **Native bb UI (`app.tsx`) & CLI (`bb acp-profile`):** full profile manager, live launch command preview, inline strip switches, and live ACP handshake probing.
