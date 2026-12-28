import os from "node:os";
import path from "node:path";
import type { AcpLaunchSpec } from "@get-bb/plugin-sdk/provider-bridge/acp";
import type {
  AcpDialectId,
  AcpProfile,
  CompiledPreview,
} from "./schema.js";
import { AGENT_CATALOG } from "./catalog.js";

export const OMP_CLEAN_WORKER_TOOLS = [
  "read",
  "edit",
  "write",
  "bash",
  "grep",
  "glob",
  "find",
  "todo",
];

export const OMP_PILOT_TOOLS = [
  "read",
  "edit",
  "write",
  "bash",
  "grep",
  "glob",
  "find",
  "web_search",
  "todo",
];

export function expandTilde(input: string, homeDir = os.homedir()): string {
  const trimmed = input.trim();
  if (trimmed === "~") return homeDir;
  if (trimmed.startsWith("~/")) return path.join(homeDir, trimmed.slice(2));
  return trimmed;
}

function shellQuote(arg: string): string {
  if (arg === "") return '""';
  if (/^[a-zA-Z0-9_./:=,@+-]+$/.test(arg)) return arg;
  return `'${arg.replace(/'/g, "'\\''")}'`;
}

export interface CompiledAcpSpec {
  launchSpec: AcpLaunchSpec;
  dialect: AcpDialectId;
  preview: CompiledPreview;
}

