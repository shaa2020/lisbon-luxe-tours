import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { AdminCard, AdminPageHeader } from "@/components/admin/AdminShell";
import { ghost } from "@/components/admin/inbox-ui";
import { inboxAssistant, saveInboxAssistant, tryInboxAssistant } from "@/lib/inbox.functions";
import type { AiMode } from "@/lib/inbox/ai-rules";

const MODES: { value: AiMode; title: string; text: string }[] = [
  { value: "off", title: "Off", text: "Only your team answers." },
  {
    value: "drafts",
    title: "Prepare answers",
    text: "It writes an answer for each guest. You read it, change it if you want, and send it.",
  },
  {
    value: "auto",
    title: "Answer when we're away",
    text: "If nobody from your team has answered in time, it sends the answer itself.",
  },
];
const WAITS = [
  [5, "5 minutes"],
  [10, "10 minutes"],
  [30, "30 minutes"],
  [60, "1 hour"],
  [180, "3 hours"],
] as const;
const primary =
  "inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const area = "mt-1 block w-full rounded-lg border border-border p-3 text-base sm:text-sm";

/** Settings of the AI assistant that answers guests in the inbox. */
export function InboxAssistant({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const get = useServerFn(inboxAssistant);
  const put = useServerFn(saveInboxAssistant);
  const ask = useServerFn(tryInboxAssistant);
  const saved = useQuery({ queryKey: ["inbox-assistant"], queryFn: () => get({}) });
  const [mode, setMode] = useState<AiMode>("off");
  const [wait, setWait] = useState(10);
  const [facts, setFacts] = useState("");
  const [question, setQuestion] = useState("");
  useEffect(() => {
    if (!saved.data) return;
    setMode(saved.data.mode);
    setWait(saved.data.delay_minutes);
    setFacts(saved.data.facts);
  }, [saved.data]);
  const onError = (e: Error) => toast.error(e.message);
  const save = useMutation({
    mutationFn: () => put({ data: { mode, delay_minutes: wait, facts } }),
    onSuccess: () => {
      toast.success(
        mode === "off"
          ? "The assistant is off."
          : mode === "drafts"
            ? "The assistant now prepares answers for new messages."
            : "The assistant now answers new messages when your team is away.",
      );
      qc.invalidateQueries({ queryKey: ["inbox-assistant"] });
      qc.invalidateQueries({ queryKey: ["inbox-connections"] });
    },
    onError,
  });
  const test = useMutation({
    mutationFn: () => ask({ data: { text: question } }),
    onError,
  });
  const changed =
    saved.data &&
    (mode !== saved.data.mode ||
      wait !== saved.data.delay_minutes ||
      facts.trim() !== saved.data.facts);

  return (
    <div className="mx-auto max-w-2xl">
      <button className={`${ghost} mb-5`} onClick={onClose}>
        <ArrowLeft className="h-4 w-4" /> Back to inbox
      </button>
      <AdminPageHeader
        title="AI assistant"
        description="Answers guests in their own language, using your tours, prices and FAQs."
      />
      {saved.isError && <p className="mb-4 text-sm text-destructive">{saved.error.message}</p>}

      <AdminCard className="mb-6 p-5 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <fieldset disabled={!saved.data}>
            <legend className="text-lg font-semibold">What should it do?</legend>
            <div className="mt-3 divide-y divide-border rounded-lg border border-border">
              {MODES.map((m) => (
                <label
                  key={m.value}
                  className="flex cursor-pointer items-start gap-3 p-4 has-[:checked]:bg-muted"
                >
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === m.value}
                    onChange={() => setMode(m.value)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="block font-medium">{m.title}</span>
                    <span className="block text-sm text-muted-foreground">{m.text}</span>
                  </span>
                </label>
              ))}
            </div>
            {mode === "auto" && (
              <label className="mt-4 block text-sm font-medium">
                Give my team this much time to answer first
                <select
                  value={wait}
                  onChange={(e) => setWait(Number(e.target.value))}
                  className="mt-1 block h-11 w-full rounded-lg border border-border bg-card px-3 text-base sm:w-56 sm:text-sm"
                >
                  {WAITS.map(([v, text]) => (
                    <option key={v} value={v}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="mt-5 block text-sm font-medium">
              More things it should know
              <textarea
                value={facts}
                onChange={(e) => setFacts(e.target.value)}
                rows={6}
                maxLength={6000}
                placeholder={
                  "We have 2 child seats, free of charge.\nWe can store small suitcases during the tour."
                }
                className={area}
              />
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                Guests may read this in an answer, so don't write anything private here.
              </span>
            </label>
          </fieldset>
          <button className={`${primary} mt-5`} disabled={!changed || save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </form>
      </AdminCard>

      <AdminCard className="mb-6 p-5 sm:p-6">
        <h2 className="text-lg">Try it</h2>
        <p className="mb-3 mt-1 text-sm text-muted-foreground">
          Write a question like a guest would. Nothing is sent to anyone.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            test.mutate();
          }}
        >
          <textarea
            aria-label="Question from a guest"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Hi, we are 4 adults. Which tour is best for a first visit, and what does it cost?"
            className={area}
          />
          <button
            className={`${ghost} mt-3`}
            disabled={question.trim().length < 3 || test.isPending}
          >
            {test.isPending ? "Writing…" : "Show the answer"}
          </button>
        </form>
        {test.data && !test.isPending && (
          <div className="mt-4 rounded-lg bg-muted p-4" role="status">
            {test.data.action === "reply" ? (
              <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
                {test.data.reply}
              </p>
            ) : (
              <p className="text-sm">
                <strong className="block">It would leave this for your team.</strong>
                {test.data.reason}
              </p>
            )}
          </div>
        )}
      </AdminCard>

      <AdminCard className="p-5 sm:p-6">
        <h2 className="text-lg">What it leaves for your team</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          <li>Refunds, complaints, cancellations and changes to a booking</li>
          <li>Questions about wheelchairs, health or pregnancy</li>
          <li>Discounts, special prices, rentals and events</li>
          <li>Companies, travel sites and messages with files</li>
          <li>Anything it can't find in your tours, FAQs or the facts above</li>
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          For guests, you get an alert that says "Needs you". Each answer it sends says that an AI
          wrote it, because European law requires that.
        </p>
      </AdminCard>
    </div>
  );
}
