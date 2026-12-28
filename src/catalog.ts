import type { AcpDialectId, AgentKind, PresetKind, StripConfig } from "./schema.js";

export interface AgentDescriptor {
  agent: AgentKind;
  shortLabel: string;
  /** Two-letter mark shown beside profiles that use this agent. */
  monogram: string;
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
    shortLabel: "OMP",
    monogram: "OM",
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
    shortLabel: "OpenCode",
    monogram: "OC",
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
    shortLabel: "Antigravity",
    monogram: "AG",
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
    shortLabel: "Devin",
    monogram: "DV",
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
    shortLabel: "Pi",
    monogram: "PI",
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
    shortLabel: "Claude",
    monogram: "CL",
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
    shortLabel: "Codex",
    monogram: "CX",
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
    instanceDirLabel: "Isolated CODEX_HOME",
    instanceDirPlaceholder: "~/.bb/acp-instances/codex-2",
  },
  custom: {
    agent: "custom",
    shortLabel: "Custom",
    monogram: "AC",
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