export function compileProfileToAcpSpec(
  profile: AcpProfile,
  options?: { homeDir?: string },
): CompiledAcpSpec {
  const homeDir = options?.homeDir ?? os.homedir();
  const meta = AGENT_CATALOG[profile.agent];
  const dialect: AcpDialectId = profile.dialect ?? meta.dialect;
  const s = profile.strip;
  const inst = profile.instance;
  const guard = profile.guardrails;

  let command = profile.command?.trim() || meta.defaultCommand;
  const args: string[] = [];
  const env: Record<string, string> = {};
  const activeStrips: string[] = [];
  const notes: string[] = [];
  let permissionCli: AcpLaunchSpec["permissionCli"];

  const isolatedDir =
    inst.mode === "isolated" && inst.dir?.trim()
      ? expandTilde(inst.dir, homeDir)
      : null;

  switch (profile.agent) {
    case "omp": {
      args.push("--mode=acp");
      if (s.nativeSkills) {
        args.push("--no-skills");
        activeStrips.push("No native skills");
      }
      if (s.nativeRules) {
        args.push("--no-rules");
        activeStrips.push("No native rules");
      }
      if (s.nativeContextFiles) {
        args.push("--no-context-files");
        activeStrips.push("No AGENTS.md / CLAUDE.md");
      }
      if (s.nativeExtensions) {
        args.push("--no-extensions");
        activeStrips.push("No native extensions");
      }
      if (s.nativeLsp) {
        args.push("--no-lsp");
        activeStrips.push("No native LSP");
      }
      if (s.nativeMcp) {
        const allowMcp = (profile.allowedMcpServers ?? [])
          .map((m) => m.trim())
          .filter(Boolean);
        args.push(`--only-mcp=${allowMcp.join(",")}`);
        activeStrips.push(
          allowMcp.length > 0
            ? `Only MCP: ${allowMcp.join(", ")}`
            : "No local MCP servers",
        );
      }

      const customTools = (profile.allowedTools ?? [])
        .map((t) => t.trim())
        .filter(Boolean);
      if (customTools.length > 0) {
        args.push(`--tools=${customTools.join(",")}`);
        activeStrips.push(`Tools: ${customTools.join(", ")}`);
      } else if (s.nativeSubagents || s.nativeMemory) {
        const toolSet =
          profile.preset === "pilot" ? OMP_PILOT_TOOLS : OMP_CLEAN_WORKER_TOOLS;
        args.push(`--tools=${toolSet.join(",")}`);
        if (s.nativeSubagents) activeStrips.push("No native subagents (task)");
        if (s.nativeMemory) activeStrips.push("No native memory tools");
      }

      if (inst.mode === "isolated") {
        if (inst.profileName?.trim()) {
          args.push(`--profile=${inst.profileName.trim()}`);
          notes.push(`Isolated OMP profile: ${inst.profileName.trim()}`);
        } else if (isolatedDir) {
          env.PI_CODING_AGENT_DIR = isolatedDir;
          notes.push(`Isolated PI_CODING_AGENT_DIR: ${isolatedDir}`);
        }
      }

      if (guard.maxCostUsd !== undefined) {
        args.push(`--max-cost=${guard.maxCostUsd}`);
        notes.push(`Spend cap: $${guard.maxCostUsd}`);
      }
      if (guard.maxTime?.trim()) {
        args.push(`--max-time=${guard.maxTime.trim()}`);
        notes.push(`Time cap: ${guard.maxTime.trim()}`);
      }

      permissionCli = {
        full: ["--auto-approve"],
        workspaceWrite: ["--approval-mode=write"],
      };
      break;
    }

    case "opencode": {
      args.push("acp");
      const overlay: Record<string, unknown> = { autoupdate: false };
      if (s.nativeMcp) {
        overlay.mcp = {};
        activeStrips.push("No local MCP servers");
      }
      if (s.nativeContextFiles) {
        overlay.instructions = [];
        activeStrips.push("No native instructions");
      }
      if (s.nativeSubagents) {
        overlay.permission = { task: "deny" };
        activeStrips.push("Deny native subagent task tool");
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      env.OPENCODE_CONFIG_CONTENT = JSON.stringify(overlay);

      if (isolatedDir) {
        env.XDG_CONFIG_HOME = path.join(isolatedDir, "config");
        env.XDG_DATA_HOME = path.join(isolatedDir, "data");
        env.XDG_CACHE_HOME = path.join(isolatedDir, "cache");
        notes.push(`Isolated OpenCode XDG root: ${isolatedDir}`);
      }
      break;
    }

    case "agy": {
      args.push("acp");
      if (isolatedDir) {
        args.push("--gemini-dir", isolatedDir);
        env.AGY_CLI_FORCE_FILE_TOKEN_STORAGE = "1";
        notes.push(`Isolated Antigravity account: ${isolatedDir}`);
      }
      if (s.nativeExtensions || s.nativeSkills || s.nativeRules) {
        args.push("--include-default-customizations=false");
        activeStrips.push("No default customizations");
      }
      if (s.telemetry) {
        args.push("--disable-telemetry");
        activeStrips.push("Telemetry disabled");
      }
      if (guard.processPerSession) {
        args.push("--process-per-session");
        notes.push("Isolated process per session");
      }
      permissionCli = {
        full: ["--dangerously-skip-permissions"],
        insertAfterArgs: 1,
      };
      break;
    }

    case "devin": {
      args.push("acp");
      if (guard.processPerSession || isolatedDir) {
        args.push("--process-model", "in-process");
        notes.push("In-process ACP server (no shared daemon)");
      }
      if (guard.devinAgentType && guard.devinAgentType !== "default") {
        args.push("--agent-type", guard.devinAgentType);
        notes.push(`Devin agent type: ${guard.devinAgentType}`);
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      if (isolatedDir) {
        env.XDG_CONFIG_HOME = path.join(isolatedDir, "config");
        env.XDG_DATA_HOME = path.join(isolatedDir, "data");
        notes.push(`Isolated Devin XDG root: ${isolatedDir}`);
      }
      break;
    }

    case "pi": {
      if (command === "npx") {
        args.push("-y", "pi-acp");
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      if (isolatedDir) {
        env.PI_CODING_AGENT_DIR = isolatedDir;
        notes.push(`Isolated PI_CODING_AGENT_DIR: ${isolatedDir}`);
      }
      break;
    }

    case "claude": {
      if (command === "npx") {
        args.push("-y", "@zed-industries/claude-code-acp");
      }
      if (s.nativeMemory) {
        env.CLAUDE_CODE_DISABLE_AUTO_MEMORY = "1";
        activeStrips.push("No native auto-memory");
      }
      if (s.telemetry) {
        env.DISABLE_TELEMETRY = "1";
        env.DISABLE_ERROR_REPORTING = "1";
        env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
        activeStrips.push("Telemetry & non-essential traffic disabled");
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      if (isolatedDir) {
        env.CLAUDE_CONFIG_DIR = isolatedDir;
        notes.push(`Isolated CLAUDE_CONFIG_DIR: ${isolatedDir}`);
      }
      break;
    }

    case "codex": {
      if (command === "npx") {
        args.push("-y", "@zed-industries/codex-acp");
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      if (isolatedDir) {
        env.CODEX_HOME = isolatedDir;
        notes.push(`Isolated CODEX_HOME: ${isolatedDir}`);
      }
      break;
    }

    case "custom": {
      if (!command) {
        command = "custom-acp";
      }
      if (s.nativeSkills) {
        activeStrips.push("Hide native skills in bb composer");
      }
      break;
    }
  }

  for (const extra of profile.extraArgs) {
    if (extra.length > 0) args.push(extra);
  }
  for (const [k, v] of Object.entries(profile.extraEnv)) {
    if (k.trim()) env[k.trim()] = v;
  }

  const launchSpec: AcpLaunchSpec = {
    displayName: profile.displayName,
    command,
    args,
    env,
    ...(permissionCli ? { permissionCli } : {}),
    ...(s.nativeSkills ? { nativeSkillRoots: { user: [], project: [] } } : {}),
  };

  const envPrefix = Object.entries(env)
    .map(([k, v]) => `${k}=${shellQuote(v)}`)
    .join(" ");
  const cmdPart = [shellQuote(command), ...args.map(shellQuote)].join(" ");
  const shellLine = envPrefix ? `${envPrefix} ${cmdPart}` : cmdPart;

  return {
    launchSpec,
    dialect,
    preview: {
      command,
      args,
      env,
      dialect,
      shellLine,
      activeStrips,
      notes,
    },
  };
}
