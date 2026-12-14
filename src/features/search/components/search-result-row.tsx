import { Check } from "lucide-react";
import Link from "next/link";
import { sidebarPaths } from "@/components/sidebar/sidebar-paths";
import { cardHref } from "@/features/boards/lib/card-url";
import type { CardSearchResult } from "@/features/search/lib/card-search";
import { WorkspaceTile } from "@/features/workspaces/components/workspace-tile";

function CompletedMark() {
  return (
    <span className="mr-1.5 inline-flex h-[22px] shrink-0 items-center gap-1 rounded-[5px] bg-success-bg pr-[7px] pl-1.5 align-middle text-[13px]/[22px] font-medium text-success-fg sm:mr-0">
      <Check aria-hidden className="size-3" strokeWidth={2.25} />
      Concluído
    </span>
  );
}

export function SearchResultRow({ card }: { card: CardSearchResult }) {
  const href = cardHref(
    sidebarPaths(card.workspace.slug).board(card.board.id),
    card.id,
  );

  return (
    <li>
      <Link
        href={href}
        className="flex min-h-11 flex-col gap-1 rounded-lg px-3 py-2.5 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden active:bg-muted-strong"
      >
        <span className="line-clamp-2 text-sm/5 font-medium text-pretty wrap-anywhere text-foreground">
          {card.title}
        </span>
        <span className="line-clamp-2 text-[13px]/[22px] text-fg-muted sm:flex sm:min-w-0 sm:items-center sm:gap-1.5 sm:whitespace-nowrap">
          {card.completed && <CompletedMark />}
          <WorkspaceTile
            name={card.workspace.name}
            slug={card.workspace.slug}
            className="mr-1.5 inline-flex size-4 rounded-[4px] align-[-3px] text-[10px] sm:mr-0"
          />
          <span className="sm:flex sm:min-w-0">
            <span className="sm:min-w-0 sm:truncate">
              {card.workspace.name} · {card.board.name}
            </span>
            <span className="sm:shrink-0">
              {" · "}
              {card.column.name}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}
