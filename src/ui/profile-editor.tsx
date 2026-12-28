import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  experimental_Icon as Icon,
  experimental_copyToClipboard as copyToClipboard,
  useRpc,
} from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { AGENT_CATALOG, presetStripDefaults } from "../catalog.js";
import type {
  AcpDialectId,
  AgentKind,
  CompiledPreview,
  DetectedBinary,
  DevinAgentType,
  PresetKind,
  ProfileInput,
  ProfileWithPreview,
  StripConfig,
  acpProfilesRpcContract,
} from "../schema.js";
import {
  AgentMark,
  Button,
  Field,
  IconButton,
  Section,
  Segmented,
  Select,
  StatusPill,
  Switch,
  TextInput,
  ToggleField,
  cx,
} from "./controls.js";
import { uniqueId } from "./create-profile.js";
import {
  draftToInput,
  toDraft,
  validateDraft,
  type DraftErrors,
  type EnvRow,
  type ProfileDraft,
} from "./draft.js";
import {
  drafts,
  errorMessage,
  presetLabel,
  probes,
  profileStatus,
  shortenHome,
  useHostClis,
  usePanelNavigate,
  useProbe,
  useProfiles,
  useStored,
  type Probe,
} from "./state.js";

const STRIPS: ReadonlyArray<{ key: keyof StripConfig; label: string; description: string }> = [
  {
    key: "nativeSkills",
    label: "Skip local skills",
    description: "Starts without the CLI's own skills, so only bb's are available.",
  },
  {
    key: "nativeMemory",
    label: "Turn off local memory",
    description: "Stops the CLI keeping its own memory alongside bb's.",
  },
  {
    key: "nativeSubagents",
    label: "Turn off internal subagents",
    description: "Keeps delegated work in bb threads, where you can see it.",
  },
  {
    key: "nativeMcp",
    label: "Skip local MCP servers",
    description: "Ignores MCP servers set up in the CLI. bb's MCP servers still work.",
  },
  {
    key: "nativeContextFiles",
    label: "Skip project instructions",
    description: "Doesn't load AGENTS.md or CLAUDE.md automatically.",
  },
  {
    key: "nativeExtensions",
    label: "Skip extensions",
    description: "Starts without the CLI's plugins and customizations.",
  },
  {
    key: "nativeRules",
    label: "Skip local rules",
    description: "Ignores rule files the CLI would normally find.",
  },
  {
    key: "nativeLsp",
    label: "Turn off language servers",
    description: "Starts faster, but the agent gets no code diagnostics.",
  },
  {
    key: "telemetry",
    label: "Turn off telemetry",
    description: "Stops usage reporting to the CLI's vendor.",
  },
];

const SKILLS_HIDDEN_ONLY =
  "Hides the CLI's own skills from bb's composer. The CLI can still load them.";

/** What compileProfileToAcpSpec emits for each switch. */
const STRIP_MECHANISMS: Partial<Record<AgentKind, Partial<Record<keyof StripConfig, string>>>> = {
  omp: {
    nativeSkills: "--no-skills",
    nativeMemory: "--tools",
    nativeSubagents: "--tools",
    nativeMcp: "--only-mcp",
    nativeContextFiles: "--no-context-files",
    nativeExtensions: "--no-extensions",
    nativeRules: "--no-rules",
    nativeLsp: "--no-lsp",
  },
  opencode: {
    nativeSubagents: "OPENCODE_CONFIG_CONTENT permission.task",
    nativeMcp: "OPENCODE_CONFIG_CONTENT mcp",
    nativeContextFiles: "OPENCODE_CONFIG_CONTENT instructions",
  },
  agy: {
    nativeSkills: "--include-default-customizations=false",
    nativeExtensions: "--include-default-customizations=false",
    nativeRules: "--include-default-customizations=false",
    telemetry: "--disable-telemetry",
  },
  claude: {
    nativeMemory: "CLAUDE_CODE_DISABLE_AUTO_MEMORY",
    telemetry: "DISABLE_TELEMETRY",
  },
};

