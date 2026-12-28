import { createFileRoute } from "@tanstack/react-router";

/** Called by the background Gmail check when new mail arrived. ?history=1 brings in older emails. */
export const Route = createFileRoute("/api/public/cron/inbox")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isWatchKey } = await import("@/lib/inbox/watch.server");
        if (!(await isWatchKey(request.headers.get("x-watch-key"))))
          return new Response("Unauthorized", { status: 401 });
        const { importHistory, syncGmail } = await import("@/lib/inbox/store.server");
        try {
          if (new URL(request.url).searchParams.has("history")) {
            const h = await importHistory();
            return Response.json({ ok: true, read: h?.read, total: h?.total, done: h?.done });
          }
          return Response.json({ ok: true, added: await syncGmail(true) });
        } catch (e) {
          console.error("[inbox] background sync failed", e);
          return Response.json({ ok: false }, { status: 502 });
        }
      },
    },
  },
});
