import { CircleCheck } from "lucide-react";

export function AccountDeletedNote() {
  return (
    <output className="mb-6 flex items-start gap-2.5 rounded-[10px] border bg-muted px-3.5 py-3 text-sm/5 text-fg-secondary">
      <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p>
        <strong className="font-semibold text-foreground">
          Sua conta foi excluída.
        </strong>{" "}
        Enviamos uma confirmação para o seu e-mail.
      </p>
    </output>
  );
}
