import {
  PluginCliError,
  cliCommand,
  defineCli,
  type BbPluginApi,
  type PluginProviderDeclaration,
} from "@get-bb/plugin-sdk";
import { compileProfileToAcpSpec } from "./src/adapters.js";
import { AGENT_CATALOG, presetStripDefaults } from "./src/catalog.js";
import {
  acpProfileSchema,
  acpProfilesRpcContract,
  agentKindSchema,
  hostContract,
  presetKindSchema,
  PROFILES_TAG,
  type AcpProfile,
  type AgentKind,
  type PresetKind,
  type ProfileInput,
  type ProfileUpdateInput,
  type ProfileWithPreview,
} from "./src/schema.js";

const PROFILES_KV_KEY = "acp-profiles-v1";

export { acpProfilesRpcContract };

export default async function plugin(bb: BbPluginApi) {
  const hostClient = bb.hosts.experimental_client({ contract: hostContract });

  const registrations = new Map<string, { dispose(): void }>();
  const registrationErrors = new Map<string, string>();
  let cachedHomeDir: string | undefined;

  async function readProfiles(): Promise<AcpProfile[]> {
    const raw = await bb.storage.kv.get<unknown>(PROFILES_KV_KEY);
    if (!Array.isArray(raw)) return [];
    const parsed: AcpProfile[] = [];
    for (const item of raw) {
      const res = acpProfileSchema.safeParse(item);
      if (res.success) {
        parsed.push(res.data);
      }
    }
    return parsed;
  }

  async function writeProfiles(profiles: AcpProfile[]): Promise<void> {
    await bb.storage.kv.set(PROFILES_KV_KEY, profiles);
  }

  /** Save a created or changed profile, re-register its provider, and refresh open views. */
  async function commitProfile(profiles: AcpProfile[], changed: AcpProfile): Promise<void> {
    await writeProfiles(profiles);
    syncProfileRegistration(changed);
    bb.rpc.experimental_invalidate([PROFILES_TAG]);
  }

  async function commitDeletion(remaining: AcpProfile[], id: string): Promise<void> {
    unregisterProfile(id);
    await writeProfiles(remaining);
    bb.rpc.experimental_invalidate([PROFILES_TAG]);
  }

  async function resolvePrimaryHostId(): Promise<string | null> {
    try {
      const hosts = await bb.sdk.hosts.list();
      if (hosts.length === 0) return null;
      const connectedPersistent = hosts.find(
        (h) => h.status === "connected" && h.type === "persistent",
      );
      if (connectedPersistent) return connectedPersistent.id;
      const connected = hosts.find((h) => h.status === "connected");
      if (connected) return connected.id;
      return hosts[0]?.id ?? null;
    } catch {
      return null;
    }
  }

  async function isPilotPluginRunning(): Promise<boolean> {
    try {
      const result = await bb.sdk.plugins.list();
      const plugins = Array.isArray(result)
        ? result
        : ((result as { plugins?: Array<{ id: string; status?: string; enabled?: boolean }> }).plugins ?? []);
      return plugins.some(
        (p) => p.id === "bb-pilot" && (p.status === "running" || p.enabled === true),
      );
    } catch {
      return false;
    }
  }

  function buildProviderDeclaration(profile: AcpProfile): PluginProviderDeclaration {
    const meta = AGENT_CATALOG[profile.agent];
    const compiled = compileProfileToAcpSpec(profile, { homeDir: cachedHomeDir });

    const declaration: PluginProviderDeclaration = {
      id: profile.id,
      displayName: profile.displayName,
      family: "acp-profiles",
      icon: `./icons/${profile.agent}.svg`,
      experimental_bridgeOptions: {
        acpLaunchSpec: compiled.launchSpec,
        acpDialect: compiled.dialect,
      },
      capabilities: {
        supportsServiceTier: false,
        supportsNativeUserQuestion: false,
        fork: "tip",
        supportsManualCompaction: meta.supportsManualCompaction,
        supportsThreadArchive: false,
        supportsThreadRename: false,
        permissionModes: ["accept-edits", "full"],
        reasoningLevels: ["low", "medium", "high"],
      },
      composerActions: [],
      strings: {
        signInHint: meta.signInHint,
        expiredHint: `Session credentials expired. ${meta.signInHint}`,
        installUrl: meta.installUrl,
      },
      ...(profile.strip.nativeSkills
        ? { experimental_nativeSkillRoots: { user: [], project: [] } }
        : {}),
    };

    return declaration;
  }

  function unregisterProfile(id: string): void {
    const existing = registrations.get(id);
    if (existing) {
      try {
        existing.dispose();
      } catch (err) {
        bb.log.warn(`Failed disposing provider ${id}: ${String(err)}`);
      }
      registrations.delete(id);
    }
    registrationErrors.delete(id);
  }

  function syncProfileRegistration(profile: AcpProfile): void {
    unregisterProfile(profile.id);
    if (!profile.enabled) return;

    try {
      const handle = bb.providers.register(buildProviderDeclaration(profile));
      registrations.set(profile.id, handle);
      registrationErrors.delete(profile.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      registrationErrors.set(profile.id, msg);
      bb.log.warn(`Could not register ACP profile "${profile.id}": ${msg}`);
    }
  }

  function enrichProfile(profile: AcpProfile): ProfileWithPreview {
    const compiled = compileProfileToAcpSpec(profile, { homeDir: cachedHomeDir });
    // Strip explicit undefined keys from parsed Zod objects before crossing BB's strict JSON RPC boundary.
    return JSON.parse(
      JSON.stringify({
        ...profile,
        registered: registrations.has(profile.id),
        registrationError: registrationErrors.get(profile.id) ?? null,
        preview: compiled.preview,
      }),
    ) as ProfileWithPreview;
  }

  function buildNewProfile(input: ProfileInput): AcpProfile {
    const now = Date.now();
    const preset: PresetKind = input.preset ?? "clean-worker";
    const baseStrip = presetStripDefaults(preset);
    return acpProfileSchema.parse({
      id: input.id,
      displayName: input.displayName.trim(),
      agent: input.agent,
      preset,
      enabled: input.enabled ?? true,
      command: input.command?.trim() || undefined,
      dialect: input.dialect,
      strip: { ...baseStrip, ...(input.strip ?? {}) },
      instance: {
        mode: input.instance?.mode ?? "default",
        profileName: input.instance?.profileName?.trim() || undefined,
        dir: input.instance?.dir?.trim() || undefined,
      },
      guardrails: {
        processPerSession: input.guardrails?.processPerSession ?? true,
        maxCostUsd: input.guardrails?.maxCostUsd,
        maxTime: input.guardrails?.maxTime?.trim() || undefined,
        devinAgentType: input.guardrails?.devinAgentType,
      },
      allowedTools: input.allowedTools,
      allowedMcpServers: input.allowedMcpServers,
      extraArgs: input.extraArgs ?? [],
      extraEnv: input.extraEnv ?? {},
      description: input.description?.trim() ?? "",
      createdAt: now,
      updatedAt: now,
    });
  }

  async function detectHostEnvironment() {
    const hostId = await resolvePrimaryHostId();
    if (!hostId) {
      throw new Error("No connected host daemon found.");
    }
    const result = await hostClient.call("detectEnvironment", {}, { hostId });
    cachedHomeDir = result.homeDir;
    return result;
  }

  // Warm host homeDir best-effort and register all saved enabled profiles at startup.
  const startupProfiles = await readProfiles();
  for (const profile of startupProfiles) {
    syncProfileRegistration(profile);
  }

  // Register RPC contract for app.tsx and external automation.
  bb.rpc.register(acpProfilesRpcContract, {
    async getState() {
      const [profiles, pilotPluginDetected, hostId] = await Promise.all([
        readProfiles(),
        isPilotPluginRunning(),
        resolvePrimaryHostId(),
      ]);
      return {
        pilotPluginDetected,
        profiles: profiles.map(enrichProfile),
        hostId,
      };
    },

    async detectHost() {
      return detectHostEnvironment();
    },

    async createProfile(input) {
      const profiles = await readProfiles();
      if (profiles.some((p) => p.id === input.id)) {
        throw new Error(`Profile "${input.id}" already exists.`);
      }
      const next = buildNewProfile(input);
      profiles.push(next);
      await commitProfile(profiles, next);
      return enrichProfile(next);
    },

    async updateProfile(input: ProfileUpdateInput) {
      const profiles = await readProfiles();
      const idx = profiles.findIndex((p) => p.id === input.id);
      if (idx === -1) {
        throw new Error(`Profile "${input.id}" not found.`);
      }
      const prev = profiles[idx]!;
      const preset = input.preset ?? prev.preset;
      const merged = acpProfileSchema.parse({
        ...prev,
        displayName: input.displayName?.trim() ?? prev.displayName,
        agent: input.agent ?? prev.agent,
        preset,
        enabled: input.enabled ?? prev.enabled,
        command:
          input.command !== undefined
            ? input.command.trim() || undefined
            : prev.command,
        dialect: input.dialect !== undefined ? input.dialect : prev.dialect,
        strip: input.strip ? { ...prev.strip, ...input.strip } : prev.strip,
        instance: input.instance
          ? {
              mode: input.instance.mode ?? prev.instance.mode,
              profileName:
                input.instance.profileName !== undefined
                  ? input.instance.profileName.trim() || undefined
                  : prev.instance.profileName,
              dir:
                input.instance.dir !== undefined
                  ? input.instance.dir.trim() || undefined
                  : prev.instance.dir,
            }
          : prev.instance,
        guardrails: input.guardrails
          ? {
              processPerSession:
                input.guardrails.processPerSession ?? prev.guardrails.processPerSession,
              maxCostUsd:
                input.guardrails.maxCostUsd !== undefined
                  ? (input.guardrails.maxCostUsd ?? undefined)
                  : prev.guardrails.maxCostUsd,
              maxTime:
                input.guardrails.maxTime !== undefined
                  ? input.guardrails.maxTime.trim() || undefined
                  : prev.guardrails.maxTime,
              devinAgentType:
                input.guardrails.devinAgentType !== undefined
                  ? input.guardrails.devinAgentType
                  : prev.guardrails.devinAgentType,
            }
          : prev.guardrails,
        allowedTools:
          input.allowedTools !== undefined ? input.allowedTools : prev.allowedTools,
        allowedMcpServers:
          input.allowedMcpServers !== undefined
            ? input.allowedMcpServers
            : prev.allowedMcpServers,
        extraArgs: input.extraArgs !== undefined ? input.extraArgs : prev.extraArgs,
        extraEnv: input.extraEnv !== undefined ? input.extraEnv : prev.extraEnv,
        description:
          input.description !== undefined
            ? input.description.trim()
            : prev.description,
        updatedAt: Date.now(),
      });

      profiles[idx] = merged;
      await commitProfile(profiles, merged);
      return enrichProfile(merged);
    },

    async toggleProfile({ id, enabled }) {
      const profiles = await readProfiles();
      const idx = profiles.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new Error(`Profile "${id}" not found.`);
      }
      const updated: AcpProfile = {
        ...profiles[idx]!,
        enabled,
        updatedAt: Date.now(),
      };
      profiles[idx] = updated;
      await commitProfile(profiles, updated);
      return enrichProfile(updated);
    },

    async deleteProfile({ id }) {
      const profiles = await readProfiles();
      const next = profiles.filter((p) => p.id !== id);
      if (next.length === profiles.length) {
        throw new Error(`Profile "${id}" not found.`);
      }
      await commitDeletion(next, id);
      return { id, deleted: true };
    },

    async probeProfile({ id, timeoutMs }) {
      const profiles = await readProfiles();
      const profile = profiles.find((p) => p.id === id);
      if (!profile) {
        throw new Error(`Profile "${id}" not found.`);
      }
      const hostId = await resolvePrimaryHostId();
      if (!hostId) {
        throw new Error("No connected host daemon found.");
      }
      const compiled = compileProfileToAcpSpec(profile, { homeDir: cachedHomeDir });
      return hostClient.call(
        "probeAcpLaunch",
        {
          command: compiled.launchSpec.command,
          args: compiled.launchSpec.args,
          env: compiled.launchSpec.env,
          timeoutMs,
        },
        { hostId, timeoutMs: (timeoutMs ?? 12_000) + 5_000 },
      );
    },

    async previewConfig(input) {
      const temp = buildNewProfile(input);
      return compileProfileToAcpSpec(temp, { homeDir: cachedHomeDir }).preview;
    },
  });

  // Register `bb acp-profile` CLI commands.
  bb.cli.register(
    defineCli({
      name: "acp-profile",
      summary: "Manage lean, BB-flavored ACP agent profiles",
      description:
        "Create, toggle, probe, and manage stripped local ACP agent profiles (Clean Worker, Pilot, Multi-Instance) using official CLI flags and env overlays.",
      commands: {
        list: cliCommand({
          summary: "List configured ACP profiles",
          options: {
            json: { type: "boolean", description: "Emit machine-readable JSON" },
          },
          async run({ options }) {
            const profiles = (await readProfiles()).map(enrichProfile);
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(profiles, null, 2)}\n` };
            }
            if (profiles.length === 0) {
              return {
                exitCode: 0,
                stdout:
                  'No ACP profiles configured yet. Run `bb acp-profile create <id> --agent omp --name "OMP Worker"` or open ACP Profiles in bb.\n',
              };
            }
            const lines = profiles.map((p) => {
              const state = p.enabled
                ? p.registered
                  ? "active"
                  : `error: ${p.registrationError}`
                : "disabled";
              const inst =
                p.instance.mode === "isolated"
                  ? ` [isolated: ${p.instance.profileName ?? p.instance.dir ?? "custom"}]`
                  : "";
              return `${p.id}  [${state}]  ${p.displayName}  (${p.agent}/${p.preset})${inst}\n  ${p.preview.shellLine}`;
            });
            return { exitCode: 0, stdout: `${lines.join("\n")}\n` };
          },
        }),

        detect: cliCommand({
          summary: "Detect installed ACP CLIs and discovered instance directories on the host",
          options: {
            json: { type: "boolean", description: "Emit machine-readable JSON" },
          },
          async run({ options }) {
            const res = await detectHostEnvironment();
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(res, null, 2)}\n` };
            }
            const lines = res.agents
              .filter((a) => a.agent !== "custom")
              .map((a) => {
                const status = a.available ? `installed (${a.resolvedPath})` : "not found";
                const dirs =
                  a.discoveredInstanceDirs.length > 0
                    ? `\n    accounts/instances: ${a.discoveredInstanceDirs.join(", ")}`
                    : "";
                return `${a.agent.padEnd(10)} ${status}  [dialect=${a.dialect}]${dirs}`;
              });
            return { exitCode: 0, stdout: `${lines.join("\n")}\n` };
          },
        }),

        create: cliCommand({
          summary: "Create and register a new ACP profile",
          positionals: [
            {
              name: "id",
              required: true,
              description: "Stable provider id (lowercase letters, digits, hyphens)",
            },
          ] as const,
          options: {
            agent: {
              type: "string",
              required: true,
              description: "Agent kind: omp, opencode, agy, devin, pi, claude, codex, custom",
            },
            name: {
              type: "string",
              description: "Display name shown in bb provider picker",
            },
            preset: {
              type: "string",
              description: "Preset: clean-worker (default), pilot, custom",
            },
            command: {
              type: "string",
              description: "Override executable path or command",
            },
            profile: {
              type: "string",
              description: "Isolated named profile (omp --profile <name>)",
            },
            "instance-dir": {
              type: "string",
              description: "Isolated account/state dir (e.g. ~/.bb/agy-accounts/agy-2)",
            },
            tools: {
              type: "string",
              description: "Comma-separated tool allowlist (e.g. for omp --tools)",
            },
            "max-cost": {
              type: "string",
              description: "Optional USD spend cap (omp --max-cost, e.g. 5)",
            },
            "max-time": {
              type: "string",
              description: "Optional duration cap (omp --max-time, e.g. 20m)",
            },
            "keep-context-files": {
              type: "boolean",
              description: "Keep AGENTS.md / CLAUDE.md enabled",
            },
            "strip-context-files": {
              type: "boolean",
              description: "Disable AGENTS.md / CLAUDE.md discovery",
            },
            json: { type: "boolean", description: "Emit machine-readable JSON" },
          },
          async run({ positionals, options }) {
            const id = String(positionals.id ?? "").trim();
            const agentParsed = agentKindSchema.safeParse(options.agent);
            if (!agentParsed.success) {
              throw new PluginCliError(
                `Invalid --agent "${String(options.agent)}". Choose one of: omp, opencode, agy, devin, pi, claude, codex, custom.`,
              );
            }
            const agent: AgentKind = agentParsed.data;
            const presetParsed = presetKindSchema.safeParse(options.preset ?? "clean-worker");
            if (!presetParsed.success) {
              throw new PluginCliError(
                `Invalid --preset "${String(options.preset)}". Choose: clean-worker, pilot, custom.`,
              );
            }
            const preset: PresetKind = presetParsed.data;

            const profiles = await readProfiles();
            if (profiles.some((p) => p.id === id)) {
              throw new PluginCliError(`Profile "${id}" already exists.`);
            }

            const isolatedDir = options["instance-dir"]?.trim();
            const profileName = options.profile?.trim();
            const isIsolated = Boolean(isolatedDir || profileName);
            const displayName =
              options.name?.trim() ||
              `${AGENT_CATALOG[agent].label} (${preset === "pilot" ? "Pilot" : "Clean"})`;

            const tools = options.tools
              ? options.tools
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean)
              : undefined;

            const parsedCost = options["max-cost"] ? Number(options["max-cost"]) : undefined;
            if (parsedCost !== undefined && (!Number.isFinite(parsedCost) || parsedCost <= 0)) {
              throw new PluginCliError(`Invalid --max-cost "${options["max-cost"]}".`);
            }

            const created = buildNewProfile({
              id,
              displayName,
              agent,
              preset,
              command: options.command,
              strip: options["strip-context-files"]
                ? { nativeContextFiles: true }
                : options["keep-context-files"]
                  ? { nativeContextFiles: false }
                  : undefined,
              instance: isIsolated
                ? {
                    mode: "isolated",
                    profileName,
                    dir: isolatedDir,
                  }
                : undefined,
              guardrails: {
                maxCostUsd: parsedCost,
                maxTime: options["max-time"],
              },
              allowedTools: tools,
            });

            profiles.push(created);
            await commitProfile(profiles, created);
            const enriched = enrichProfile(created);

            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(enriched, null, 2)}\n` };
            }
            const lines = [
              `Created & registered profile "${enriched.id}" (${enriched.displayName})`,
              `  launch: ${enriched.preview.shellLine}`,
              enriched.registrationError
                ? `  warning: ${enriched.registrationError}`
                : "  status: active in bb provider picker",
            ];
            return { exitCode: 0, stdout: `${lines.join("\n")}\n` };
          },
        }),

        enable: cliCommand({
          summary: "Enable an ACP profile in bb's provider picker",
          positionals: [{ name: "id", required: true, description: "Profile ID" }] as const,
          async run({ positionals }) {
            const id = String(positionals.id ?? "").trim();
            const profiles = await readProfiles();
            const idx = profiles.findIndex((p) => p.id === id);
            if (idx === -1) throw new PluginCliError(`Profile "${id}" not found.`);
            profiles[idx] = { ...profiles[idx]!, enabled: true, updatedAt: Date.now() };
            await commitProfile(profiles, profiles[idx]!);
            return { exitCode: 0, stdout: `Enabled "${id}".\n` };
          },
        }),

        disable: cliCommand({
          summary: "Disable an ACP profile (removes from provider picker, keeps config)",
          positionals: [{ name: "id", required: true, description: "Profile ID" }] as const,
          async run({ positionals }) {
            const id = String(positionals.id ?? "").trim();
            const profiles = await readProfiles();
            const idx = profiles.findIndex((p) => p.id === id);
            if (idx === -1) throw new PluginCliError(`Profile "${id}" not found.`);
            profiles[idx] = { ...profiles[idx]!, enabled: false, updatedAt: Date.now() };
            await commitProfile(profiles, profiles[idx]!);
            return { exitCode: 0, stdout: `Disabled "${id}".\n` };
          },
        }),

        delete: cliCommand({
          summary: "Delete an ACP profile",
          positionals: [{ name: "id", required: true, description: "Profile ID" }] as const,
          async run({ positionals }) {
            const id = String(positionals.id ?? "").trim();
            const profiles = await readProfiles();
            const next = profiles.filter((p) => p.id !== id);
            if (next.length === profiles.length) {
              throw new PluginCliError(`Profile "${id}" not found.`);
            }
            await commitDeletion(next, id);
            return { exitCode: 0, stdout: `Deleted "${id}".\n` };
          },
        }),

        probe: cliCommand({
          summary: "Run a live ACP initialize handshake against a profile",
          positionals: [{ name: "id", required: true, description: "Profile ID" }] as const,
          options: {
            timeout: {
              type: "integer",
              min: 1000,
              max: 30000,
              description: "Timeout in milliseconds (default 12000)",
            },
            json: { type: "boolean", description: "Emit machine-readable JSON" },
          },
          async run({ positionals, options }) {
            const id = String(positionals.id ?? "").trim();
            const profiles = await readProfiles();
            const profile = profiles.find((p) => p.id === id);
            if (!profile) throw new PluginCliError(`Profile "${id}" not found.`);
            const hostId = await resolvePrimaryHostId();
            if (!hostId) throw new PluginCliError("No connected host daemon found.");
            const compiled = compileProfileToAcpSpec(profile, { homeDir: cachedHomeDir });
            const timeoutMs =
              typeof options.timeout === "number" ? options.timeout : 12_000;
            const res = await hostClient.call(
              "probeAcpLaunch",
              {
                command: compiled.launchSpec.command,
                args: compiled.launchSpec.args,
                env: compiled.launchSpec.env,
                timeoutMs,
              },
              { hostId, timeoutMs: timeoutMs + 5_000 },
            );
            if (options.json) {
              return { exitCode: 0, stdout: `${JSON.stringify(res, null, 2)}\n` };
            }
            if (res.reachable) {
              return {
                exitCode: 0,
                stdout: `OK  ${id}  reachable in ${res.durationMs}ms (fork=${String(res.fork ?? false)})\n`,
              };
            }
            throw new PluginCliError(
              `FAILED  ${id}  (${res.durationMs}ms): ${res.reason ?? "unreachable"}`,
            );
          },
        }),
      },
    }),
  );
}
