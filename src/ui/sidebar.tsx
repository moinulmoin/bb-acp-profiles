import { useState } from "react";
import { experimental_Icon as Icon, type PluginNavPanelProps } from "@get-bb/plugin-sdk/app";
import { AGENT_CATALOG } from "../catalog.js";
import type { DetectedBinary, ProfileWithPreview } from "../schema.js";
import { AgentMark, Button, IconButton, StatusDot, buttonClass, cx } from "./controls.js";
import {
  drafts,
  newProfilePath,
  parseRoute,
  presetLabel,
  profileStatus,
  shortenHome,
  useHostClis,
  usePanelHref,
  useProbe,
  useProfiles,
  useStored,
} from "./state.js";

const ROW_CLASS =
  "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground ring-sidebar-ring outline-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2";

export function ProfilesSidebar({ subPath }: PluginNavPanelProps) {
  const route = parseRoute(subPath);
  const href = usePanelHref();
  const { data, error, refetch } = useProfiles();
  const host = useHostClis();
  const profiles = data?.profiles;

  return (
    <>
      <div className="mt-1 mb-3">
        <a
          href={href(newProfilePath())}
          aria-current={route.kind === "new" ? "page" : undefined}
          className={buttonClass("primary", "w-full")}
        >
          <Icon name="Plus" aria-hidden className="size-3.5" />
          New Profile
        </a>
      </div>

      <nav aria-label="Profiles">
        <h2 className="flex h-7 items-center px-2 text-xs font-medium text-subtle-foreground">
          Profiles
        </h2>
        {profiles ? (
          profiles.length > 0 ? (
            <ul className="space-y-0.5">
              {profiles.map((profile) => (
                <li key={profile.id}>
                  <ProfileRow
                    profile={profile}
                    host={host.data?.agents.find((item) => item.agent === profile.agent)}
                    href={href(profile.id)}
                    active={route.kind === "profile" && route.id === profile.id}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2 py-1 text-xs text-subtle-foreground">No profiles yet.</p>
          )
        ) : error ? (
          <div className="space-y-2 px-2 py-1 text-xs text-muted-foreground">
            <p>Couldn't load profiles.</p>
            <Button onClick={() => void refetch()}>Retry</Button>
          </div>
        ) : (
          <div role="status" aria-label="Loading profiles" className="space-y-2 px-2 py-1">
            <div className="h-8 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
            <div className="h-8 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
          </div>
        )}
      </nav>

      <HostClis
        agents={host.data?.agents}
        failed={host.error !== null}
        refreshing={host.isFetching}
        onRefresh={() => void host.refetch()}
      />
    </>
  );
}

function ProfileRow({
  profile,
  host,
  href,
  active,
}: {
  profile: ProfileWithPreview;
  host: DetectedBinary | undefined;
  href: string;
  active: boolean;
}) {
  const status = profileStatus(profile, host, useProbe(profile));
  const edited = useStored(drafts, profile.id) !== undefined;
  const { profileName, dir, mode } = profile.instance;
  const account = mode === "isolated" ? profileName || dir?.split("/").filter(Boolean).at(-1) : null;

  return (
    <a
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(ROW_CLASS, "py-1.5", active && "bg-sidebar-accent")}
    >
      <AgentMark agent={profile.agent} />
      <span className="min-w-0 flex-1">
        <span className={cx("block truncate leading-5", !profile.enabled && "text-muted-foreground")}>
          {profile.displayName}
        </span>
        <span className="block truncate text-xs leading-4 text-subtle-foreground">
          {[
            edited ? "Edited" : null,
            AGENT_CATALOG[profile.agent].shortLabel,
            account ?? presetLabel(profile.preset),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span title={status.label} className="relative flex size-4 shrink-0 items-center justify-center">
        <StatusDot tone={status.tone} />
        <span className="sr-only">{status.label}</span>
      </span>
    </a>
  );
}

function HostClis({
  agents,
  failed,
  refreshing,
  onRefresh,
}: {
  agents: DetectedBinary[] | undefined;
  failed: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const href = usePanelHref();
  const [open, setOpen] = useState(true);
  const clis = agents?.filter((item) => item.agent !== "custom");
  const readyCount = clis?.filter((item) => item.available).length;

  return (
    <section
      aria-label="Host CLIs"
      className="sticky bottom-0 mt-4 border-t border-sidebar-border bg-sidebar pt-2"
    >
      <div className="flex items-center">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-subtle-foreground ring-sidebar-ring outline-none hover:text-sidebar-foreground focus-visible:ring-2"
        >
          Host CLIs
          {clis ? (
            <span className="font-normal tabular-nums">
              {readyCount}/{clis.length}
            </span>
          ) : null}
          <Icon
            name="ChevronRight"
            aria-hidden
            className={cx("size-3 transition-transform motion-reduce:transition-none", open && "rotate-90")}
          />
        </button>
        <IconButton
          icon="ArrowReloadHorizontal"
          label="Check host CLIs again"
          spinning={refreshing}
          disabled={refreshing}
          onClick={onRefresh}
          className="[&_[data-icon-root]]:size-3.5"
        />
      </div>
      {open ? (
        clis ? (
          <ul>
            {clis.map((item) => {
              const { shortLabel } = AGENT_CATALOG[item.agent];
              return (
                <li key={item.agent}>
                  <a
                    href={href(newProfilePath(item.agent))}
                    title={
                      item.resolvedPath
                        ? `New ${shortLabel} profile · ${shortenHome(item.resolvedPath)}`
                        : `${shortLabel} wasn't found on this host`
                    }
                    className={cx(ROW_CLASS, "h-7 text-xs max-md:pointer-coarse:h-9")}
                  >
                    <StatusDot tone={item.available ? "success" : "off"} />
                    <span
                      className={cx("min-w-0 flex-1 truncate", !item.available && "text-muted-foreground")}
                    >
                      {shortLabel}
                    </span>
                    <span className="shrink-0 text-subtle-foreground">
                      {item.available ? "Ready" : "Missing"}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-2 py-1 text-xs text-subtle-foreground">
            {failed ? "No connected host. Connect one, then check again." : "Checking…"}
          </p>
        )
      ) : null}
    </section>
  );
}
