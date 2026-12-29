# Changelog

All notable changes to `bb-acp-profiles` are documented in this file.

## [0.3.0] - 2026-12-29

### Added
- **Theme-aware brand icons for every ACP agent:** bundled crisp monochrome SVG marks (`omp`, `opencode`, `agy`, `devin`, `pi`, `claude`, `codex`, `custom`) so every ACP profile provider (such as `omp-worker`) displays its real agent logo across BB's provider picker, composer, thread headers, and sidebar, as well as inside the ACP Profiles UI.
- **OMP icon for `acp-omp`:** registered OMP's monochrome mark via `experimental_providerIcon` for `acp-omp` when `provider-acp` falls back to a generic glyph.

## [0.2.0] - 2026-12-28

### Added
- **ACP Profiles sidebar (`experimental_sidebar`):** opening ACP Profiles replaces the thread list with your profiles, their status, and the detected host CLIs. Each profile has its own URL, so back and forward work.
- **Settings entry (`Plugins → ACP Profiles`) & Command Palette:** moved ACP Profiles off the main navigation rail (`experimental_hideFromNavigation: true`) and added a native `settingsSection` summary + `Open ACP Profiles` / `New ACP Profile` commands.
- **Environment variables and allowed MCP servers** can be edited directly in the app.
- **Duplicate** a profile from its editor header.

### Changed
- Profiles are edited on a full-width page instead of in a dialog. Changes apply on Save (`Cmd+S`), the launch command updates as you type, and unsaved drafts survive switching profiles.
- Creating a profile starts from a 2-column grid of host CLIs showing install readiness, with name and ID prefilled.
- Profiles created or changed with `bb acp-profile` refresh in the app immediately.
- Extra arguments can be quoted to include spaces.

### Fixed
- Clearing a command, account directory, limit, tool list or extra argument now removes it when you save.
- Stripped `undefined` properties from profile RPC responses so creating and updating profiles passes bb's strict JSON RPC validator without errors.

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
