import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import viteReact from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

// Standalone build config (no Lovable hosting). Production builds target
// Vercel via Nitro's `vercel` preset; override with NITRO_PRESET if needed
// (e.g. `node-server` for a VPS).
export default defineConfig(({ mode }) => {
  // Load all env vars (including non-VITE_ server secrets like
  // SUPABASE_SERVICE_ROLE_KEY) into process.env for server routes only.
  // These are NOT added to the client bundle.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  return {
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    server: { host: "::", port: 8080 },
    // @lovable.dev/mcp-js optionally probes `cloudflare:workers` inside a
    // try/catch; it is never available off Cloudflare, so leave it external.
    build: { rollupOptions: { external: ["cloudflare:workers"] } },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
      }),
      nitro({
        preset: process.env.NITRO_PRESET || "vercel",
        routeRules: {
          // Brand images still hosted by Lovable (src/assets/*.asset.json).
          // Proxied until the files are copied into public/ — see docs/vercel-supabase-migration.md.
          "/__l5e/**": {
            proxy: `${process.env.LEGACY_ASSET_ORIGIN || "https://lisbon-legacy-journeys.lovable.app"}/__l5e/**`,
          },
        },
      }),
      viteReact(),
      mcpPlugin(),
    ],
  };
});