export function ProfileEditor({
  profile,
  profiles,
  pilotPluginDetected,
}: {
  profile: ProfileWithPreview;
  profiles: ProfileWithPreview[];
  pilotPluginDetected: boolean;
}) {
  const { id, agent } = profile;
  const meta = AGENT_CATALOG[agent];
  const { supportsFlags } = meta;

  const rpc = useRpc<typeof acpProfilesRpcContract>();
  const { refetch } = useProfiles();
  const hostClis = useHostClis();
  const host = hostClis.data?.agents.find((item) => item.agent === agent);
  const navigate = usePanelNavigate();

  const saved = useMemo(() => toDraft(profile), [profile]);
  const storedDraft = useStored(drafts, id);
  const dirty = storedDraft !== undefined;
  const draft = storedDraft ?? saved;
  const errors = validateDraft(draft, agent);
  const errorCount = Object.keys(errors).length;
  const input = dirty && errorCount === 0 ? draftToInput(id, agent, draft) : null;

  const preview = useCommandPreview(profile.preview, input, dirty);
  const probe = useProbe(profile);
  const status = profileStatus(profile, host, probe);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const update = (patch: Partial<ProfileDraft>) => {
    const next = { ...draft, ...patch };
    drafts.set(id, JSON.stringify(next) === JSON.stringify(saved) ? undefined : next);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const save = async (): Promise<ProfileWithPreview> => {
    if (!input) return profile;
    const updated = await rpc.call("updateProfile", {
      ...input,
      guardrails: {
        ...input.guardrails,
        maxCostUsd: input.guardrails?.maxCostUsd ?? null,
      },
    });
    await refetch();
    // Keep anything typed while the save was in flight.
    if (drafts.get(id) === storedDraft) drafts.set(id, undefined);
    return updated;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!input || busy) return;
    void run(async () => {
      const updated = await save();
      toast.success(`Saved ${updated.displayName}`);
    });
  };

  const runProbe = () =>
    run(async () => {
      const target = await save();
      probes.set(id, { state: "running" });
      try {
        const result = await rpc.call("probeProfile", { id });
        probes.set(id, { state: "done", launch: target.preview.shellLine, result });
      } catch (error) {
        probes.set(id, undefined);
        throw error;
      }
    });

  const setEnabled = (enabled: boolean) =>
    run(async () => {
      await rpc.call("toggleProfile", { id, enabled });
      await refetch();
    });

  const duplicate = () =>
    run(async () => {
      const copy = await rpc.call("createProfile", {
        ...draftToInput(uniqueId(`${id.slice(0, 59)}-copy`, profiles), agent, {
          ...saved,
          displayName: `${profile.displayName.slice(0, 75)} copy`,
        }),
        enabled: profile.enabled,
      });
      await refetch();
      toast.success(`Created ${copy.displayName}`);
      navigate(copy.id);
    });

  const remove = () =>
    run(async () => {
      await rpc.call("deleteProfile", { id });
      drafts.set(id, undefined);
      probes.set(id, undefined);
      const next = profiles.find((item) => item.id !== id);
      if (next) navigate(next.id, { replace: true });
      await refetch();
      if (!next) navigate("", { replace: true });
      toast.success(`Deleted ${profile.displayName}`);
    });

  const strips = STRIPS.filter((item) => supportsFlags[item.key]);
  const presets: PresetKind[] =
    pilotPluginDetected || draft.preset === "pilot"
      ? ["clean-worker", "pilot", "custom"]
      : ["clean-worker", "custom"];
  const probing = probe?.state === "running";

  return (
    <>
      <form
        onSubmit={submit}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          }
        }}
      >
        <header className="sticky top-0 z-10 border-b border-border bg-background">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
            <div className="flex min-w-0 flex-1 basis-64 items-center gap-3">
              <AgentMark agent={agent} className="size-9 rounded-lg text-xs" />
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="truncate text-base font-semibold text-foreground">
                    {profile.displayName}
                  </h1>
                  <StatusPill {...status} />
                </div>
                <p className="truncate text-xs text-subtle-foreground">
                  {meta.label} · {presetLabel(profile.preset)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="mr-1.5 flex h-8 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <Switch
                  aria-label="Enabled in bb's provider picker"
                  title="Show this profile in bb's provider picker"
                  checked={profile.enabled}
                  disabled={busy}
                  onChange={(enabled) => void setEnabled(enabled)}
                />
                Enabled
              </label>
              <IconButton
                icon="Trash2"
                label="Delete profile"
                disabled={busy}
                onClick={() => setConfirmingDelete(true)}
              />
              <Button
                variant="ghost"
                disabled={busy}
                title={dirty ? "Copies the last saved version" : undefined}
                onClick={() => void duplicate()}
              >
                Duplicate
              </Button>
              <Button
                disabled={busy || probing || (dirty && !input)}
                onClick={() => void runProbe()}
              >
                {probing ? "Probing…" : dirty ? "Save and Probe" : "Probe"}
              </Button>
              <Button type="submit" variant="primary" disabled={busy || !input}>
                Save
              </Button>
            </div>
          </div>
          {dirty ? (
            <div className="border-t border-border bg-surface-recessed">
              <div className="mx-auto flex max-w-3xl items-center gap-2 px-6 py-1 text-xs text-muted-foreground">
                <span role="status" className="flex-1">
                  {errorCount > 0
                    ? `Fix ${errorCount === 1 ? "1 field" : `${errorCount} fields`} to save your changes.`
                    : "You have unsaved changes."}
                </span>
                <Button
                  variant="ghost"
                  className="h-7 px-2"
                  disabled={busy}
                  onClick={() => drafts.set(id, undefined)}
                >
                  Discard
                </Button>
              </div>
            </div>
          ) : null}
        </header>

        <div className="mx-auto max-w-3xl space-y-10 px-6 pt-6 pb-16">
          <div className="space-y-3">
            <CommandBar preview={preview} unsaved={dirty} />
            {profile.registrationError ? (
              <Notice tone="error" title="bb couldn't register this profile">
                {profile.registrationError}
              </Notice>
            ) : null}
            {status.label === "Binary missing" ? (
              <Notice tone="warning" title={`${meta.shortLabel} wasn't found on this host`}>
                <InstallLink agent={agent} />, or set its path under Advanced.
              </Notice>
            ) : null}
            {status.label === "Command missing" ? (
              <Notice tone="warning" title="This profile has no command">
                Enter the executable that starts your agent below.
              </Notice>
            ) : null}
            <ProbeResultNotice agent={agent} probe={probe} />
          </div>

          <Section
            title="Profile"
            description="You choose the model and reasoning level per thread, in bb's composer."
          >
            <Field label="Name" description="Shown in bb's provider picker." error={errors.displayName}>
              {(control) => (
                <TextInput
                  {...control}
                  value={draft.displayName}
                  onChange={(event) => update({ displayName: event.target.value })}
                />
              )}
            </Field>
            <Field
              group
              label="Harness"
              description="To use a different one, create a new profile."
            >
              {() => (
                <div className="flex min-h-8 min-w-0 flex-col justify-center">
                  <span className="text-sm text-foreground">{meta.label}</span>
                  <span className="truncate font-mono text-xs text-subtle-foreground">
                    {host?.resolvedPath
                      ? shortenHome(host.resolvedPath)
                      : meta.nativeAcp
                        ? meta.defaultCommand
                        : "Runs through npx"}
                  </span>
                </div>
              )}
            </Field>
            {agent === "custom" ? (
              <>
                <CommandField draft={draft} update={update} placeholder="/path/to/my-acp" />
                <Field label="ACP dialect" description="How bb interprets this agent's messages.">
                  {(control) => (
                    <Select
                      {...control}
                      value={draft.dialect}
                      onChange={(event) => update({ dialect: event.target.value as AcpDialectId })}
                    >
                      <option value="acp">Generic ACP</option>
                      <option value="omp">OMP</option>
                      <option value="opencode">OpenCode</option>
                      <option value="antigravity">Antigravity</option>
                      <option value="grok">Grok</option>
                      <option value="fx">FX</option>
                    </Select>
                  )}
                </Field>
              </>
            ) : null}
            {supportsFlags.devinAgentType ? (
              <Field label="Agent type" description="Limits what Devin can do in this profile.">
                {(control) => (
                  <Select
                    {...control}
                    value={draft.devinAgentType}
                    onChange={(event) =>
                      update({ devinAgentType: event.target.value as DevinAgentType })
                    }
                  >
                    <option value="default">Default: full coding</option>
                    <option value="review">Review: read-only with shell</option>
                    <option value="codemap">Codemap: read-only</option>
                    <option value="summarizer">Summarizer: no tools</option>
                  </Select>
                )}
              </Field>
            ) : null}
            <Field group label="Provider ID" description="Use it with bb thread spawn --provider.">
              {() => (
                <div className="flex h-8 items-center gap-1">
                  <code className="truncate font-mono text-xs text-foreground">{id}</code>
                  <CopyButton text={id} label="Copy provider ID" />
                </div>
              )}
            </Field>
            <Field label="Note" description="Only shown here.">
              {(control) => (
                <TextInput
                  {...control}
                  value={draft.description}
                  placeholder="What this profile is for"
                  onChange={(event) => update({ description: event.target.value })}
                />
              )}
            </Field>
          </Section>

          <Section
            title="Handled by bb"
            description={
              agent === "agy"
                ? "Switch on what the CLI should leave to bb. Antigravity has one flag for skills, extensions and rules, so switching on any of them skips all three."
                : "Switch on what the CLI should leave to bb."
            }
          >
            <Field group label="Preset" description="Changing a switch below makes this Custom.">
              {() => (
                <Segmented
                  label="Preset"
                  value={draft.preset}
                  options={presets.map((value) => ({ value, label: presetLabel(value) }))}
                  onChange={(preset) =>
                    update(
                      preset === "custom"
                        ? { preset }
                        : { preset, strip: presetStripDefaults(preset) },
                    )
                  }
                />
              )}
            </Field>
            {strips.map((item) => {
              const mechanism = STRIP_MECHANISMS[agent]?.[item.key];
              return (
                <ToggleField
                  key={item.key}
                  label={item.label}
                  description={
                    item.key === "nativeSkills" && !mechanism
                      ? SKILLS_HIDDEN_ONLY
                      : item.description
                  }
                  mechanism={mechanism}
                  checked={draft.strip[item.key]}
                  onChange={(checked) =>
                    update({ preset: "custom", strip: { ...draft.strip, [item.key]: checked } })
                  }
                />
              );
            })}
          </Section>

          {supportsFlags.isolatedDir || supportsFlags.processPerSession ? (
            <Section title="Isolation">
              {supportsFlags.isolatedDir ? (
                <AccountFields
                  agent={agent}
                  draft={draft}
                  errors={errors}
                  update={update}
                  discoveredDirs={host?.discoveredInstanceDirs ?? []}
                />
              ) : null}
              {supportsFlags.processPerSession ? (
                <ToggleField
                  label="Separate process per session"
                  description="Each thread gets its own CLI process instead of sharing one."
                  mechanism={
                    agent === "agy" ? "--process-per-session" : "--process-model in-process"
                  }
                  checked={draft.processPerSession}
                  onChange={(processPerSession) => update({ processPerSession })}
                />
              ) : null}
            </Section>
          ) : null}

          {supportsFlags.costAndTimeCaps ? (
            <Section title="Limits">
              <Field
                label="Maximum cost"
                description="In US dollars. Leave empty for no limit."
                error={errors.maxCost}
              >
                {(control) => (
                  <TextInput
                    {...control}
                    inputMode="decimal"
                    value={draft.maxCost}
                    placeholder="5"
                    onChange={(event) => update({ maxCost: event.target.value })}
                  />
                )}
              </Field>
              <Field label="Maximum time" description="For example, 20m. Leave empty for no limit.">
                {(control) => (
                  <TextInput
                    {...control}
                    value={draft.maxTime}
                    placeholder="20m"
                    onChange={(event) => update({ maxTime: event.target.value })}
                  />
                )}
              </Field>
            </Section>
          ) : null}

          <AdvancedSection agent={agent} draft={draft} errors={errors} update={update} />
        </div>
      </form>

      {confirmingDelete ? (
        <DeleteDialog
          name={profile.displayName}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => {
            setConfirmingDelete(false);
            void remove();
          }}
        />
      ) : null}
    </>
  );
}

