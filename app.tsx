import { useCallback, useEffect, useMemo, useState } from "react";
import {
  definePluginApp,
  useRpc,
  type PluginNavPanelProps,
} from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import "./app.css";
import type { acpProfilesRpcContract } from "./server.js";
import type {
  AcpDialectId,
  AgentKind,
  CompiledPreview,
  DetectedBinary,
  DevinAgentType,
  PresetKind,
  ProbeResult,
  ProfileWithPreview,
  StripConfig,
} from "./src/schema.js";

interface UiAgentMeta {
  agent: AgentKind;
  shortLabel: string;
  label: string;
  defaultDialect: AcpDialectId;
  nativeAcp: boolean;
  supports: {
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
  instanceLabel: string;
  instancePlaceholder: string;
  stripHint: string;
}

const UI_AGENTS: UiAgentMeta[] = [
  {
    agent: "omp",
    shortLabel: "OMP",
    label: "OMP (Oh My Pi)",
    defaultDialect: "omp",
    nativeAcp: true,
    supports: {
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
    instanceLabel: "OMP --profile name (or PI_CODING_AGENT_DIR)",
    instancePlaceholder: "bb-worker",
    stripHint: "Surgical official flags: --no-skills, --no-rules, --no-extensions, --only-mcp=, --tools=...",
  },
  {
    agent: "opencode",
    shortLabel: "OpenCode",
    label: "OpenCode",
    defaultDialect: "opencode",
    nativeAcp: true,
    supports: {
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
    instanceLabel: "Isolated XDG root directory",
    instancePlaceholder: "~/.bb/acp-instances/opencode-2",
    stripHint: "Official OPENCODE_CONFIG_CONTENT JSON overlay (mcp, instructions, task permission).",
  },
  {
    agent: "agy",
    shortLabel: "Antigravity",
    label: "Antigravity (agy)",
    defaultDialect: "antigravity",
    nativeAcp: true,
    supports: {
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
    instanceLabel: "Account directory (--gemini-dir)",
    instancePlaceholder: "~/.bb/agy-accounts/agy-2",
    stripHint: "Official flags: --include-default-customizations=false, --disable-telemetry, --gemini-dir, --process-per-session.",
  },
  {
    agent: "devin",
    shortLabel: "Devin",
    label: "Devin CLI",
    defaultDialect: "acp",
    nativeAcp: true,
    supports: {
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
    instanceLabel: "Isolated XDG root directory",
    instancePlaceholder: "~/.bb/acp-instances/devin-2",
    stripHint: "Official flags: --process-model in-process, --agent-type (default/review/codemap/summarizer).",
  },
  {
    agent: "pi",
    shortLabel: "Pi",
    label: "Pi (pi-acp)",
    defaultDialect: "acp",
    nativeAcp: false,
    supports: {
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
    instanceLabel: "Isolated PI_CODING_AGENT_DIR",
    instancePlaceholder: "~/.bb/acp-instances/pi-2",
    stripHint: "Runs official pi-acp adapter with optional PI_CODING_AGENT_DIR isolation & hidden bb nativeSkillRoots.",
  },
  {
    agent: "claude",
    shortLabel: "Claude",
    label: "Claude Code (claude-acp)",
    defaultDialect: "acp",
    nativeAcp: false,
    supports: {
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
    instanceLabel: "Isolated CLAUDE_CONFIG_DIR",
    instancePlaceholder: "~/.bb/acp-instances/claude-2",
    stripHint: "Official @zed-industries/claude-code-acp with CLAUDE_CODE_DISABLE_AUTO_MEMORY, telemetry off & CLAUDE_CONFIG_DIR.",
  },
  {
    agent: "codex",
    shortLabel: "Codex",
    label: "Codex (codex-acp)",
    defaultDialect: "acp",
    nativeAcp: false,
    supports: {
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
    instanceLabel: "Isolated CODEX_HOME",
    instancePlaceholder: "~/.bb/acp-instances/codex-2",
    stripHint: "Official @zed-industries/codex-acp with CODEX_HOME isolation & hidden bb nativeSkillRoots.",
  },
  {
    agent: "custom",
    shortLabel: "Custom",
    label: "Custom ACP Binary",
    defaultDialect: "acp",
    nativeAcp: true,
    supports: {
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
    instanceLabel: "Working / state dir",
    instancePlaceholder: "~/.bb/acp-instances/custom-1",
    stripHint: "Point at any official ACP binary with custom args, env, and bb ACP dialect.",
  },
];

const UI_AGENT_MAP: Record<AgentKind, UiAgentMeta> = Object.fromEntries(
  UI_AGENTS.map((a) => [a.agent, a]),
) as Record<AgentKind, UiAgentMeta>;

const STRIP_TOGGLES: Array<{
  key: keyof StripConfig;
  label: string;
  desc: string;
}> = [
  {
    key: "nativeSkills",
    label: "Strip native skills",
    desc: "Skip CLI local skills and hide nativeSkillRoots so bb--skills owns skills.",
  },
  {
    key: "nativeMemory",
    label: "Strip native memory",
    desc: "Disable CLI auto-memory so bb memory / Pilot Drives own long-term state.",
  },
  {
    key: "nativeSubagents",
    label: "Strip native subagents",
    desc: "Disable hidden internal subagents so delegation stays in bb threads.",
  },
  {
    key: "nativeMcp",
    label: "Strip local MCP servers",
    desc: "Skip CLI local MCP configs so bb--mcp-gateway owns MCP tools.",
  },
  {
    key: "nativeContextFiles",
    label: "Strip AGENTS.md / CLAUDE.md",
    desc: "Skip automatic workspace instruction file loading.",
  },
  {
    key: "nativeExtensions",
    label: "Strip native extensions / customizations",
    desc: "Disable CLI extensions, plugins, or default customizations.",
  },
  {
    key: "nativeRules",
    label: "Strip native rules",
    desc: "Skip local CLI rule discovery.",
  },
  {
    key: "nativeLsp",
    label: "Strip native LSP",
    desc: "Skip background language servers when not needed for fast workers.",
  },
  {
    key: "telemetry",
    label: "Disable telemetry",
    desc: "Disable telemetry and non-essential network traffic.",
  },
];

function defaultStripForPreset(preset: PresetKind): StripConfig {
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

function formatTildePath(p: string): string {
  return p.replace(/^\/(?:Users|home)\/[^/]+/u, "~");
}

function suggestId(agent: AgentKind, preset: PresetKind, suffix?: string): string {
  const base = preset === "pilot" ? `${agent}-pilot` : `${agent}-worker`;
  const clean = suffix
    ? `${base}-${suffix.toLowerCase().replace(/[^a-z0-9]+/gu, "-").replace(/^-+|-+$/gu, "")}`
    : base;
  return clean.slice(0, 64);
}

function suggestDisplayName(agent: AgentKind, preset: PresetKind): string {
  const label = UI_AGENT_MAP[agent].shortLabel;
  if (preset === "pilot") return `${label} · Pilot`;
  if (preset === "custom") return `${label} · Custom`;
  return `${label} · Clean Worker`;
}

function presetBadgeLabel(preset: PresetKind): string {
  if (preset === "pilot") return "Pilot";
  if (preset === "custom") return "Custom";
  return "Clean Worker";
}

interface EditorModalProps {
  mode: "create" | "edit";
  initial?: ProfileWithPreview;
  initialAgent?: AgentKind;
  pilotPluginDetected: boolean;
  detectedAgents: DetectedBinary[];
  onClose: () => void;
  onSaved: (profile: ProfileWithPreview) => void;
}

function ProfileEditorModal({
  mode,
  initial,
  initialAgent,
  pilotPluginDetected,
  detectedAgents,
  onClose,
  onSaved,
}: EditorModalProps) {
  const rpc = useRpc<typeof acpProfilesRpcContract>();

  const startAgent: AgentKind = initial?.agent ?? initialAgent ?? "omp";
  const startPreset: PresetKind = initial?.preset ?? "clean-worker";

  const [agent, setAgent] = useState<AgentKind>(startAgent);
  const [preset, setPreset] = useState<PresetKind>(startPreset);
  const [id, setId] = useState<string>(initial?.id ?? suggestId(startAgent, startPreset));
  const [idTouched, setIdTouched] = useState<boolean>(mode === "edit");
  const [displayName, setDisplayName] = useState<string>(
    initial?.displayName ?? suggestDisplayName(startAgent, startPreset),
  );
  const [nameTouched, setNameTouched] = useState<boolean>(mode === "edit");
  const [description, setDescription] = useState<string>(initial?.description ?? "");
  const [command, setCommand] = useState<string>(initial?.command ?? "");
  const [dialect, setDialect] = useState<AcpDialectId>(
    initial?.dialect ?? UI_AGENT_MAP[startAgent].defaultDialect,
  );
  const [strip, setStrip] = useState<StripConfig>(
    initial?.strip ?? defaultStripForPreset(startPreset),
  );
  const [instanceMode, setInstanceMode] = useState<"default" | "isolated">(
    initial?.instance.mode ?? "default",
  );
  const [profileName, setProfileName] = useState<string>(initial?.instance.profileName ?? "");
  const [instanceDir, setInstanceDir] = useState<string>(initial?.instance.dir ?? "");
  const [processPerSession, setProcessPerSession] = useState<boolean>(
    initial?.guardrails.processPerSession ?? true,
  );
  const [maxCostStr, setMaxCostStr] = useState<string>(
    initial?.guardrails.maxCostUsd !== undefined ? String(initial.guardrails.maxCostUsd) : "",
  );
  const [maxTime, setMaxTime] = useState<string>(initial?.guardrails.maxTime ?? "");
  const [devinAgentType, setDevinAgentType] = useState<DevinAgentType>(
    initial?.guardrails.devinAgentType ?? "default",
  );
  const [toolsCsv, setToolsCsv] = useState<string>((initial?.allowedTools ?? []).join(", "));
  const [extraArgsStr, setExtraArgsStr] = useState<string>((initial?.extraArgs ?? []).join(" "));
  const [preview, setPreview] = useState<CompiledPreview | null>(initial?.preview ?? null);
  const [submitting, setSubmitting] = useState(false);

  const meta = UI_AGENT_MAP[agent];
  const detectedForAgent = useMemo(
    () => detectedAgents.find((d) => d.agent === agent),
    [detectedAgents, agent],
  );

  const buildPayload = useCallback(() => {
    const parsedMaxCost = Number(maxCostStr.trim());
    const allowedTools = toolsCsv
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const extraArgs = extraArgsStr
      .trim()
      .split(/\s+/u)
      .filter(Boolean);

    return {
      id: id.trim(),
      displayName: displayName.trim() || suggestDisplayName(agent, preset),
      agent,
      preset,
      description: description.trim(),
      ...(command.trim() ? { command: command.trim() } : {}),
      ...(agent === "custom" ? { dialect } : {}),
      strip,
      instance: {
        mode: instanceMode,
        ...(instanceMode === "isolated" && profileName.trim()
          ? { profileName: profileName.trim() }
          : {}),
        ...(instanceMode === "isolated" && instanceDir.trim()
          ? { dir: instanceDir.trim() }
          : {}),
      },
      guardrails: {
        processPerSession,
        ...(maxCostStr.trim() && Number.isFinite(parsedMaxCost) && parsedMaxCost > 0
          ? { maxCostUsd: parsedMaxCost }
          : {}),
        ...(maxTime.trim() ? { maxTime: maxTime.trim() } : {}),
        ...(agent === "devin" && devinAgentType !== "default"
          ? { devinAgentType }
          : {}),
      },
      ...(allowedTools.length > 0 ? { allowedTools } : {}),
      ...(extraArgs.length > 0 ? { extraArgs } : {}),
    };
  }, [
    agent,
    command,
    description,
    devinAgentType,
    dialect,
    displayName,
    extraArgsStr,
    id,
    instanceDir,
    instanceMode,
    maxCostStr,
    maxTime,
    preset,
    processPerSession,
    profileName,
    strip,
    toolsCsv,
  ]);

  useEffect(() => {
    let cancelled = false;
    const payload = buildPayload();
    if (!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(payload.id)) {
      return;
    }
    const timer = setTimeout(() => {
      rpc
        .call("previewConfig", payload)
        .then((res) => {
          if (!cancelled) setPreview(res);
        })
        .catch(() => {
          // Ignore transient preview errors while typing
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [buildPayload, rpc]);

  const handleSelectAgent = (nextAgent: AgentKind) => {
    setAgent(nextAgent);
    setDialect(UI_AGENT_MAP[nextAgent].defaultDialect);
    if (!idTouched) setId(suggestId(nextAgent, preset));
    if (!nameTouched) setDisplayName(suggestDisplayName(nextAgent, preset));
  };

  const handleSelectPreset = (nextPreset: PresetKind) => {
    setPreset(nextPreset);
    if (nextPreset !== "custom") {
      setStrip(defaultStripForPreset(nextPreset));
    }
    if (!idTouched) setId(suggestId(agent, nextPreset));
    if (!nameTouched) setDisplayName(suggestDisplayName(agent, nextPreset));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildPayload();
    if (!/^[a-z0-9][a-z0-9-]{1,63}$/u.test(payload.id)) {
      toast.error("Profile ID must be 2–64 lowercase letters, digits, or hyphens.");
      return;
    }
    setSubmitting(true);
    try {
      const saved =
        mode === "create"
          ? await rpc.call("createProfile", payload)
          : await rpc.call("updateProfile", payload);
      toast.success(
        mode === "create"
          ? `Registered provider "${saved.displayName}"`
          : `Updated "${saved.displayName}"`,
      );
      onSaved(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const availablePresets: PresetKind[] = pilotPluginDetected
    ? ["clean-worker", "pilot", "custom"]
    : ["clean-worker", "custom"];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">
              {mode === "create" ? "New ACP Profile" : `Edit ${initial?.displayName}`}
            </h2>
            <p className="text-xs text-muted-foreground">
              Uses official CLI flags & env overlays — zero modified binaries.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            Esc
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Agent selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Official ACP Agent</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {UI_AGENTS.map((item) => {
                const det = detectedAgents.find((d) => d.agent === item.agent);
                const selected = agent === item.agent;
                return (
                  <button
                    key={item.agent}
                    type="button"
                    disabled={mode === "edit"}
                    onClick={() => handleSelectAgent(item.agent)}
                    className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition ${
                      selected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                    } ${mode === "edit" ? "cursor-not-allowed opacity-70" : ""}`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="text-xs font-medium text-foreground">{item.shortLabel}</span>
                      {item.agent !== "custom" && det && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            det.available ? "bg-emerald-500" : "bg-muted-foreground/40"
                          }`}
                          title={det.available ? `Installed (${det.resolvedPath})` : "Not detected on host"}
                        />
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {item.nativeAcp ? "Native ACP" : "ACP adapter"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">{meta.stripHint}</p>
          </div>

          {/* Preset selector */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">Preset</label>
              {pilotPluginDetected && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                  bb-pilot detected · Pilot preset unlocked
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {availablePresets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handleSelectPreset(p)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                    preset === p
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {presetBadgeLabel(p)}
                </button>
              ))}
            </div>
          </div>

          {/* ID + Name */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Provider ID <span className="text-[10px]">(bb picker & CLI)</span>
              </label>
              <input
                type="text"
                value={id}
                disabled={mode === "edit"}
                onChange={(e) => {
                  setId(e.target.value);
                  setIdTouched(true);
                }}
                placeholder="omp-worker"
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Display Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  setNameTouched(true);
                }}
                placeholder="OMP · Clean Worker"
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Strip toggles */}
          <div className="space-y-2 rounded-lg border border-border bg-background/50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">BB-First Optimizations (Strip Local Bloat)</span>
              <span className="text-[10px] text-muted-foreground">
                Native compaction stays ON
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {STRIP_TOGGLES.filter((t) => meta.supports[t.key]).map((t) => (
                <label
                  key={t.key}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-border/60 bg-card/60 px-2.5 py-2 hover:border-foreground/25"
                >
                  <input
                    type="checkbox"
                    checked={strip[t.key]}
                    onChange={(e) => {
                      setStrip((prev) => ({ ...prev, [t.key]: e.target.checked }));
                      setPreset("custom");
                    }}
                    className="mt-0.5 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-foreground">{t.label}</span>
                    <span className="block text-[10px] leading-snug text-muted-foreground">
                      {t.desc}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Multi-Instance / Account Isolation */}
          {(meta.supports.isolatedDir || meta.supports.namedProfile) && (
            <div className="space-y-2.5 rounded-lg border border-border bg-background/50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Multi-Instance / Account Isolation</span>
                <div className="flex gap-1 rounded-md border border-border bg-card p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setInstanceMode("default")}
                    className={`rounded px-2 py-0.5 ${
                      instanceMode === "default"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    Default
                  </button>
                  <button
                    type="button"
                    onClick={() => setInstanceMode("isolated")}
                    className={`rounded px-2 py-0.5 ${
                      instanceMode === "isolated"
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    Isolated Instance
                  </button>
                </div>
              </div>

              {instanceMode === "isolated" && (
                <div className="space-y-2">
                  {meta.supports.namedProfile && (
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">
                        Named Profile (`--profile`)
                      </label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        placeholder="bb-worker"
                        className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  {meta.supports.isolatedDir && (
                    <div className="space-y-1">
                      <label className="text-[11px] text-muted-foreground">
                        {meta.instanceLabel}
                      </label>
                      <input
                        type="text"
                        value={instanceDir}
                        onChange={(e) => setInstanceDir(e.target.value)}
                        placeholder={meta.instancePlaceholder}
                        className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  )}
                  {detectedForAgent && detectedForAgent.discoveredInstanceDirs.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] text-muted-foreground">
                        Discovered on host (click to reuse with zero re-login):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {detectedForAgent.discoveredInstanceDirs.map((dir) => {
                          const display = formatTildePath(dir);
                          return (
                            <button
                              key={dir}
                              type="button"
                              onClick={() => setInstanceDir(display)}
                              className="rounded-md border border-border bg-card px-2 py-1 font-mono text-[11px] text-foreground hover:border-primary"
                            >
                              {display}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Agent-specific options & guardrails */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {meta.supports.toolsAllowlist && (
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Tool Allowlist <span className="text-[10px]">(optional CSV; blank uses preset)</span>
                </label>
                <input
                  type="text"
                  value={toolsCsv}
                  onChange={(e) => setToolsCsv(e.target.value)}
                  placeholder="read, edit, write, bash, grep, glob, find, todo"
                  className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
            )}

            {meta.supports.costAndTimeCaps && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Max Cost USD <span className="text-[10px]">(--max-cost)</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={maxCostStr}
                    onChange={(e) => setMaxCostStr(e.target.value)}
                    placeholder="e.g. 5"
                    className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Max Time <span className="text-[10px]">(--max-time)</span>
                  </label>
                  <input
                    type="text"
                    value={maxTime}
                    onChange={(e) => setMaxTime(e.target.value)}
                    placeholder="e.g. 20m"
                    className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
                  />
                </div>
              </>
            )}

            {meta.supports.processPerSession && (
              <label className="flex cursor-pointer items-center gap-2 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={processPerSession}
                  onChange={(e) => setProcessPerSession(e.target.checked)}
                  className="accent-primary"
                />
                <span className="text-xs text-foreground">
                  Isolate process per session{" "}
                  <span className="text-muted-foreground">
                    ({agent === "agy" ? "--process-per-session" : "--process-model in-process"})
                  </span>
                </span>
              </label>
            )}

            {meta.supports.devinAgentType && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Devin Agent Type
                </label>
                <select
                  value={devinAgentType}
                  onChange={(e) => setDevinAgentType(e.target.value as DevinAgentType)}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="default">Default (full coding)</option>
                  <option value="review">Review (read-only + shell)</option>
                  <option value="codemap">Codemap (read-only)</option>
                  <option value="summarizer">Summarizer (no tools)</option>
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                Command Override <span className="text-[10px]">(optional)</span>
              </label>
              <input
                type="text"
                value={command}
                onChange={(e) => setCommand(e.target.value)}
                placeholder={agent === "custom" ? "/path/to/my-acp" : "Auto-detected official CLI"}
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            {agent === "custom" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">BB ACP Dialect</label>
                <select
                  value={dialect}
                  onChange={(e) => setDialect(e.target.value as AcpDialectId)}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
                >
                  <option value="acp">Generic ACP</option>
                  <option value="omp">OMP</option>
                  <option value="opencode">OpenCode</option>
                  <option value="antigravity">Antigravity</option>
                  <option value="grok">Grok</option>
                  <option value="fx">FX</option>
                </select>
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Extra Official CLI Args <span className="text-[10px]">(space-separated, optional)</span>
              </label>
              <input
                type="text"
                value={extraArgsStr}
                onChange={(e) => setExtraArgsStr(e.target.value)}
                placeholder="--thinking=medium"
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">Note (optional)</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Fast stripped worker for feature & test threads"
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Live compiled launch preview */}
          {preview && (
            <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">Compiled Launch Command</span>
                <span className="font-mono">dialect={preview.dialect}</span>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-background/80 p-2 font-mono text-[11px] text-foreground">
                {formatTildePath(preview.shellLine)}
              </pre>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : mode === "create"
                  ? "Create & Register Provider"
                  : "Save & Re-register"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AcpProfilesPanel(_props: PluginNavPanelProps) {
  const rpc = useRpc<typeof acpProfilesRpcContract>();

  const [profiles, setProfiles] = useState<ProfileWithPreview[]>([]);
  const [pilotPluginDetected, setPilotPluginDetected] = useState(false);
  const [detectedAgents, setDetectedAgents] = useState<DetectedBinary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<
    | { open: false }
    | { open: true; mode: "create"; initialAgent?: AgentKind }
    | { open: true; mode: "edit"; profile: ProfileWithPreview }
  >({ open: false });
  const [probingId, setProbingId] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<Record<string, ProbeResult>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const state = await rpc.call("getState", {});
      setProfiles(state.profiles);
      setPilotPluginDetected(state.pilotPluginDetected);
      setSelectedId((prev) => {
        if (prev && state.profiles.some((p) => p.id === prev)) return prev;
        return state.profiles[0]?.id ?? null;
      });
    } catch (err) {
      toast.error(`Failed loading ACP profiles: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }

    try {
      const host = await rpc.call("detectHost", {});
      setDetectedAgents(host.agents);
    } catch {
      // Host might be offline; degrade gracefully
    }
  }, [rpc]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selected = useMemo(
    () => profiles.find((p) => p.id === selectedId) ?? null,
    [profiles, selectedId],
  );

  const handleToggleEnabled = async (profile: ProfileWithPreview) => {
    try {
      const updated = await rpc.call("toggleProfile", {
        id: profile.id,
        enabled: !profile.enabled,
      });
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      toast.success(
        updated.enabled
          ? `Enabled "${updated.displayName}" in bb provider picker`
          : `Disabled "${updated.displayName}"`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleInlineStripToggle = async (
    profile: ProfileWithPreview,
    key: keyof StripConfig,
  ) => {
    try {
      const updated = await rpc.call("updateProfile", {
        id: profile.id,
        preset: "custom",
        strip: { ...profile.strip, [key]: !profile.strip[key] },
      });
      setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleProbe = async (profile: ProfileWithPreview) => {
    setProbingId(profile.id);
    try {
      const res = await rpc.call("probeProfile", { id: profile.id });
      setProbeResults((prev) => ({ ...prev, [profile.id]: res }));
      if (res.reachable) {
        toast.success(`ACP handshake OK in ${res.durationMs}ms`);
      } else {
        toast.error(`ACP probe failed: ${res.reason ?? "unreachable"}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setProbingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await rpc.call("deleteProfile", { id });
      setProfiles((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
      setConfirmDeleteId(null);
      toast.success(`Deleted profile "${id}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCopyCommand = async (line: string) => {
    try {
      await navigator.clipboard.writeText(formatTildePath(line));
      toast.success("Copied launch command");
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="acp-profiles-root flex h-full flex-col bg-background text-foreground">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight">ACP Profiles</h1>
            <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground">
              {profiles.filter((p) => p.enabled && p.registered).length} active
            </span>
            {pilotPluginDetected && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                Pilot-aware
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Run lean, BB-flavored ACP workers with official flags & multi-instance isolation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalState({ open: true, mode: "create" })}
          className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
        >
          + New Profile
        </button>
      </div>

      {/* Host-detected official agents strip */}
      {detectedAgents.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-border/70 bg-muted/20 px-5 py-2">
          <span className="mr-1 text-[11px] font-medium text-muted-foreground">Host CLIs:</span>
          {detectedAgents
            .filter((d) => d.agent !== "custom")
            .map((d) => (
              <button
                key={d.agent}
                type="button"
                onClick={() =>
                  setModalState({ open: true, mode: "create", initialAgent: d.agent })
                }
                title={
                  d.available
                    ? `${d.label} found at ${formatTildePath(d.resolvedPath ?? d.command)} — click to create profile`
                    : `${d.label} not found in PATH`
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                  d.available
                    ? "border-border bg-card text-foreground hover:border-primary"
                    : "border-border/50 bg-background/50 text-muted-foreground/60 hover:text-muted-foreground"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    d.available ? "bg-emerald-500" : "bg-muted-foreground/40"
                  }`}
                />
                <span>{UI_AGENT_MAP[d.agent].shortLabel}</span>
                {d.discoveredInstanceDirs.length > 0 && (
                  <span className="text-[10px] text-primary">
                    · {d.discoveredInstanceDirs.length} acct
                  </span>
                )}
              </button>
            ))}
        </div>
      )}

      {/* Main master-detail body */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left profile list */}
        <div className="w-72 shrink-0 overflow-y-auto border-r border-border p-3">
          {loading ? (
            <div className="p-3 text-xs text-muted-foreground">Loading profiles...</div>
          ) : profiles.length === 0 ? (
            <div className="space-y-3 rounded-lg border border-dashed border-border p-4 text-center">
              <p className="text-xs font-medium">No ACP profiles yet</p>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Create a Clean Worker profile to strip duplicate local skills, memory, and MCPs from your ACP agents so bb manages them cleanly.
              </p>
              <button
                type="button"
                onClick={() => setModalState({ open: true, mode: "create" })}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              >
                + Create First Profile
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {profiles.map((p) => {
                const isSelected = p.id === selected?.id;
                const dotClass = !p.enabled
                  ? "bg-muted-foreground/40"
                  : p.registered
                    ? "bg-emerald-500"
                    : "bg-destructive";
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(p.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`flex w-full flex-col gap-1 rounded-lg border p-2.5 text-left transition ${
                      isSelected
                        ? "border-primary bg-primary/8"
                        : "border-transparent hover:border-border hover:bg-muted/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                        <span className="truncate text-xs font-semibold text-foreground">
                          {p.displayName}
                        </span>
                      </div>
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {presetBadgeLabel(p.preset)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-4 text-[11px] text-muted-foreground">
                      <span className="truncate font-mono">{p.id}</span>
                      <span className="shrink-0">{UI_AGENT_MAP[p.agent].shortLabel}</span>
                    </div>
                    {p.instance.mode === "isolated" && (
                      <div className="truncate pl-4 font-mono text-[10px] text-primary">
                        isolated: {formatTildePath(p.instance.profileName ?? p.instance.dir ?? "")}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right detail pane */}
        <div className="min-w-0 flex-1 overflow-y-auto p-5">
          {!selected ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-medium text-foreground">Select or create an ACP profile</p>
              <p className="max-w-md text-xs text-muted-foreground">
                Each enabled profile registers live as a first-class bb provider using BB&apos;s official ACP bridge and dialects — immediately available in new threads and bb-pilot.
              </p>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {/* Detail header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold">{selected.displayName}</h2>
                    <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                      {selected.id}
                    </span>
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                      {presetBadgeLabel(selected.preset)}
                    </span>
                    <span className="rounded-md border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                      dialect: {selected.preview.dialect}
                    </span>
                  </div>
                  {selected.description && (
                    <p className="text-xs text-muted-foreground">{selected.description}</p>
                  )}
                  {selected.registrationError && (
                    <p className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                      Registration error: {selected.registrationError}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleEnabled(selected)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                      selected.enabled
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                        : "border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {selected.enabled ? "Active in Picker" : "Disabled"}
                  </button>
                  <button
                    type="button"
                    disabled={probingId === selected.id}
                    onClick={() => void handleProbe(selected)}
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    {probingId === selected.id ? "Probing..." : "Probe ACP"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModalState({ open: true, mode: "edit", profile: selected })
                    }
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Edit
                  </button>
                  {confirmDeleteId === selected.id ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(selected.id)}
                      className="rounded-md bg-destructive px-2.5 py-1.5 text-xs font-medium text-destructive-foreground"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {/* Last probe banner */}
              {probeResults[selected.id] && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    probeResults[selected.id]!.reachable
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                      : "border-destructive/40 bg-destructive/10 text-destructive"
                  }`}
                >
                  {probeResults[selected.id]!.reachable
                    ? `ACP initialize handshake succeeded in ${probeResults[selected.id]!.durationMs}ms (fork=${String(probeResults[selected.id]!.fork ?? false)})`
                    : `ACP probe failed after ${probeResults[selected.id]!.durationMs}ms: ${probeResults[selected.id]!.reason ?? "unreachable"}`}
                </div>
              )}

              {/* Compiled launch spec */}
              <div className="space-y-2 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Compiled Official Launch Command</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCommand(selected.preview.shellLine)}
                    className="rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Copy
                  </button>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg border border-border/70 bg-background p-3 font-mono text-xs text-foreground">
                  {formatTildePath(selected.preview.shellLine)}
                </pre>
                {selected.preview.activeStrips.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {selected.preview.activeStrips.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-border bg-muted/60 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {selected.preview.notes.length > 0 && (
                  <ul className="space-y-0.5 pt-1 text-[11px] text-muted-foreground">
                    {selected.preview.notes.map((n) => (
                      <li key={n}>• {formatTildePath(n)}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Live strip toggles */}
              <div className="space-y-2.5 rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold">Live Strip Controls</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Toggling updates & re-registers this provider immediately for new turns/sessions.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {STRIP_TOGGLES.filter(
                    (t) => UI_AGENT_MAP[selected.agent].supports[t.key],
                  ).map((t) => (
                    <label
                      key={t.key}
                      className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border/70 bg-background/60 p-2.5 hover:border-foreground/25"
                    >
                      <input
                        type="checkbox"
                        checked={selected.strip[t.key]}
                        onChange={() => void handleInlineStripToggle(selected, t.key)}
                        className="mt-0.5 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-foreground">{t.label}</span>
                        <span className="block text-[11px] text-muted-foreground">{t.desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Multi-instance & usage hint */}
              <div className="rounded-xl border border-border bg-card p-4 text-xs">
                <h3 className="mb-1.5 font-semibold">Using this profile in bb</h3>
                <div className="space-y-1 text-muted-foreground">
                  <p>
                    • Select <span className="font-medium text-foreground">{selected.displayName}</span> in the New Thread provider picker (or in <span className="font-medium text-foreground">bb-pilot</span>).
                  </p>
                  <p>
                    • From CLI or a Pilot thread:{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                      bb thread spawn --provider {selected.id} ...
                    </code>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {modalState.open && (
        <ProfileEditorModal
          mode={modalState.mode}
          initial={modalState.mode === "edit" ? modalState.profile : undefined}
          initialAgent={modalState.mode === "create" ? modalState.initialAgent : undefined}
          pilotPluginDetected={pilotPluginDetected}
          detectedAgents={detectedAgents}
          onClose={() => setModalState({ open: false })}
          onSaved={(saved) => {
            setProfiles((prev) => {
              const exists = prev.some((p) => p.id === saved.id);
              return exists
                ? prev.map((p) => (p.id === saved.id ? saved : p))
                : [...prev, saved];
            });
            setSelectedId(saved.id);
            setModalState({ open: false });
          }}
        />
      )}
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.navPanel({
    id: "profiles",
    title: "ACP Profiles",
    icon: "SlidersHorizontal",
    path: "profiles",
    component: AcpProfilesPanel,
  });

  app.commands.register({
    id: "open-acp-profiles",
    title: "Open ACP Profiles",
    run({ navigate }) {
      navigate.toPluginPanel("profiles");
    },
  });
});
