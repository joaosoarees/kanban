"use client";

import { CircleAlert, Loader2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { SearchResultRow } from "@/features/search/components/search-result-row";
import {
  useSearchResults,
  type SearchResultsState,
} from "@/features/search/hooks/use-search-results";
import type { CardSearchPage } from "@/features/search/lib/card-search";

function useFocusFirstNew(results: SearchResultsState) {
  const listRef = useRef<HTMLUListElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const firstNewRef = useRef<number | null>(null);
  const shown = results.cards.length;
  const isLoading = results.more === "loading";

  useEffect(() => {
    const index = firstNewRef.current;
    if (index === null || isLoading) {
      return;
    }
    firstNewRef.current = null;
    const focused = document.activeElement;
    const keptFocus =
      focused === null ||
      focused === document.body ||
      focused === moreButtonRef.current;
    if (keptFocus) {
      listRef.current?.children[index]?.querySelector("a")?.focus();
    }
  }, [isLoading]);

  return {
    listRef,
    moreButtonRef,
    loadMore: () => {
      firstNewRef.current = shown;
      void results.loadMore();
    },
  };
}

type SearchResultListProps = {
  text: string;
  firstPage: CardSearchPage;
};

export function SearchResultList({ text, firstPage }: SearchResultListProps) {
  const results = useSearchResults(text, firstPage);
  const { listRef, moreButtonRef, loadMore } = useFocusFirstNew(results);
  const isLoading = results.more === "loading";

  return (
    <section aria-label="Resultados">
      <ul
        ref={listRef}
        className="flex flex-col gap-0.5 rounded-xl border bg-card p-1.5"
      >
        {results.cards.map((card) => (
          <SearchResultRow key={card.id} card={card} />
        ))}
      </ul>
      {results.hasMore && (
        <div className="flex min-h-[52px] flex-wrap items-center justify-center gap-2.5 pt-2.5 pb-1">
          <Button
            ref={moreButtonRef}
            variant="outline"
            disabled={isLoading}
            focusableWhenDisabled
            onClick={loadMore}
            className="h-11 min-w-[132px] text-[13px] aria-disabled:pointer-events-none aria-disabled:opacity-50 sm:h-8"
          >
            {isLoading && (
              <Loader2
                aria-hidden
                className="animate-spin motion-reduce:animate-none"
              />
            )}
            {isLoading ? "Carregando…" : "Ver mais"}
          </Button>
          {results.more === "failed" && (
            <span
              role="alert"
              className="flex items-center gap-1.5 text-[13px] text-danger-text"
            >
              <CircleAlert aria-hidden className="size-3.5 shrink-0" />
              Não foi possível carregar.
            </span>
          )}
        </div>
      )}
    </section>
  );
}
