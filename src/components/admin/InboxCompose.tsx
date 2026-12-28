import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AttachButton, PickedFile, nearTop } from "@/components/admin/inbox-ui";
import { sendNewEmail } from "@/lib/inbox.functions";
import type { InboxFile } from "@/lib/inbox/files";

const field = "mt-1 h-11 w-full rounded-lg border border-border px-3 text-sm";

export function InboxCompose({
  from,
  to = "",
  subject = "",
  text = "",
  onClose,
  onSent,
}: {
  from: string;
  to?: string;
  subject?: string;
  text?: string;
  onClose: () => void;
  onSent: (chatId: string | null) => void;
}) {
  const send = useServerFn(sendNewEmail);
  const [f, setF] = useState({ to, subject, text });
  const [file, setFile] = useState<InboxFile | null>(null);
  const [preparing, setPreparing] = useState(false);
  const mail = useMutation({
    mutationFn: () => send({ data: { ...f, file: file as never } }),
    onSuccess: (r) => {
      if (r.saved) toast.success("Sent", nearTop);
      else toast.warning("Sent, but it could not be saved here. Do not send it again.", nearTop);
      onSent(r.id);
    },
    onError: (e: Error) => toast.error(e.message, nearTop),
  });
  const close = () => {
    if (mail.isPending) return;
    if ((f.text.trim() !== text.trim() || file) && !confirm("Discard this email?")) return;
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New email</DialogTitle>
          <DialogDescription>From {from}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!mail.isPending && !preparing) mail.mutate();
          }}
        >
          <label className="block text-sm font-medium">
            To
            <input
              type="email"
              required
              maxLength={200}
              value={f.to}
              onChange={(e) => setF({ ...f, to: e.target.value })}
              className={field}
            />
          </label>
          <label className="block text-sm font-medium">
            Subject
            <input
              required
              maxLength={200}
              value={f.subject}
              onChange={(e) => setF({ ...f, subject: e.target.value })}
              className={field}
            />
          </label>
          <label className="block text-sm font-medium">
            Message
            <textarea
              required
              rows={8}
              maxLength={20000}
              value={f.text}
              onChange={(e) => setF({ ...f, text: e.target.value })}
              className="mt-1 block w-full rounded-lg border border-border p-3 text-base sm:text-sm"
            />
          </label>
          {file && <PickedFile file={file} onRemove={() => setFile(null)} />}
          <div className="flex items-center justify-between">
            <AttachButton onPick={setFile} onBusy={setPreparing} />
            <button
              disabled={mail.isPending || preparing || !f.text.trim()}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              <Send className="h-4 w-4" /> {mail.isPending ? "Sending…" : "Send email"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
