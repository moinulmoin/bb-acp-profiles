import { useCallback, useSyncExternalStore } from "react";
import {
  experimental_usePluginId,
  experimental_useRpcQuery,
  useBbNavigate,
} from "@get-bb/plugin-sdk/app";
import { AGENT_CATALOG } from "../catalog.js";
import {
  acpProfilesRpcContract,
  agentKindSchema,
  type AgentKind,
  type DetectedBinary,
  type ProbeResult,
  type ProfileWithPreview,
} from "../schema.js";
import type { ProfileDraft } from "./draft.js";

export const PANEL_PATH = "profiles";

// Routes. Profile ids can't contain "_", so "_new" never collides with one.

const NEW_SEGMENT = "_new";

export type PanelRoute =
  | { kind: "root" }
  | { kind: "new"; agent: AgentKind | null }
  | { kind: "profile"; id: string };

export function parseRoute(subPath: string): PanelRoute {
  const [first = "", second = ""] = subPath.split("/").filter(Boolean);
  if (!first) return { kind: "root" };
  if (first === NEW_SEGMENT) {
    const agent = agentKindSchema.safeParse(second);
    return { kind: "new", agent: agent.success ? agent.data : null };
  }
  return { kind: "profile", id: first };
}

export function newProfilePath(agent?: AgentKind): string {
  return agent ? `${NEW_SEGMENT}/${agent}` : NEW_SEGMENT;
}

/** Href for an in-panel link; bb routes clicks in place and opens Cmd/Ctrl-clicks in a split. */
export function usePanelHref(): (subPath: string) => string {
  const pluginId = experimental_usePluginId();
  return (subPath) => `/plugins/${pluginId}/${PANEL_PATH}/${subPath}`;
}

export function usePanelNavigate(): (subPath: string, options?: { replace?: boolean }) => void {
  const navigate = useBbNavigate();
  return useCallback(
    (subPath, options) => navigate.toPluginPanel(PANEL_PATH, { subPath, ...options }),
    [navigate],
  );
}

// Server reads. bb caches them, so the sidebar, page and title share one request.

const NO_INPUT = {};

export function useProfiles() {
  return experimental_useRpcQuery({
    contract: acpProfilesRpcContract,
    method: "getState",
    input: NO_INPUT,
  });
}

export function useHostClis() {
  return experimental_useRpcQuery({
    contract: acpProfilesRpcContract,
    method: "detectHost",
    input: NO_INPUT,
  });
}

// Client state shared by the sidebar and the page, which bb mounts as separate trees.

class KeyedStore<T> {
  private readonly values = new Map<string, T>();
  private readonly listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get(key: string): T | undefined {
    return this.values.get(key);
  }

  set(key: string, value: T | undefined): void {
    if (value === undefined) this.values.delete(key);
    else this.values.set(key, value);
    for (const listener of this.listeners) listener();
  }
}

export function useStored<T>(store: KeyedStore<T>, key: string): T | undefined {
  return useSyncExternalStore(store.subscribe, () => store.get(key));
}

/** Unsaved edits by profile id. They survive switching profiles; absent means nothing to save. */
export const drafts = new KeyedStore<ProfileDraft>();

export type Probe =
  | { state: "running" }
  /** `launch` is the command that was probed, so a result never outlives the config it tested. */
  | { state: "done"; launch: string; result: ProbeResult };

export const probes = new KeyedStore<Probe>();

export function useProbe(profile: ProfileWithPreview): Probe | undefined {
  const probe = useStored(probes, profile.id);
  return probe?.state === "done" && probe.launch !== profile.preview.shellLine
    ? undefined
    : probe;
}

// Status

export type StatusTone = "success" | "warning" | "error" | "off";

export interface ProfileStatus {
  tone: StatusTone;
  label: string;
}

export function profileStatus(
  profile: ProfileWithPreview,
  host: DetectedBinary | undefined,
  probe: Probe | undefined,
): ProfileStatus {
  if (!profile.enabled) return { tone: "off", label: "Disabled" };
  if (profile.registrationError) return { tone: "error", label: "Error" };
  if (profile.agent === "custom" && !profile.command) {
    return { tone: "warning", label: "Command missing" };
  }
  // Adapters launch through npx, so only a native CLI without an override must be installed.
  if (AGENT_CATALOG[profile.agent].nativeAcp && !profile.command && host?.available === false) {
    return { tone: "warning", label: "Binary missing" };
  }
  if (probe?.state === "done" && !probe.result.reachable) {
    return { tone: "error", label: "Probe failed" };
  }
  return { tone: "success", label: "Ready" };
}

export function presetLabel(preset: ProfileWithPreview["preset"]): string {
  if (preset === "pilot") return "Pilot";
  if (preset === "custom") return "Custom";
  return "Clean Worker";
}

export function shortenHome(text: string): string {
  return text.replace(/\/(?:Users|home)\/[^/\s]+/gu, "~");
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