/** The saved command, or the one the current draft would produce. */
function useCommandPreview(
  savedPreview: CompiledPreview,
  input: ProfileInput | null,
  dirty: boolean,
): CompiledPreview {
  const rpc = useRpc<typeof acpProfilesRpcContract>();
  const [latest, setLatest] = useState<CompiledPreview | null>(null);
  const inputRef = useRef(input);
  inputRef.current = input;
  const inputKey = input ? JSON.stringify(input) : null;

  useEffect(() => {
    if (!dirty) setLatest(null);
  }, [dirty]);

  useEffect(() => {
    const current = inputRef.current;
    if (!current) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      rpc.call("previewConfig", current).then(
        (next) => {
          if (!cancelled) setLatest(next);
        },
        // Saving the same input reports the failure; the last good preview stays up.
        () => {},
      );
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [inputKey, rpc]);

  return dirty ? (latest ?? savedPreview) : savedPreview;
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton
      icon={copied ? "Check" : "Copy"}
      label={copied ? "Copied" : label}
      onClick={() => {
        void copyToClipboard({ text }).then((ok) => {
          if (ok) setCopied(true);
          else toast.error("Couldn't copy to the clipboard");
        });
      }}
    />
  );
}

function CommandBar({ preview, unsaved }: { preview: CompiledPreview; unsaved: boolean }) {
  return (
    <div>
      <p className="mb-1.5 text-xs text-subtle-foreground">
        {unsaved ? "Launch command with your changes" : "Launch command"}
      </p>
      <div className="flex items-start gap-2 rounded-md border border-border bg-surface-recessed py-1 pr-1 pl-3">
        <code className="max-h-24 min-w-0 flex-1 overflow-y-auto py-1.5 font-mono text-xs leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-foreground">
          {shortenHome(preview.shellLine)}
        </code>
        <CopyButton text={preview.shellLine} label="Copy launch command" />
      </div>
    </div>
  );
}

