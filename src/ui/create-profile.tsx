import { useState, type FormEvent } from "react";
import { experimental_Icon as Icon, useRpc } from "@get-bb/plugin-sdk/app";
import { toast } from "sonner";
import { AGENT_CATALOG } from "../catalog.js";
import {
  acpProfileSchema,
  type AgentKind,
  type DetectedBinary,
  type PresetKind,
  type ProfileWithPreview,
  type acpProfilesRpcContract,
} from "../schema.js";
import { AgentMark, Button, Field, Segmented, StatusDot, TextInput, buttonClass, cx } from "./controls.js";
import {
  errorMessage,
  presetLabel,
  usePanelHref,
  usePanelNavigate,
  useHostClis,
  useProfiles,
} from "./state.js";

const AGENTS = Object.values(AGENT_CATALOG);

export function uniqueId(base: string, profiles: readonly ProfileWithPreview[]): string {
  const taken = new Set(profiles.map((profile) => profile.id));
  for (let n = 1; ; n += 1) {
    const suffix = n === 1 ? "" : `-${n}`;
    const id = `${base.slice(0, 64 - suffix.length)}${suffix}`;
    if (!taken.has(id)) return id;
  }
}

export function CreateProfile({
  profiles,
  pilotPluginDetected,
  initialAgent,
}: {
  profiles: ProfileWithPreview[];
  pilotPluginDetected: boolean;
  initialAgent: AgentKind | null;
}) {
  const rpc = useRpc<typeof acpProfilesRpcContract>();
  const { refetch } = useProfiles();
  const host = useHostClis();
  const navigate = usePanelNavigate();
  const href = usePanelHref();

  const [pickedAgent, setPickedAgent] = useState(initialAgent);
  const [preset, setPreset] = useState<Exclude<PresetKind, "custom">>("clean-worker");
  const [typedName, setTypedName] = useState<string | null>(null);
  const [typedId, setTypedId] = useState<string | null>(null);
  const [command, setCommand] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const firstInstalled = host.data?.agents.find(
    (item) => item.agent !== "custom" && item.available,
  )?.agent;
  const agent = pickedAgent ?? firstInstalled ?? "omp";
  const meta = AGENT_CATALOG[agent];
  const detected = host.data?.agents.find((item) => item.agent === agent);

  const suggestedId = uniqueId(
    `${agent}-${preset === "pilot" ? "pilot" : "worker"}`,
    profiles,
  );
  const id = typedId ?? suggestedId;
  const name = typedName ?? `${meta.shortLabel} · ${presetLabel(preset)}`;

  const parsedId = acpProfileSchema.shape.id.safeParse(id);
  const idError = !parsedId.success
    ? "Use 2–64 lowercase letters, digits or hyphens, starting with a letter or digit."
    : profiles.some((profile) => profile.id === id)
      ? "Another profile already uses this ID."
      : undefined;
  const nameError = !name.trim()
    ? "Enter a name."
    : name.trim().length > 80
      ? "Use 80 characters or fewer."
      : undefined;
  const commandError =
    agent === "custom" && !command.trim() ? "Enter the command that starts your agent." : undefined;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (idError || nameError || commandError) return;
    setSubmitting(true);
    try {
      const created = await rpc.call("createProfile", {
        id,
        displayName: name.trim(),
        agent,
        preset,
        ...(agent === "custom" ? { command: command.trim() } : {}),
      });
      await refetch();
      if (created.registrationError) {
        toast.error(`Created, but bb couldn't register it: ${created.registrationError}`);
      } else {
        toast.success(`Created ${created.displayName}`);
      }
      navigate(created.id, { replace: true });
    } catch (error) {
      toast.error(errorMessage(error));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-3xl space-y-8 px-6 py-8">
      <header>
        <h1 className="text-base font-semibold text-foreground">
          {profiles.length === 0 ? "Create your first ACP profile" : "New profile"}
        </h1>
        <p className="mt-1 max-w-prose text-sm text-muted-foreground">
          A profile runs a coding agent from this host as a bb provider, without the skills, memory
          and MCP servers bb already supplies.
        </p>
      </header>

      <fieldset>
        <legend className="text-sm font-semibold text-foreground">Harness</legend>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {AGENTS.map((item) => (
            <HarnessOption
              key={item.agent}
              agent={item.agent}
              detected={host.data?.agents.find((entry) => entry.agent === item.agent)}
              checking={host.isLoading}
              selected={item.agent === agent}
              onSelect={() => setPickedAgent(item.agent)}
            />
          ))}
        </div>
        {detected && !detected.available ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {meta.shortLabel} wasn't found on this host. You can create the profile now and{" "}
            <a
              href={meta.installUrl}
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
            >
              install {meta.shortLabel}
            </a>{" "}
            later.
          </p>
        ) : null}
      </fieldset>

      <div className="divide-y divide-border border-y border-border">
        {pilotPluginDetected ? (
          <Field
            group
            label="Preset"
            description="Clean Worker suits coding threads. Pilot suits long-running threads that delegate through bb."
          >
            {() => (
              <Segmented
                label="Preset"
                value={preset}
                onChange={setPreset}
                options={[
                  { value: "clean-worker", label: presetLabel("clean-worker") },
                  { value: "pilot", label: presetLabel("pilot") },
                ]}
              />
            )}
          </Field>
        ) : null}
        {agent === "custom" ? (
          <Field
            label="Command"
            description="Path or name of an executable that speaks ACP."
            error={showErrors ? commandError : undefined}
          >
            {(control) => (
              <TextInput
                {...control}
                mono
                value={command}
                placeholder="/path/to/my-acp"
                onChange={(event) => setCommand(event.target.value)}
              />
            )}
          </Field>
        ) : null}
        <Field
          label="Name"
          description="Shown in bb's provider picker."
          error={typedName !== null || showErrors ? nameError : undefined}
        >
          {(control) => (
            <TextInput
              {...control}
              value={name}
              onChange={(event) => setTypedName(event.target.value)}
            />
          )}
        </Field>
        <Field
          label="Provider ID"
          description="Used by the bb CLI. It can't be changed later."
          error={idError}
        >
          {(control) => (
            <TextInput
              {...control}
              mono
              value={id}
              onChange={(event) => setTypedId(event.target.value)}
            />
          )}
        </Field>
      </div>

      <div className="flex items-center justify-end gap-2">
        {profiles.length > 0 ? (
          <a href={href("")} className={buttonClass("ghost")}>
            Cancel
          </a>
        ) : null}
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? "Creating…" : "Create Profile"}
        </Button>
      </div>
    </form>
  );
}

