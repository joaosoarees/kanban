import Link from "next/link";
import { textLink } from "@/components/button-styles";
import type {
  DeletionPlan,
  WorkspaceRef,
} from "@/features/account/lib/account-deletion";
import { RoleBadge } from "@/features/workspaces/components/role-badge";
import { cn } from "@/lib/utils";

type GroupKind = "blocking" | "deleting" | "leaving";

type DeletionGroupProps = {
  kind: GroupKind;
  title: string;
  description: string;
  workspaces: WorkspaceRef[];
};

function WorkspaceAside({
  kind,
  workspace,
}: {
  kind: GroupKind;
  workspace: WorkspaceRef;
}) {
  if (kind === "blocking") {
    return (
      <Link
        href={`/w/${workspace.slug}/settings/members`}
        className={cn(textLink, "shrink-0 text-[13px]")}
      >
        Abrir membros
      </Link>
    );
  }
  if (kind === "leaving") {
    return <RoleBadge role={workspace.role} />;
  }
  return null;
}

function DeletionGroup({
  kind,
  title,
  description,
  workspaces,
}: DeletionGroupProps) {
  const danger = kind === "blocking";
  if (workspaces.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={title}
      className={cn(
        "flex flex-col gap-2",
        danger &&
          "rounded-[10px] border border-danger-border bg-danger-bg p-3 text-danger-text",
      )}
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        {title}
        <span className="rounded-full bg-muted px-1.5 text-xs font-normal text-muted-foreground">
          {workspaces.length}
        </span>
      </h3>
      <p
        className={cn(
          "text-[13px]/5 text-pretty",
          !danger && "text-muted-foreground",
        )}
      >
        {description}
      </p>
      <ul className="divide-y rounded-[10px] border bg-card text-foreground">
        {workspaces.map((workspace) => (
          <li
            key={workspace.id}
            className="flex items-center gap-2.5 px-3 py-2 text-sm/5"
          >
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-md bg-accent-strong text-[11px] font-semibold text-accent-foreground"
            >
              {workspace.name.charAt(0).toUpperCase()}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">
              {workspace.name}
            </span>
            <WorkspaceAside kind={kind} workspace={workspace} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DeletionGroups({ plan }: { plan: DeletionPlan }) {
  const isEmpty =
    plan.blocking.length + plan.deleting.length + plan.leaving.length === 0;

  if (isEmpty) {
    return (
      <p className="mt-4 text-[13px]/5 text-muted-foreground">
        Você não participa de nenhum workspace.
      </p>
    );
  }

  return (
    <div
      role="region"
      aria-label="Workspaces afetados"
      tabIndex={0}
      className="mt-4 -mr-2 flex max-h-[min(404px,45svh)] flex-col gap-4 overflow-y-auto rounded-md pr-2 outline-hidden focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <DeletionGroup
        kind="blocking"
        title="Você é o único dono"
        description="Passe a posse para outra pessoa ou exclua o workspace antes de excluir a conta."
        workspaces={plan.blocking}
      />
      <DeletionGroup
        kind="deleting"
        title="Excluídos com a conta"
        description="Só você está neles. Os quadros, os cards e os anexos somem junto."
        workspaces={plan.deleting}
      />
      <DeletionGroup
        kind="leaving"
        title="Você sai de"
        description="O que você escreveu neles continua lá."
        workspaces={plan.leaving}
      />
    </div>
  );
}
