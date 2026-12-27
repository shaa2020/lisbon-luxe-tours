import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { loadEnv, type Plugin } from "vite";

// Load all env vars (including non-VITE_ server secrets like
// SUPABASE_SERVICE_ROLE_KEY) into process.env for server routes only.
// These are NOT added to the client bundle.
Object.assign(
  process.env,
  loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), ""),
);

// Outside Cloudflare (NITRO_PRESET=node-server, used for AWS Amplify) there is no
// "cloudflare:workers" module. The MCP package only uses it as an optional
// fallback for reading env vars, so an empty `env` is enough there.
const isNodeBuild = process.env.NITRO_PRESET === "node-server";

function cloudflareWorkersStub(): Plugin {
  const id = "\0cloudflare-workers-stub";
  return {
    name: "cloudflare-workers-stub",
    enforce: "pre",
    resolveId: (source) => (source === "cloudflare:workers" ? id : null),
    load: (loaded) => (loaded === id ? "export const env = {};" : null),
  };
}

// Amplify's build machine allows few open files, and Rollup reads up to 1000 at
// once by default ("EMFILE: too many open files").
function limitOpenFiles(): Plugin {
  return {
    name: "limit-open-files",
    configEnvironment: () => ({ build: { rollupOptions: { maxParallelFileOps: 50 } } }),
  };
}

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  plugins: [mcpPlugin(), ...(isNodeBuild ? [cloudflareWorkersStub(), limitOpenFiles()] : [])],
});
