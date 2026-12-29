import { useEffect } from "react";
import { definePluginApp, type PluginNavPanelProps } from "@get-bb/plugin-sdk/app";
import { OmpIcon } from "./src/ui/agent-icons.js";
import { Button, PageMessage, buttonClass } from "./src/ui/controls.js";
import { CreateProfile } from "./src/ui/create-profile.js";
import { ProfileEditor } from "./src/ui/profile-editor.js";
import { ProfilesSettingsSection } from "./src/ui/settings-section.js";
import { ProfilesSidebar } from "./src/ui/sidebar.js";
import {
  PANEL_PATH,
  newProfilePath,
  parseRoute,
  usePanelHref,
  usePanelNavigate,
  useProfiles,
} from "./src/ui/state.js";

function ProfilesPage({ subPath }: PluginNavPanelProps) {
  return (
    <div className="@container/acp h-full overflow-y-auto bg-background text-foreground">
      <ProfilesPageContent subPath={subPath} />
    </div>
  );
}

function ProfilesPageContent({ subPath }: PluginNavPanelProps) {
  const route = parseRoute(subPath);
  const { data, error, refetch } = useProfiles();
  const navigate = usePanelNavigate();
  const href = usePanelHref();

  // The panel root has no page of its own once a profile exists.
  const redirectTo = route.kind === "root" ? data?.profiles[0]?.id : undefined;
  useEffect(() => {
    if (redirectTo) navigate(redirectTo, { replace: true });
  }, [navigate, redirectTo]);

  if (!data) {
    return error ? (
      <PageMessage
        title="Couldn't load ACP profiles"
        action={<Button onClick={() => void refetch()}>Retry</Button>}
      >
        {error.message}
      </PageMessage>
    ) : (
      <div role="status" aria-label="Loading profile" className="mx-auto max-w-3xl space-y-4 px-6 py-6">
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
        <div className="h-16 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
      </div>
    );
  }
  if (redirectTo) return null;

  const { profiles, pilotPluginDetected } = data;
  if (route.kind === "new" || profiles.length === 0) {
    const agent = route.kind === "new" ? route.agent : null;
    return (
      <CreateProfile
        key={agent}
        profiles={profiles}
        pilotPluginDetected={pilotPluginDetected}
        initialAgent={agent}
      />
    );
  }

  const profile =
    route.kind === "profile" ? profiles.find((item) => item.id === route.id) : undefined;
  if (!profile) {
    return (
      <PageMessage
        title="Profile not found"
        action={
          <a href={href(newProfilePath())} className={buttonClass()}>
            New Profile
          </a>
        }
      >
        It may have been deleted. Choose another in the sidebar, or create a new one.
      </PageMessage>
    );
  }
  return (
    <ProfileEditor
      key={profile.id}
      profile={profile}
      profiles={profiles}
      pilotPluginDetected={pilotPluginDetected}
    />
  );
}

function useProfilesPageTitle({ subPath }: PluginNavPanelProps) {
  const route = parseRoute(subPath);
  const { data } = useProfiles();
  if (route.kind === "new") return { title: "New profile" };
  if (route.kind === "root") return null;
  const profile = data?.profiles.find((item) => item.id === route.id);
  return profile ? { title: profile.displayName } : null;
}

export default definePluginApp((app) => {
  app.slots.navPanel({
    id: "profiles",
    title: "ACP Profiles",
    icon: "SlidersHorizontal",
    path: PANEL_PATH,
    component: ProfilesPage,
    experimental_sidebar: ProfilesSidebar,
    experimental_usePageTitle: useProfilesPageTitle,
    experimental_hideFromNavigation: true,
  });

  app.slots.settingsSection({
    id: "profiles",
    title: "ACP Profiles",
    description: "Configure lean ACP agent profiles and check host CLIs.",
    component: ProfilesSettingsSection,
  });

  app.commands.register({
    id: "open-acp-profiles",
    title: "Open ACP Profiles",
    run({ navigate }) {
      navigate.toPluginPanel(PANEL_PATH);
    },
  });

  // Supply OMP's mark for custom `acp-omp` (where provider-acp falls back to a generic Toolbox glyph).
  app.slots.experimental_providerIcon({
    providerKind: "agent",
    providerId: "acp-omp",
    icon: OmpIcon,
  });

  app.commands.register({
    id: "new-acp-profile",
    title: "New ACP Profile",
    run({ navigate }) {
      navigate.toPluginPanel(PANEL_PATH, { subPath: newProfilePath() });
    },
  });
});
