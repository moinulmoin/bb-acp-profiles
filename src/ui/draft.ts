import { AGENT_CATALOG } from "../catalog.js";
import type {
  AcpDialectId,
  AcpProfile,
  AgentKind,
  DevinAgentType,
  PresetKind,
  ProfileInput,
  StripConfig,
} from "../schema.js";

export interface EnvRow {
  name: string;
  value: string;
}

/** A profile as the editor holds it: every free-form field is the raw text the user typed. */
export interface ProfileDraft {
  displayName: string;
  description: string;
  preset: PresetKind;
  command: string;
  dialect: AcpDialectId;
  strip: StripConfig;
  instanceMode: "default" | "isolated";
  profileName: string;
  instanceDir: string;
  processPerSession: boolean;
  maxCost: string;
  maxTime: string;
  devinAgentType: DevinAgentType;
  allowedTools: string;
  allowedMcpServers: string;
  extraArgs: string;
  env: EnvRow[];
}

export type DraftErrors = Partial<Record<keyof ProfileDraft, string>>;

export function toDraft(profile: AcpProfile): ProfileDraft {
  return {
    displayName: profile.displayName,
    description: profile.description,
    preset: profile.preset,
    command: profile.command ?? "",
    dialect: profile.dialect ?? AGENT_CATALOG[profile.agent].dialect,
    strip: profile.strip,
    instanceMode: profile.instance.mode,
    profileName: profile.instance.profileName ?? "",
    instanceDir: profile.instance.dir ?? "",
    processPerSession: profile.guardrails.processPerSession,
    maxCost: profile.guardrails.maxCostUsd?.toString() ?? "",
    maxTime: profile.guardrails.maxTime ?? "",
    devinAgentType: profile.guardrails.devinAgentType ?? "default",
    allowedTools: (profile.allowedTools ?? []).join(", "),
    allowedMcpServers: (profile.allowedMcpServers ?? []).join(", "),
    extraArgs: formatArgs(profile.extraArgs),
    env: Object.entries(profile.extraEnv).map(([name, value]) => ({ name, value })),
  };
}

export function validateDraft(draft: ProfileDraft, agent: AgentKind): DraftErrors {
  const { supportsFlags } = AGENT_CATALOG[agent];
  const errors: DraftErrors = {};

  const name = draft.displayName.trim();
  if (!name) errors.displayName = "Enter a name.";
  else if (name.length > 80) errors.displayName = "Use 80 characters or fewer.";

  if (draft.instanceMode === "isolated" && supportsFlags.isolatedDir) {
    const hasProfileName = supportsFlags.namedProfile && draft.profileName.trim() !== "";
    if (!hasProfileName && !draft.instanceDir.trim()) {
      errors.instanceDir = supportsFlags.namedProfile
        ? "Enter a profile name or a directory."
        : "Enter a directory.";
    }
  }

  if (draft.maxCost.trim()) {
    const cost = Number(draft.maxCost);
    if (!Number.isFinite(cost) || cost <= 0) errors.maxCost = "Enter an amount above 0.";
  }

  if (parseArgs(draft.extraArgs) === null) errors.extraArgs = "Close the open quote.";

  const seen = new Set<string>();
  for (const row of draft.env) {
    const key = row.name.trim();
    if (!key) {
      if (row.value) errors.env = "Every value needs a variable name.";
      continue;
    }
    if (/[\s=]/u.test(key)) errors.env = `"${key}" can't contain spaces or "=".`;
    else if (seen.has(key)) errors.env = `"${key}" is listed twice.`;
    seen.add(key);
  }
  return errors;
}

/** The full config for a valid draft. Emptied fields are sent as empty so saving clears them. */
export function draftToInput(id: string, agent: AgentKind, draft: ProfileDraft): ProfileInput {
  return {
    id,
    agent,
    displayName: draft.displayName.trim(),
    description: draft.description,
    preset: draft.preset,
    command: draft.command,
    ...(agent === "custom" ? { dialect: draft.dialect } : {}),
    strip: draft.strip,
    instance: {
      mode: draft.instanceMode,
      profileName: draft.profileName,
      dir: draft.instanceDir,
    },
    guardrails: {
      processPerSession: draft.processPerSession,
      ...(draft.maxCost.trim() ? { maxCostUsd: Number(draft.maxCost) } : {}),
      maxTime: draft.maxTime,
      ...(agent === "devin" ? { devinAgentType: draft.devinAgentType } : {}),
    },
    allowedTools: parseList(draft.allowedTools),
    allowedMcpServers: parseList(draft.allowedMcpServers),
    extraArgs: parseArgs(draft.extraArgs) ?? [],
    extraEnv: Object.fromEntries(
      draft.env.filter((row) => row.name.trim()).map((row) => [row.name.trim(), row.value]),
    ),
  };
}

function parseList(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Split text into arguments the way a shell does, or null while a quote is still open. */
function parseArgs(text: string): string[] | null {
  const args: string[] = [];
  let current: string | null = null;
  let quote: string | null = null;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quote) {
      if (char === quote) quote = null;
      else if (quote === '"' && char === "\\" && /["\\]/u.test(text[i + 1] ?? "")) {
        i += 1;
        current += text[i]!;
      } else current += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      current ??= "";
    } else if (char === "\\" && i + 1 < text.length) {
      i += 1;
      current = (current ?? "") + text[i]!;
    } else if (/\s/u.test(char)) {
      if (current !== null) args.push(current);
      current = null;
    } else current = (current ?? "") + char;
  }
  if (quote) return null;
  if (current !== null) args.push(current);
  return args;
}

function formatArgs(args: readonly string[]): string {
  return args
    .map((arg) =>
      arg === "" || /[\s'"\\]/u.test(arg) ? `'${arg.replace(/'/gu, "'\\''")}'` : arg,
    )
    .join(" ");
}
