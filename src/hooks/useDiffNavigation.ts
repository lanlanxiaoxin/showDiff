import { useCallback, useEffect, useMemo, useState } from "react";
import type { DiffHunk, DiffResult } from "../types";
import type { editor as MonacoEditor } from "monaco-editor";

export interface DiffEditorPair {
  original: MonacoEditor.IStandaloneCodeEditor | null;
  modified: MonacoEditor.IStandaloneCodeEditor | null;
}

export function useDiffNavigation(diff: DiffResult | null) {
  const changes = useMemo(
    () => diff?.hunks.filter((h) => h.kind !== "equal") ?? [],
    [diff],
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [editors, setEditors] = useState<DiffEditorPair>({
    original: null,
    modified: null,
  });

  useEffect(() => {
    setActiveIndex(0);
  }, [diff?.left_path, diff?.right_path]);

  const activeHunk = changes[activeIndex] ?? null;

  const revealHunk = useCallback(
    (hunk: DiffHunk) => {
      const { original, modified } = editors;
      if (original && hunk.left_start > 0) {
        original.revealLineInCenter(hunk.left_start);
        original.setSelection({
          startLineNumber: hunk.left_start,
          startColumn: 1,
          endLineNumber: hunk.left_end || hunk.left_start,
          endColumn: 1,
        });
      }
      if (modified && hunk.right_start > 0) {
        modified.revealLineInCenter(hunk.right_start);
        modified.setSelection({
          startLineNumber: hunk.right_start,
          startColumn: 1,
          endLineNumber: hunk.right_end || hunk.right_start,
          endColumn: 1,
        });
      }
    },
    [editors],
  );

  const goToIndex = useCallback(
    (index: number) => {
      if (changes.length === 0) return;
      const next = ((index % changes.length) + changes.length) % changes.length;
      setActiveIndex(next);
      revealHunk(changes[next]);
    },
    [changes, revealHunk],
  );

  const goToNext = useCallback(() => goToIndex(activeIndex + 1), [activeIndex, goToIndex]);
  const goToPrev = useCallback(() => goToIndex(activeIndex - 1), [activeIndex, goToIndex]);

  const goToHunkId = useCallback(
    (hunkId: string) => {
      const idx = changes.findIndex((h) => h.id === hunkId);
      if (idx >= 0) goToIndex(idx);
    },
    [changes, goToIndex],
  );

  useEffect(() => {
    if (activeHunk && editors.original) {
      revealHunk(activeHunk);
    }
  }, [activeHunk, editors.original, editors.modified, revealHunk]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "F7" || (e.altKey && e.key === "ArrowDown")) {
        e.preventDefault();
        goToNext();
      }
      if (e.key === "F8" || (e.altKey && e.key === "ArrowUp")) {
        e.preventDefault();
        goToPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToNext, goToPrev]);

  return {
    changes,
    activeIndex,
    activeHunk,
    setEditors,
    goToNext,
    goToPrev,
    goToIndex,
    goToHunkId,
    revealHunk,
  };
}