function HarnessOption({
  agent,
  detected,
  checking,
  selected,
  onSelect,
}: {
  agent: AgentKind;
  detected: DetectedBinary | undefined;
  checking: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const meta = AGENT_CATALOG[agent];
  const state =
    agent === "custom"
      ? "Any ACP executable"
      : detected
        ? detected.available
          ? "Installed"
          : "Not found"
        : checking
          ? "Checking…"
          : "Not checked";
  return (
    <label
      className={cx(
        "relative flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 has-focus-visible:ring-1 has-focus-visible:ring-ring",
        selected
          ? "border-surface-selected-border bg-surface-selected"
          : "border-border hover:bg-state-hover",
      )}
    >
      <input
        type="radio"
        name="acp-harness"
        className="sr-only"
        checked={selected}
        onChange={onSelect}
      />
      <AgentMark agent={agent} className="size-8 rounded-md text-xs" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{meta.shortLabel}</span>
        <span className="flex items-center gap-1.5 text-xs text-subtle-foreground">
          {agent !== "custom" && detected ? (
            <StatusDot tone={detected.available ? "success" : "off"} />
          ) : null}
          {state}
        </span>
      </span>
      {selected ? (
        <Icon name="Check" aria-hidden className="size-4 shrink-0 text-foreground" />
      ) : null}
    </label>
  );
}