const NOTICE_TONES = {
  success: { box: "border-border bg-surface-recessed", icon: "CircleCheck", text: "text-success-foreground" },
  warning: { box: "border-warning/20 bg-warning/5", icon: "AlertTriangle", text: "text-warning-text" },
  error: {
    box: "border-surface-destructive-border bg-surface-destructive",
    icon: "CircleX",
    text: "text-destructive-text",
  },
};

function Notice({
  tone,
  title,
  children,
}: {
  tone: keyof typeof NOTICE_TONES;
  title: string;
  children: ReactNode;
}) {
  const { box, icon, text } = NOTICE_TONES[tone];
  return (
    <div
      role={tone === "success" ? "status" : "alert"}
      className={cx("flex items-start gap-2.5 rounded-md border px-3 py-2.5", box)}
    >
      <Icon name={icon} aria-hidden className={cx("mt-0.5 size-4 shrink-0", text)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <div className="mt-0.5 text-xs leading-relaxed [overflow-wrap:anywhere] text-muted-foreground">
          {children}
        </div>
      </div>
    </div>
  );
}

function InstallLink({ agent }: { agent: AgentKind }) {
  const { installUrl, shortLabel } = AGENT_CATALOG[agent];
  return (
    <a
      href={installUrl}
      target="_blank"
      rel="noreferrer"
      className="text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
    >
      Install {shortLabel}
    </a>
  );
}

function ProbeResultNotice({ agent, probe }: { agent: AgentKind; probe: Probe | undefined }) {
  if (probe?.state !== "done") return null;
  const { result } = probe;
  if (result.reachable) {
    return (
      <Notice tone="success" title={`Agent responded in ${formatDuration(result.durationMs)}`}>
        {result.fork ? "Supports forking threads. " : "Doesn't support forking threads. "}
        The probe checks startup only. Sign-in and models are checked when a thread starts.
      </Notice>
    );
  }
  return (
    <Notice
      tone="error"
      title={`Agent didn't respond (stopped after ${formatDuration(result.durationMs)})`}
    >
      {result.reason ? (
        <pre className="mb-1.5 max-h-40 overflow-y-auto font-mono text-xs whitespace-pre-wrap text-foreground">
          {result.reason}
        </pre>
      ) : null}
      If it isn't signed in: {AGENT_CATALOG[agent].signInHint.replaceAll("`", "")}
    </Notice>
  );
}

function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

interface DraftFieldsProps {
  draft: ProfileDraft;
  update: (patch: Partial<ProfileDraft>) => void;
}

function CommandField({
  draft,
  update,
  placeholder,
}: DraftFieldsProps & { placeholder: string }) {
  return (
    <Field label="Command" description="Path or name of the executable to run.">
      {(control) => (
        <TextInput
          {...control}
          mono
          value={draft.command}
          placeholder={placeholder}
          onChange={(event) => update({ command: event.target.value })}
        />
      )}
    </Field>
  );
}

function AccountFields({
  agent,
  draft,
  errors,
  update,
  discoveredDirs,
}: DraftFieldsProps & { agent: AgentKind; errors: DraftErrors; discoveredDirs: string[] }) {
  const meta = AGENT_CATALOG[agent];
  const { namedProfile } = meta.supportsFlags;
  return (
    <>
      <Field
        group
        label="Account"
        description="A separate account keeps its own sign-in, settings and history."
      >
        {() => (
          <Segmented
            label="Account"
            value={draft.instanceMode}
            options={[
              { value: "default", label: "Shared" },
              { value: "isolated", label: "Separate" },
            ]}
            onChange={(instanceMode) => update({ instanceMode })}
          />
        )}
      </Field>
      {draft.instanceMode === "isolated" ? (
        <>
          {namedProfile ? (
            <Field label="CLI profile name" description="Passed to the CLI as --profile.">
              {(control) => (
                <TextInput
                  {...control}
                  mono
                  value={draft.profileName}
                  placeholder={meta.instanceDirPlaceholder}
                  onChange={(event) => update({ profileName: event.target.value })}
                />
              )}
            </Field>
          ) : null}
          <Field
            label="Account directory"
            description={
              namedProfile
                ? "Used only when the CLI profile name is empty."
                : "Where the CLI keeps this account's data."
            }
            error={errors.instanceDir}
          >
            {(control) => (
              <>
                <TextInput
                  {...control}
                  mono
                  value={draft.instanceDir}
                  placeholder={
                    namedProfile ? `~/.bb/acp-instances/${agent}-2` : meta.instanceDirPlaceholder
                  }
                  onChange={(event) => update({ instanceDir: event.target.value })}
                />
                {discoveredDirs.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-subtle-foreground">
                    Found on this host:
                    {discoveredDirs.map((dir) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => update({ instanceDir: shortenHome(dir) })}
                        className="max-w-full cursor-pointer truncate rounded-sm border border-border px-1.5 py-0.5 font-mono text-foreground hover:bg-state-hover focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {shortenHome(dir)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </Field>
        </>
      ) : null}
    </>
  );
}

function AdvancedSection({
  agent,
  draft,
  errors,
  update,
}: DraftFieldsProps & { agent: AgentKind; errors: DraftErrors }) {
  const { supportsFlags } = AGENT_CATALOG[agent];
  const setCount = [
    agent !== "custom" && draft.command,
    supportsFlags.toolsAllowlist && draft.allowedTools,
    supportsFlags.toolsAllowlist && draft.allowedMcpServers,
    draft.extraArgs,
    draft.env.some((row) => row.name),
  ].filter(Boolean).length;
  const [expanded, setExpanded] = useState(setCount > 0);
  const open = expanded || errors.extraArgs !== undefined || errors.env !== undefined;

  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setExpanded(!open)}
        className="flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-semibold text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
      >
        Advanced
        {setCount > 0 ? (
          <span className="font-normal text-subtle-foreground">{setCount} set</span>
        ) : null}
        <Icon
          name="ChevronRight"
          aria-hidden
          className={cx(
            "size-3.5 text-muted-foreground transition-transform motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      <p className="mt-0.5 text-xs leading-snug text-subtle-foreground">
        Command, extra arguments and environment variables.
      </p>
      {open ? (
        <div className="mt-3 divide-y divide-border border-y border-border">
          {agent !== "custom" ? (
            <CommandField
              draft={draft}
              update={update}
              placeholder={AGENT_CATALOG[agent].defaultCommand}
            />
          ) : null}
          {supportsFlags.toolsAllowlist ? (
            <>
              <Field
                label="Allowed tools"
                description="Separated by commas. Replaces the tools chosen by the memory and subagent switches."
              >
                {(control) => (
                  <TextInput
                    {...control}
                    mono
                    value={draft.allowedTools}
                    placeholder="read, edit, write, bash"
                    onChange={(event) => update({ allowedTools: event.target.value })}
                  />
                )}
              </Field>
              <Field
                label="Allowed MCP servers"
                description="Separated by commas. Local servers to keep while Skip local MCP servers is on."
              >
                {(control) => (
                  <TextInput
                    {...control}
                    mono
                    disabled={!draft.strip.nativeMcp}
                    value={draft.allowedMcpServers}
                    onChange={(event) => update({ allowedMcpServers: event.target.value })}
                  />
                )}
              </Field>
            </>
          ) : null}
          <Field
            label="Extra arguments"
            description="Added to the end of the command. Quote values that contain spaces."
            error={errors.extraArgs}
          >
            {(control) => (
              <TextInput
                {...control}
                mono
                value={draft.extraArgs}
                placeholder="--flag value"
                onChange={(event) => update({ extraArgs: event.target.value })}
              />
            )}
          </Field>
          <Field
            group
            label="Environment variables"
            description="Override anything this profile sets. Stored as plain text."
            error={errors.env}
          >
            {() => <EnvEditor rows={draft.env} onChange={(env) => update({ env })} />}
          </Field>
        </div>
      ) : null}
    </section>
  );
}

const BLANK_ENV_ROW: EnvRow = { name: "", value: "" };

/** Always ends in a blank row; typing in it adds a variable. */
function EnvEditor({ rows, onChange }: { rows: EnvRow[]; onChange: (rows: EnvRow[]) => void }) {
  const edit = (index: number, patch: Partial<EnvRow>) => {
    const next = [...rows];
    next[index] = { ...(rows[index] ?? BLANK_ENV_ROW), ...patch };
    onChange(next);
  };
  return (
    <ul className="space-y-1.5">
      {[...rows, BLANK_ENV_ROW].map((row, index) => (
        <li key={index} className="flex items-center gap-1.5">
          <TextInput
            mono
            aria-label={`Variable ${index + 1} name`}
            value={row.name}
            placeholder="NAME"
            className="flex-2"
            onChange={(event) => edit(index, { name: event.target.value })}
          />
          <TextInput
            mono
            aria-label={`Variable ${index + 1} value`}
            value={row.value}
            placeholder="value"
            className="flex-3"
            onChange={(event) => edit(index, { value: event.target.value })}
          />
          <IconButton
            icon="X"
            label={`Remove ${row.name || "variable"}`}
            className={index === rows.length ? "invisible" : undefined}
            onClick={() => onChange(rows.filter((_, other) => other !== index))}
          />
        </li>
      ))}
    </ul>
  );
}

function DeleteDialog({
  name,
  onCancel,
  onConfirm,
}: {
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="acp-delete-title"
      onCancel={onCancel}
      onKeyDown={(event) => {
        // bb binds Escape to "Back to app"; here it should only close the dialog.
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
      className="m-auto w-full max-w-sm rounded-lg border border-border bg-popover p-5 text-popover-foreground shadow-lg backdrop:bg-black/40"
    >
      <h2 id="acp-delete-title" className="text-sm font-semibold">
        Delete {name}?
      </h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        It leaves bb's provider picker right away. This can't be undone.
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <Button autoFocus onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={onConfirm}>
          Delete Profile
        </Button>
      </div>
    </dialog>
  );
}
