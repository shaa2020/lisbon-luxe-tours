import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, Copy, ExternalLink } from "lucide-react";
import { AdminCard, AdminPageHeader } from "@/components/admin/AdminShell";
import {
  connectGmail,
  connectWhatsAppNumber,
  disconnectInbox,
  previewInboxEmail,
  setInboxSignature,
  whatsAppSetup,
} from "@/lib/inbox.functions";

const field = "mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm";
const primary =
  "inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50";
const plain =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-accent disabled:opacity-50";

function Field({
  label,
  name,
  type = "text",
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  hint?: string;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        name={name}
        type={type}
        required
        autoComplete="off"
        spellCheck={false}
        className={field}
      />
      {hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-2"
    >
      {children} <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border p-2 pl-3">
      <span className="min-w-0 flex-1 text-sm">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block truncate font-mono text-xs">{value}</span>
      </span>
      <button
        type="button"
        className={plain}
        aria-label={`Copy ${label}`}
        onClick={() =>
          navigator.clipboard.writeText(value).then(
            () => toast.success("Copied"),
            () => toast.error("Could not copy. Select the text instead."),
          )
        }
      >
        <Copy className="h-4 w-4" /> Copy
      </button>
    </div>
  );
}

function Connected({
  text,
  onRemove,
  busy,
}: {
  text: string;
  onRemove: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#0f6b3a]" />
        <span className="truncate">{text}</span>
      </p>
      <button className={plain} disabled={busy} onClick={onRemove}>
        Disconnect
      </button>
    </div>
  );
}

const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export function InboxConnections({
  gmail,
  whatsapp,
  signature,
  onClose,
}: {
  gmail: string | null;
  whatsapp: string | null;
  signature: string;
  onClose: () => void;
}) {
  const saveGmail = useServerFn(connectGmail);
  const saveWhatsApp = useServerFn(connectWhatsAppNumber);
  const remove = useServerFn(disconnectInbox);
  const getSetup = useServerFn(whatsAppSetup);
  const [waOpen, setWaOpen] = useState(false);
  const onError = (e: Error) => {
    let message = e.message;
    try {
      message = JSON.parse(message)[0].message;
    } catch {
      /* already plain text */
    }
    toast.error(message);
  };

  const gmailM = useMutation({
    mutationFn: (v: Record<string, string>) =>
      saveGmail({ data: { address: v["address"], password: v["password"] } }),
    onSuccess: () => {
      toast.success("Gmail connected");
      onClose();
    },
    onError,
  });
  const waM = useMutation({
    mutationFn: (v: Record<string, string>) => saveWhatsApp({ data: v }),
    onSuccess: () => {
      toast.success("WhatsApp connected");
      onClose();
    },
    onError,
  });
  const saveSignature = useServerFn(setInboxSignature);
  const signatureM = useMutation({
    mutationFn: (text: string) => saveSignature({ data: { text } }),
    onSuccess: () => toast.success("Signature saved"),
    onError,
  });
  const getPreview = useServerFn(previewInboxEmail);
  const previewM = useMutation({
    mutationFn: (text: string) => getPreview({ data: { signature: text } }),
    onError,
  });
  const removeM = useMutation({
    mutationFn: (channel: "gmail" | "whatsapp") => remove({ data: { channel } }),
    onSuccess: () => {
      toast.success("Disconnected. Your saved conversations stay here.");
      onClose();
    },
    onError,
  });
  const setup = useQuery({
    queryKey: ["inbox-wa-setup"],
    queryFn: () => getSetup({}),
    enabled: waOpen && !whatsapp,
    staleTime: Infinity,
  });
  const askRemove = (channel: "gmail" | "whatsapp", name: string) => {
    if (
      confirm(`Disconnect ${name}? Saved conversations stay, but new messages stop arriving here.`)
    )
      removeM.mutate(channel);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <button className={`${plain} mb-5`} onClick={onClose}>
        <ArrowLeft className="h-4 w-4" /> Back to inbox
      </button>
      <AdminPageHeader
        title="Connections"
        description="Your keys are encrypted and are never shown again, not even here."
      />

      <AdminCard className="mb-6 p-5 sm:p-6">
        <h2 className="text-lg">Gmail</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Free. Emails from guests appear here, and your replies are sent from your own address.
        </p>
        {gmail ? (
          <>
            <Connected
              text={gmail}
              busy={removeM.isPending}
              onRemove={() => askRemove("gmail", "Gmail")}
            />
            <form
              className="mt-5 border-t border-border pt-5"
              onSubmit={(e) => signatureM.mutate(values(e)["signature"] ?? "")}
            >
              <label className="block text-sm font-medium">
                Signature
                <textarea
                  name="signature"
                  rows={4}
                  maxLength={600}
                  defaultValue={signature}
                  placeholder={"TukTuk24 Lisbon\n+351 922 024 690\ntuktuk24lisbon.com"}
                  className="mt-1 block w-full rounded-lg border border-border p-3 text-base sm:text-sm"
                />
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  Added under every email your team sends from this inbox.
                </span>
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className={plain} disabled={signatureM.isPending}>
                  {signatureM.isPending ? "Saving…" : "Save signature"}
                </button>
                <button
                  type="button"
                  className={plain}
                  disabled={previewM.isPending}
                  onClick={(e) =>
                    previewM.mutate(
                      String(new FormData(e.currentTarget.form!).get("signature") ?? ""),
                    )
                  }
                >
                  {previewM.isPending ? "Loading…" : "See how emails look"}
                </button>
              </div>
            </form>
            {previewM.data && (
              <iframe
                title="Example of an email to a guest"
                sandbox=""
                srcDoc={previewM.data.html}
                className="mt-4 h-[560px] w-full rounded-lg border border-border bg-white"
              />
            )}
          </>
        ) : (
          <>
            <ol className="mb-5 list-decimal space-y-2 pl-5 text-sm">
              <li>
                Turn on{" "}
                <Out href="https://myaccount.google.com/signinoptions/twosv">
                  2-Step Verification
                </Out>{" "}
                for this Google account.
              </li>
              <li>
                Open <Out href="https://myaccount.google.com/apppasswords">App passwords</Out>, type
                the name TukTuk24 and press Create.
              </li>
              <li>Copy the 16 letters Google shows and paste them below.</li>
            </ol>
            <form className="space-y-4" onSubmit={(e) => gmailM.mutate(values(e))}>
              <Field label="Gmail address" name="address" type="email" />
              <Field
                label="App password"
                name="password"
                type="password"
                hint="16 letters. This is not your normal Google password."
              />
              <button className={primary} disabled={gmailM.isPending}>
                {gmailM.isPending ? "Checking with Google…" : "Connect Gmail"}
              </button>
            </form>
          </>
        )}
      </AdminCard>

      <AdminCard className="p-5 sm:p-6">
        <h2 className="text-lg">WhatsApp</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">
          Uses Meta's WhatsApp Business Platform.
        </p>
        {whatsapp ? (
          <Connected
            text={whatsapp}
            busy={removeM.isPending}
            onRemove={() => askRemove("whatsapp", "WhatsApp")}
          />
        ) : (
          <>
            <div className="mb-5 rounded-lg bg-muted p-4 text-sm">
              <p className="font-semibold">Free for a small team: use the WhatsApp Business app</p>
              <p className="mt-1">
                On your main phone open WhatsApp Business, then Linked devices, and link up to 4 of
                your team's phones or computers. Everyone keeps the same number and gets its
                messages. You do not need the setup below for that.
              </p>
            </div>
            <div className="mb-5 rounded-lg bg-muted p-4 text-sm">
              <p className="font-semibold">To receive WhatsApp in this inbox instead</p>
              <ul className="mt-2 list-disc space-y-1.5 pl-5">
                <li>
                  Use a separate phone number. A number connected this way normally stops working in
                  the WhatsApp app on your phone.
                </li>
                <li>
                  Meta asks for a payment card. The first 1,000 replies each month are free, then
                  Meta charges for each one.
                </li>
                <li>You can only reply within 24 hours of the guest's last message.</li>
              </ul>
            </div>
            {!waOpen ? (
              <button className={plain} onClick={() => setWaOpen(true)}>
                Set up WhatsApp
              </button>
            ) : (
              <>
                <p className="mb-2 text-sm">
                  1. In <Out href="https://developers.facebook.com/apps">Meta for Developers</Out>,
                  create a Business app with WhatsApp, then enter your keys from there:
                </p>
                <form className="space-y-4" onSubmit={(e) => waM.mutate(values(e))}>
                  <Field label="Phone number ID" name="phone_number_id" />
                  <Field label="WhatsApp Business Account ID" name="business_account_id" />
                  <Field
                    label="Permanent access token"
                    name="token"
                    type="password"
                    hint="From a system user. The temporary token stops working after a day."
                  />
                  <Field
                    label="App secret"
                    name="app_secret"
                    type="password"
                    hint="In your Meta app: App settings, then Basic."
                  />
                  <div className="space-y-2">
                    <p className="text-sm">
                      2. In your Meta app, open WhatsApp, then Configuration. Paste these two values
                      and subscribe to <strong>messages</strong>:
                    </p>
                    {setup.data ? (
                      <>
                        <CopyRow label="Callback URL" value={setup.data.url} />
                        <CopyRow label="Verify token" value={setup.data.token} />
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {setup.isError ? setup.error.message : "Loading…"}
                      </p>
                    )}
                  </div>
                  <button className={primary} disabled={waM.isPending}>
                    {waM.isPending ? "Checking with Meta…" : "Connect WhatsApp"}
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </AdminCard>
    </div>
  );
}
