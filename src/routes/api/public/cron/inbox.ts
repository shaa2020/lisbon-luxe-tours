import { createFileRoute } from "@tanstack/react-router";

/** Called by the background Gmail check when new mail arrived. */
export const Route = createFileRoute("/api/public/cron/inbox")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isWatchKey } = await import("@/lib/inbox/watch.server");
        if (!(await isWatchKey(request.headers.get("x-watch-key"))))
          return new Response("Unauthorized", { status: 401 });
        const { syncGmail } = await import("@/lib/inbox/store.server");
        try {
          return Response.json({ ok: true, added: await syncGmail(true) });
        } catch (e) {
          console.error("[inbox] background sync failed", e);
          return Response.json({ ok: false }, { status: 502 });
        }
      },
    },
  },
});
