import type { Metadata } from "next";
import { Suspense } from "react";
import {
  boardSearchQuerySchema,
  serverSearchWords,
} from "@/features/boards/lib/board-search";
import { SearchForm } from "@/features/search/components/search-form";
import { SearchResultList } from "@/features/search/components/search-result-list";
import {
  NoSearchResults,
  SearchFailure,
  SearchFieldSkeleton,
  SearchIntro,
  SearchResultsSkeleton,
} from "@/features/search/components/search-states";
import { searchCards } from "@/features/search/server/queries";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Buscar" };

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-1">
        <h1 className="text-[22px] font-semibold tracking-tight sm:text-[26px]">
          Buscar
        </h1>
        <p className="text-sm text-muted-foreground">
          Cards de todos os seus workspaces, dos mais novos para os mais
          antigos.
        </p>
      </div>
      <Suspense
        fallback={
          <>
            <SearchFieldSkeleton />
            <SearchResultsSkeleton />
          </>
        }
      >
        <SearchArea searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SearchArea({
  searchParams,
}: Pick<PageProps<"/search">, "searchParams">) {
  await requireUser();
  const { q } = await searchParams;
  const text = typeof q === "string" ? q : "";
  const query = boardSearchQuerySchema.safeParse(text);

  return (
    <>
      <SearchForm
        key={`form:${text}`}
        initialText={text}
        invalid={!query.success && text.trim() !== ""}
      />
      {query.success ? (
        <Suspense
          key={`results:${query.data}`}
          fallback={<SearchResultsSkeleton />}
        >
          <SearchResults text={query.data} />
        </Suspense>
      ) : (
        <SearchIntro />
      )}
    </>
  );
}

async function loadFirstPage(userId: string, text: string) {
  try {
    return await searchCards(userId, serverSearchWords(text));
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function SearchResults({ text }: { text: string }) {
  const user = await requireUser();
  const page = await loadFirstPage(user.id, text);

  if (page === null) {
    return <SearchFailure />;
  }
  if (page.cards.length === 0) {
    return <NoSearchResults text={text} />;
  }
  return <SearchResultList key={text} text={text} firstPage={page} />;
}
