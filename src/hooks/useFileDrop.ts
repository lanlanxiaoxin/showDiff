import { useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { filterDropPaths } from "../api";

export type DropSide = "left" | "right";

export interface FileDropState {
  active: boolean;
  hoverSide: DropSide | null;
}

export interface FileDropResult {
  leftPath: string;
  rightPath: string;
}

function logicalX(physicalX: number): number {
  const ratio = window.devicePixelRatio || 1;
  return physicalX / ratio;
}

function sideFromX(x: number): DropSide {
  return x < window.innerWidth / 2 ? "left" : "right";
}

function assignPaths(
  files: string[],
  dropX: number,
  currentLeft: string,
  currentRight: string,
): FileDropResult {
  if (files.length >= 2) {
    return { leftPath: files[0], rightPath: files[1] };
  }

  const file = files[0];
  const side = sideFromX(dropX);

  if (side === "left") {
    return {
      leftPath: file,
      rightPath: currentRight,
    };
  }
  return {
    leftPath: currentLeft,
    rightPath: file,
  };
}

interface Options {
  enabled?: boolean;
  leftPath: string;
  rightPath: string;
  onDrop: (result: FileDropResult) => void;
  onError?: (message: string) => void;
}

export function useFileDrop({
  enabled = true,
  leftPath,
  rightPath,
  onDrop,
  onError,
}: Options) {
  const [state, setState] = useState<FileDropState>({
    active: false,
    hoverSide: null,
  });

  useEffect(() => {
    if (!enabled) return;

    let unlisten: (() => void) | undefined;

    getCurrentWebview()
      .onDragDropEvent(async (event) => {
        const payload = event.payload;

        if (payload.type === "enter" || payload.type === "over") {
          const x = logicalX(payload.position.x);
          setState({ active: true, hoverSide: sideFromX(x) });
          return;
        }

        if (payload.type === "leave") {
          setState({ active: false, hoverSide: null });
          return;
        }

        if (payload.type === "drop") {
          setState({ active: false, hoverSide: null });

          try {
            const files = await filterDropPaths(payload.paths);
            const x = logicalX(payload.position.x);
            const result = assignPaths(files, x, leftPath, rightPath);
            onDrop(result);
          } catch (e) {
            onError?.(String(e));
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        /* 非 Tauri 环境（如纯浏览器预览）忽略 */
      });

    return () => {
      unlisten?.();
    };
  }, [enabled, leftPath, rightPath, onDrop, onError]);

  return state;
}
