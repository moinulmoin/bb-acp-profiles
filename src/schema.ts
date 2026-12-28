import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";

export const agentKindSchema = z.enum([
  "omp",
  "opencode",
  "agy",
  "devin",
  "pi",
  "claude",
  "codex",
  "custom",
]);
export type AgentKind = z.infer<typeof agentKindSchema>;

export const presetKindSchema = z.enum(["clean-worker", "pilot", "custom"]);
export type PresetKind = z.infer<typeof presetKindSchema>;

export const acpDialectIdSchema = z.enum([
  "acp",
  "omp",
  "opencode",
  "antigravity",
  "grok",
  "fx",
]);
export type AcpDialectId = z.infer<typeof acpDialectIdSchema>;

export const devinAgentTypeSchema = z.enum([
  "default",
  "review",
  "codemap",
  "summarizer",
]);
export type DevinAgentType = z.infer<typeof devinAgentTypeSchema>;

export const stripConfigSchema = z.object({
  /** Disable the CLI's own local skills & clear bb nativeSkillRoots so bb--skills owns them. */
  nativeSkills: z.boolean().default(true),
  /** Disable the CLI's native memory / auto-memory so bb memory / Drives own it. */
  nativeMemory: z.boolean().default(true),
  /** Disable native subagents so delegation stays in bb threads. */
  nativeSubagents: z.boolean().default(true),
  /** Disable local CLI MCP servers so bb--mcp-gateway owns MCP. */
  nativeMcp: z.boolean().default(true),
  /** Disable auto-loading CLAUDE.md / AGENTS.md / instructions files. */
  nativeContextFiles: z.boolean().default(false),
  /** Disable CLI extensions / default customizations / plugins. */
  nativeExtensions: z.boolean().default(true),
  /** Disable CLI rule files. */
  nativeRules: z.boolean().default(true),
  /** Disable CLI LSP servers when supported (e.g. omp --no-lsp). */
  nativeLsp: z.boolean().default(false),
  /** Disable CLI telemetry / non-essential traffic where supported. */
  telemetry: z.boolean().default(true),
});
export type StripConfig = z.infer<typeof stripConfigSchema>;

export const instanceConfigSchema = z.object({
  mode: z.enum(["default", "isolated"]).default("default"),
  /** Named profile (used by omp --profile <name>). */
  profileName: z.string().optional(),
  /** Isolated state/account directory (e.g. ~/.bb/agy-accounts/agy-2, CODEX_HOME, CLAUDE_CONFIG_DIR). */
  dir: z.string().optional(),
});
export type InstanceConfig = z.infer<typeof instanceConfigSchema>;

export const guardrailsConfigSchema = z.object({
  /** Optional USD spend cap (omp --max-cost). */
  maxCostUsd: z.number().positive().optional(),
  /** Optional wall-clock duration cap (omp --max-time, e.g. "20m"). */
  maxTime: z.string().optional(),
  /** Run one isolated worker process per session (agy --process-per-session, devin --process-model in-process). */
  processPerSession: z.boolean().default(true),
  /** Optional Devin specialized agent type. */
  devinAgentType: devinAgentTypeSchema.optional(),
});
export type GuardrailsConfig = z.infer<typeof guardrailsConfigSchema>;

export const acpProfileSchema = z.object({
  /** Stable bb provider id: 2–64 lowercase [a-z0-9-], starting with [a-z0-9]. */
  id: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9-]{1,63}$/,
      "Profile ID must be 2–64 lowercase letters, digits, or hyphens, starting with a letter or digit",
    ),
  displayName: z.string().min(1).max(80),
  agent: agentKindSchema,
  preset: presetKindSchema.default("clean-worker"),
  enabled: z.boolean().default(true),
  /** Override executable path/command (optional; defaults to the official CLI/adapter). */
  command: z.string().optional(),
  /** Optional ACP dialect override (defaults to the agent's native bb dialect). */
  dialect: acpDialectIdSchema.optional(),
  strip: stripConfigSchema,
  instance: instanceConfigSchema.default({ mode: "default" }),
  guardrails: guardrailsConfigSchema.default({ processPerSession: true }),
  /** Optional comma-separated tool allowlist (e.g. for omp --tools). */
  allowedTools: z.array(z.string()).optional(),
  /** Optional MCP server allowlist when nativeMcp is true (e.g. omp --only-mcp). */
  allowedMcpServers: z.array(z.string()).optional(),
  /** Extra official CLI arguments appended verbatim. */
  extraArgs: z.array(z.string()).default([]),
  /** Extra environment variables merged into the launch env. */
  extraEnv: z.record(z.string(), z.string()).default({}),
  /** Optional note/description shown in the Profiles UI. */
  description: z.string().default(""),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type AcpProfile = z.infer<typeof acpProfileSchema>;

