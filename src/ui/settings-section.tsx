import { experimental_Icon as Icon } from "@get-bb/plugin-sdk/app";
import { AGENT_CATALOG } from "../catalog.js";
import { AgentMark, Button, StatusDot, buttonClass } from "./controls.js";
import {
  newProfilePath,
  presetLabel,
  profileStatus,
  useHostClis,
  usePanelHref,
  useProfiles,
} from "./state.js";

/** Entry point rendered inside Settings → Plugins → ACP Profiles. */
export function ProfilesSettingsSection() {
  const href = usePanelHref();
  const { data, error, refetch } = useProfiles();
  const host = useHostClis();

  if (!data) {
    if (error) {
      return (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 text-sm text-muted-foreground">
          <span>Couldn't load ACP profiles.</span>
          <Button onClick={() => void refetch()}>Retry</Button>
        </div>
      );
    }
    return (
      <div role="status" aria-label="Loading ACP profiles" className="space-y-2">
        <div className="h-12 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" />
      </div>
    );
  }

  const { profiles } = data;
  const knownAgents = host.data?.agents.filter((item) => item.agent !== "custom") ?? [];
  const installedCount = knownAgents.filter((item) => item.available).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {profiles.length === 0
            ? "No ACP profiles configured yet."
            : `${profiles.length} ${profiles.length === 1 ? "profile" : "profiles"} configured`}
          {knownAgents.length > 0 ? ` · ${installedCount}/${knownAgents.length} host CLIs ready` : ""}
        </p>
        <div className="flex items-center gap-2">
          <a href={href(newProfilePath())} className={buttonClass(profiles.length === 0 ? "primary" : "outline")}>
            <Icon name="Plus" aria-hidden className="size-3.5" />
            New Profile
          </a>
          {profiles.length > 0 ? (
            <a href={href(profiles[0]!.id)} className={buttonClass("primary")}>
              Manage Profiles
            </a>
          ) : null}
        </div>
      </div>

      {profiles.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {profiles.map((profile) => {
            const detected = host.data?.agents.find((item) => item.agent === profile.agent);
            const status = profileStatus(profile, detected, undefined);
            const meta = AGENT_CATALOG[profile.agent];
            return (
              <li key={profile.id}>
                <a
                  href={href(profile.id)}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <AgentMark agent={profile.agent} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-foreground">
                        {profile.displayName}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {meta.shortLabel} · {presetLabel(profile.preset)}
                      </span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <StatusDot tone={status.tone} />
                    <span>{status.label}</span>
                    <Icon name="ChevronRight" aria-hidden className="size-3.5 opacity-60" />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
