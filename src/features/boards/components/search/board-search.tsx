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
  const [isFieldOpen, setIsFieldOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const { status, foundIds, retry } = useDescriptionSearch(
    workspaceId,
    boardId,
    text,
  );
  const words = useMemo(() => boardSearchWords(text), [text]);

  const openField = useCallback(() => {
    setIsFieldOpen(true);
    setFocusRequest((count) => count + 1);
  }, []);

  const closeField = useCallback(() => {
    setIsFieldOpen(false);
  }, []);

  const retryAndFocus = useCallback(() => {
    retry();
    setFocusRequest((count) => count + 1);
  }, [retry]);

  const clear = useCallback(() => {
    setText("");
    setIsFieldOpen(false);
    setFocusRequest((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({
      text,
      words,
      status,
      foundIds,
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
