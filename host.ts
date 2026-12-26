import { accessSync, constants, existsSync, readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { experimental_defineHostEntry } from "@get-bb/plugin-sdk/host";
import {
  experimental_acpProviderBridge,
  experimental_probeAcpAgent,
} from "@get-bb/plugin-sdk/provider-bridge/acp";
import { AGENT_CATALOG } from "./src/adapters.js";
import {
  hostContract,
  type AgentKind,
  type DetectedBinary,
} from "./src/schema.js";

/** Re-export BB's official ACP provider bridge so our registered providers inherit every built-in dialect. */
export { experimental_acpProviderBridge as experimental_providerBridge };

function isExecutableFile(filePath: string): boolean {
  try {
    const st = statSync(filePath);
    if (!st.isFile()) return false;
    accessSync(filePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveBinaryOnHost(binaryName: string, homeDir: string): string | null {
  if (!binaryName) return null;
  if (path.isAbsolute(binaryName)) {
    return isExecutableFile(binaryName) ? binaryName : null;
  }

  const pathDirs = (process.env.PATH ?? "")
    .split(path.delimiter)
    .filter(Boolean);
  const extraDirs = [
    path.join(homeDir, ".local", "bin"),
    path.join(homeDir, ".bun", "bin"),
    path.join(homeDir, ".cargo", "bin"),
    path.join(homeDir, ".bb", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
  ];
  const seen = new Set<string>();
  for (const dir of [...pathDirs, ...extraDirs]) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    const candidate = path.join(dir, binaryName);
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

function listSubdirs(dirPath: string): string[] {
  try {
    if (!existsSync(dirPath)) return [];
    return readdirSync(dirPath)
      .map((entry) => path.join(dirPath, entry))
      .filter((full) => {
        try {
          return statSync(full).isDirectory();
        } catch {
          return false;
        }
      })
      .sort();
  } catch {
    return [];
  }
}

function discoverInstanceDirs(agent: AgentKind, homeDir: string): string[] {
  const dirs = new Set<string>();
  const bbRoot = path.join(homeDir, ".bb");

  if (agent === "agy") {
    for (const d of listSubdirs(path.join(bbRoot, "agy-accounts"))) {
      dirs.add(d);
    }
  }

  for (const d of listSubdirs(path.join(bbRoot, "acp-instances", agent))) {
    dirs.add(d);
  }

  return Array.from(dirs);
}

const ORDERED_AGENTS: AgentKind[] = [
  "omp",
  "opencode",
  "agy",
  "devin",
  "pi",
  "claude",
  "codex",
  "custom",
];

export default experimental_defineHostEntry({
  contract: hostContract,
  handlers: {
    async detectEnvironment() {
      const homeDir = os.homedir();
      const agents: DetectedBinary[] = ORDERED_AGENTS.map((agent) => {
        const meta = AGENT_CATALOG[agent];
        let resolvedPath: string | null = null;
        for (const bin of meta.detectBinaries) {
          resolvedPath = resolveBinaryOnHost(bin, homeDir);
          if (resolvedPath) break;
        }
        return {
          agent,
          label: meta.label,
          command: meta.defaultCommand || "(custom)",
          resolvedPath,
          available: agent === "custom" ? true : resolvedPath !== null,
          nativeAcp: meta.nativeAcp,
          dialect: meta.dialect,
          discoveredInstanceDirs: discoverInstanceDirs(agent, homeDir),
        };
      });

      return { homeDir, agents };
    },

    async probeAcpLaunch(input) {
      const startedAt = Date.now();
      const homeDir = os.homedir();
      const command =
        path.isAbsolute(input.command) || input.command.includes("/")
          ? input.command
          : (resolveBinaryOnHost(input.command, homeDir) ?? input.command);

      const res = await experimental_probeAcpAgent({
        command,
        args: input.args,
        env: input.env,
        cwd: input.cwd ?? homeDir,
        timeoutMs: input.timeoutMs ?? 12_000,
      });

      const durationMs = Math.max(1, Date.now() - startedAt);
      if (res.reachable) {
        return {
          reachable: true,
          fork: res.fork,
          durationMs,
        };
      }
      return {
        reachable: false,
        reason: res.reason,
        durationMs,
      };
    },
  },
});