export const compiledPreviewSchema = z.object({
  command: z.string(),
  args: z.array(z.string()),
  env: z.record(z.string(), z.string()),
  dialect: acpDialectIdSchema,
  shellLine: z.string(),
  activeStrips: z.array(z.string()),
  notes: z.array(z.string()),
});
export type CompiledPreview = z.infer<typeof compiledPreviewSchema>;

export const profileWithPreviewSchema = acpProfileSchema.extend({
  registered: z.boolean(),
  registrationError: z.string().nullable(),
  preview: compiledPreviewSchema,
});
export type ProfileWithPreview = z.infer<typeof profileWithPreviewSchema>;

export const detectedBinarySchema = z.object({
  agent: agentKindSchema,
  label: z.string(),
  command: z.string(),
  resolvedPath: z.string().nullable(),
  available: z.boolean(),
  nativeAcp: z.boolean(),
  dialect: acpDialectIdSchema,
  discoveredInstanceDirs: z.array(z.string()),
});
export type DetectedBinary = z.infer<typeof detectedBinarySchema>;

export const probeResultSchema = z.object({
  reachable: z.boolean(),
  fork: z.boolean().optional(),
  reason: z.string().optional(),
  durationMs: z.number(),
});
export type ProbeResult = z.infer<typeof probeResultSchema>;

export const hostContract = defineRpcContract({
  detectEnvironment: {
    experimental_description:
      "Detect installed official ACP CLIs/adapters and discovered multi-instance directories on the host.",
    experimental_retryable: true,
    input: z.object({}),
    output: z.object({
      homeDir: z.string(),
      agents: z.array(detectedBinarySchema),
    }),
  },
  probeAcpLaunch: {
    experimental_description:
      "Probe an ACP launch spec with a real JSON-RPC initialize handshake on the host.",
    input: z.object({
      command: z.string(),
      args: z.array(z.string()),
      env: z.record(z.string(), z.string()),
      cwd: z.string().optional(),
      timeoutMs: z.number().int().min(1000).max(30000).optional(),
    }),
    output: probeResultSchema,
  },
});

export const profileInputSchema = z.object({
  id: acpProfileSchema.shape.id,
  displayName: z.string().min(1).max(80),
  agent: agentKindSchema,
  preset: presetKindSchema.optional(),
  enabled: z.boolean().optional(),
  command: z.string().optional(),
  dialect: acpDialectIdSchema.optional(),
  strip: stripConfigSchema.partial().optional(),
  instance: instanceConfigSchema.partial().optional(),
  guardrails: guardrailsConfigSchema.partial().optional(),
  allowedTools: z.array(z.string()).optional(),
  allowedMcpServers: z.array(z.string()).optional(),
  extraArgs: z.array(z.string()).optional(),
  extraEnv: z.record(z.string(), z.string()).optional(),
  description: z.string().optional(),
});
export type ProfileInput = z.infer<typeof profileInputSchema>;

export const profileUpdateInputSchema = profileInputSchema
  .omit({ id: true })
  .partial()
  .extend({
    id: acpProfileSchema.shape.id,
    guardrails: guardrailsConfigSchema
      .partial()
      .extend({
        /** `null` removes the cap; omitting it keeps the saved one. */
        maxCostUsd: z.number().positive().nullable().optional(),
      })
      .optional(),
  });
export type ProfileUpdateInput = z.infer<typeof profileUpdateInputSchema>;

/** Marks reads that list profiles; the server invalidates it on every profile write. */
export const PROFILES_TAG = "profiles";

export const acpProfilesRpcContract = defineRpcContract({
  getState: {
    tags: () => [PROFILES_TAG],
    input: z.object({}),
    output: z.object({
      pilotPluginDetected: z.boolean(),
      profiles: z.array(profileWithPreviewSchema),
      hostId: z.string().nullable(),
    }),
  },
  detectHost: {
    input: z.object({}),
    output: z.object({
      homeDir: z.string(),
      agents: z.array(detectedBinarySchema),
    }),
  },
  createProfile: {
    input: profileInputSchema,
    output: profileWithPreviewSchema,
  },
  updateProfile: {
    input: profileUpdateInputSchema,
    output: profileWithPreviewSchema,
  },
  toggleProfile: {
    input: z.object({
      id: acpProfileSchema.shape.id,
      enabled: z.boolean(),
    }),
    output: profileWithPreviewSchema,
  },
  deleteProfile: {
    input: z.object({
      id: acpProfileSchema.shape.id,
    }),
    output: z.object({
      id: z.string(),
      deleted: z.boolean(),
    }),
  },
  probeProfile: {
    input: z.object({
      id: acpProfileSchema.shape.id,
      timeoutMs: z.number().int().min(1000).max(30000).optional(),
    }),
    output: probeResultSchema,
  },
  previewConfig: {
    input: profileInputSchema,
    output: compiledPreviewSchema,
  },
});
