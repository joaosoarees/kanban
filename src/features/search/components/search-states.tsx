import { Search, SearchX } from "lucide-react";
import Link from "next/link";
import { linkButton } from "@/components/button-styles";
import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { RetryButton } from "@/features/boards/components/board/retry-button";
import { SEARCH_PATH } from "@/features/search/lib/card-search";

const REGION_HEIGHT = "min-h-[382px] justify-center";

export function SearchIntro() {
  return (
    <EmptyState
      icon={Search}
      className={REGION_HEIGHT}
      title="Busque em todos os seus workspaces"
      description="Digite pelo menos 2 caracteres e aperte Enter. Os cards aparecem com o workspace, o quadro e a coluna em que estão."
    />
  );
}

export function NoSearchResults({ text }: { text: string }) {
  return (
    <div className="wrap-anywhere">
      <EmptyState
        icon={SearchX}
        className={REGION_HEIGHT}
        title={`Nenhum card com “${text}”`}
        description="A busca olha o título e a descrição dos cards de todos os seus workspaces. Confira a grafia ou tente uma palavra só."
        action={
          <Link
            href={SEARCH_PATH}
            className={linkButton("default", "h-11 px-4 sm:h-9")}
          >
            Limpar busca
          </Link>
        }
      />
    </div>
  );
}

export function SearchFailure() {
  return (
    <div
      role="alert"
      className="flex min-h-[382px] flex-col items-center justify-center gap-3 rounded-xl border bg-card px-6 text-center"
    >
      <p className="text-sm/[21px] text-fg-secondary">
        Não foi possível buscar os cards.
      </p>
      <RetryButton />
    </div>
  );
}

const SKELETON_ROWS = [
  { id: "first", title: "w-[58%]", meta: "w-[42%]" },
  { id: "second", title: "w-[74%]", meta: "w-[36%]" },
  { id: "third", title: "w-[49%]", meta: "w-[52%]" },
  { id: "fourth", title: "w-[66%]", meta: "w-[40%]" },
  { id: "fifth", title: "w-[55%]", meta: "w-[47%]" },
  { id: "sixth", title: "w-[70%]", meta: "w-[33%]" },
];

export function SearchResultsSkeleton() {
  return (
    <output className="flex min-h-[382px] flex-col gap-0.5 rounded-xl border bg-card p-1.5">
      <span className="sr-only">Buscando cards…</span>
      {SKELETON_ROWS.map((row) => (
        <span
          key={row.id}
          aria-hidden
          className="flex h-15 flex-col justify-center gap-2.5 px-3"
        >
          <Skeleton className={`h-3.5 ${row.title} bg-muted-strong`} />
          <Skeleton className={`h-3 ${row.meta} bg-muted-strong`} />
        </span>
      ))}
    </output>
  );
}

export function SearchFieldSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-1.5">
      <Skeleton className="h-11 w-full rounded-lg bg-muted-strong sm:h-10" />
      <span className="h-[19px]" />
    </div>
  );
}
