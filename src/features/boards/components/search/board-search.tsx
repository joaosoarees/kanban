"use client";

import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  useDescriptionSearch,
  type DescriptionSearchStatus,
} from "@/features/boards/hooks/use-description-search";
import { boardSearchWords } from "@/features/boards/lib/board-search";

type BoardSearch = {
  text: string;
  words: readonly string[];
  status: DescriptionSearchStatus;
  foundIds: readonly string[];
  isSearching: boolean;
  isFieldOpen: boolean;
  focusRequest: number;
  changeText: (text: string) => void;
  openField: () => void;
  closeField: () => void;
  clear: () => void;
  retry: () => void;
};

const BoardSearchContext = createContext<BoardSearch | null>(null);

type BoardSearchProviderProps = {
  workspaceId: string;
  boardId: string;
  children: ReactNode;
};

export function BoardSearchProvider({
  workspaceId,
  boardId,
  children,
}: BoardSearchProviderProps) {
  const [text, setText] = useState("");
  const [isFieldRequested, setIsFieldRequested] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const { status, foundIds, retry } = useDescriptionSearch(
    workspaceId,
    boardId,
    text,
  );
  const words = useMemo(() => boardSearchWords(text), [text]);
  const isSearching = words.length > 0;
  const isFieldOpen = isFieldRequested || text !== "";

  const openField = useCallback(() => {
    setIsFieldRequested(true);
    setFocusRequest((count) => count + 1);
  }, []);

  const closeField = useCallback(() => {
    setIsFieldRequested(false);
  }, []);

  const retryAndFocus = useCallback(() => {
    retry();
    setFocusRequest((count) => count + 1);
  }, [retry]);

  const clear = useCallback(() => {
    setText("");
    setIsFieldRequested(false);
    setFocusRequest((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({
      text,
      words,
      status,
      foundIds,
      isSearching,
      isFieldOpen,
      focusRequest,
      changeText: setText,
      openField,
      closeField,
      clear,
      retry: retryAndFocus,
    }),
    [
      text,
      words,
      status,
      foundIds,
      isSearching,
      isFieldOpen,
      focusRequest,
      openField,
      closeField,
      clear,
      retryAndFocus,
    ],
  );

  return <BoardSearchContext value={value}>{children}</BoardSearchContext>;
}

export function useBoardSearch() {
  const search = use(BoardSearchContext);
  if (search === null) {
    throw new Error(
      "Cannot use `useBoardSearch` outside `BoardSearchProvider`.",
    );
  }
  return search;
}
