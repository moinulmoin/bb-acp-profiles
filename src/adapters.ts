import os from "node:os";
import path from "node:path";
import type { AcpLaunchSpec } from "@get-bb/plugin-sdk/provider-bridge/acp";
import type {
  AcpDialectId,
  AcpProfile,
  AgentKind,
  CompiledPreview,
  PresetKind,
  StripConfig,
} from "./schema.js";

export interface AgentDescriptor {
  agent: AgentKind;
  label: string;
  defaultCommand: string;
  /** Alternative command checked during host detection (e.g. global binary vs npx adapter). */
  detectBinaries: string[];
  dialect: AcpDialectId;
  nativeAcp: boolean;
  installUrl: string;
  signInHint: string;
  supportsManualCompaction: boolean;
  supportsFlags: {
    nativeSkills: boolean;
    nativeMemory: boolean;
    nativeSubagents: boolean;
    nativeMcp: boolean;
    nativeContextFiles: boolean;
    nativeExtensions: boolean;
    nativeRules: boolean;
    nativeLsp: boolean;
    telemetry: boolean;
    toolsAllowlist: boolean;
    costAndTimeCaps: boolean;
    processPerSession: boolean;
    devinAgentType: boolean;
    namedProfile: boolean;
    isolatedDir: boolean;
  };
  instanceDirLabel: string;
  instanceDirPlaceholder: string;
}

export const AGENT_CATALOG: Record<AgentKind, AgentDescriptor> = {
  omp: {
    agent: "omp",
    label: "OMP (Oh My Pi)",
    defaultCommand: "omp",
    detectBinaries: ["omp"],
    dialect: "omp",
    nativeAcp: true,
    installUrl: "https://github.com/can1357/oh-my-pi",
    signInHint: "Run `omp login` on the machine to sign in.",
    supportsManualCompaction: true,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: true,
      nativeSubagents: true,
      nativeMcp: true,
      nativeContextFiles: true,
      nativeExtensions: true,
      nativeRules: true,
      nativeLsp: true,
      telemetry: false,
      toolsAllowlist: true,
      costAndTimeCaps: true,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: true,
      isolatedDir: true,
    },
    instanceDirLabel: "Profile name or PI_CODING_AGENT_DIR",
    instanceDirPlaceholder: "bb-worker",
  },
  opencode: {
    agent: "opencode",
    label: "OpenCode",
    defaultCommand: "opencode",
    detectBinaries: ["opencode"],
    dialect: "opencode",
    nativeAcp: true,
    installUrl: "https://opencode.ai",
    signInHint: "Run `opencode auth login` on the machine to sign in.",
    supportsManualCompaction: true,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: false,
      nativeSubagents: true,
      nativeMcp: true,
      nativeContextFiles: true,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: false,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Isolated XDG state dir",
    instanceDirPlaceholder: "~/.bb/acp-instances/opencode-2",
  },
  agy: {
    agent: "agy",
    label: "Antigravity (agy)",
    defaultCommand: "agy",
    detectBinaries: ["agy"],
    dialect: "antigravity",
    nativeAcp: true,
    installUrl: "https://antigravity.google",
    signInHint: "Run `agy acp --login` (or `--gemini-dir <dir> --login`) on the machine to sign in.",
    supportsManualCompaction: true,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: false,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: true,
      nativeRules: true,
      nativeLsp: false,
      telemetry: true,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: true,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Gemini account dir (--gemini-dir)",
    instanceDirPlaceholder: "~/.bb/agy-accounts/agy-2",
  },
  devin: {
    agent: "devin",
    label: "Devin CLI",
    defaultCommand: "devin",
    detectBinaries: ["devin"],
    dialect: "acp",
    nativeAcp: true,
    installUrl: "https://devin.ai",
    signInHint: "Run `devin auth login` on the machine to sign in.",
    supportsManualCompaction: false,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: false,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: false,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: true,
      devinAgentType: true,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Isolated XDG state dir",
    instanceDirPlaceholder: "~/.bb/acp-instances/devin-2",
  },
  pi: {
    agent: "pi",
    label: "Pi (pi-acp)",
    defaultCommand: "npx",
    detectBinaries: ["pi-acp", "pi"],
    dialect: "acp",
    nativeAcp: false,
    installUrl: "https://github.com/badlogic/pi-mono",
    signInHint: "Run `pi auth` on the machine to sign in.",
    supportsManualCompaction: false,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: false,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: false,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Isolated PI_CODING_AGENT_DIR",
    instanceDirPlaceholder: "~/.bb/acp-instances/pi-2",
  },
  claude: {
    agent: "claude",
    label: "Claude Code (claude-acp)",
    defaultCommand: "npx",
    detectBinaries: ["claude-code-acp", "claude-agent-acp", "claude"],
    dialect: "acp",
    nativeAcp: false,
    installUrl: "https://claude.ai/code",
    signInHint: "Run `claude` on the machine (or set CLAUDE_CONFIG_DIR) to sign in.",
    supportsManualCompaction: false,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: true,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: true,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Isolated CLAUDE_CONFIG_DIR",
    instanceDirPlaceholder: "~/.bb/acp-instances/claude-2",
  },
  codex: {
    agent: "codex",
    label: "Codex (codex-acp)",
    defaultCommand: "npx",
    detectBinaries: ["codex-acp", "codex"],
    dialect: "acp",
    nativeAcp: false,
    installUrl: "https://github.com/openai/codex",
    signInHint: "Run `codex login` on the machine (or set CODEX_HOME) to sign in.",
    supportsManualCompaction: false,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: true,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: false,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: true,
    },
    instanceDirLabel: "Isolated CODEX_HOME",
    instanceDirPlaceholder: "~/.bb/acp-instances/codex-2",
  },
  custom: {
    agent: "custom",
    label: "Custom ACP Binary",
    defaultCommand: "",
    detectBinaries: [],
    dialect: "acp",
    nativeAcp: true,
    installUrl: "https://agentclientprotocol.com",
    signInHint: "Authenticate with your custom ACP agent on the machine.",
    supportsManualCompaction: false,
    supportsFlags: {
      nativeSkills: true,
      nativeMemory: false,
      nativeSubagents: false,
      nativeMcp: false,
      nativeContextFiles: false,
      nativeExtensions: false,
      nativeRules: false,
      nativeLsp: false,
      telemetry: false,
      toolsAllowlist: false,
      costAndTimeCaps: false,
      processPerSession: false,
      devinAgentType: false,
      namedProfile: false,
      isolatedDir: false,
    },
    instanceDirLabel: "Working / state dir",
    instanceDirPlaceholder: "~/.bb/acp-instances/custom-1",
  },
};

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

export function presetStripDefaults(preset: PresetKind): StripConfig {
  if (preset === "pilot") {
    return {
      nativeSkills: true,
      nativeMemory: true,
      nativeSubagents: true,
      nativeMcp: true,
      nativeContextFiles: false,
      nativeExtensions: true,
      nativeRules: true,
      nativeLsp: true,
      telemetry: true,
    };
  }
  return {
    nativeSkills: true,
    nativeMemory: true,
    nativeSubagents: true,
    nativeMcp: true,
    nativeContextFiles: false,
    nativeExtensions: true,
    nativeRules: true,
    nativeLsp: false,
    telemetry: true,
  };
}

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
