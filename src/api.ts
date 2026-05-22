import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type {
  AiSettings,
  AiSettingsView,
  BuiltContext,
  ContextSettings,
  DiffResult,
  FolderPairEntry,
  ProviderPreset,
  StreamChunkEvent,
} from "./types";

export async function filterDropPaths(paths: string[]): Promise<string[]> {
  return invoke("filter_drop_paths", { paths });
}

export async function computeDiff(
  leftPath: string,
  rightPath: string,
): Promise<DiffResult> {
  return invoke("compute_diff", { leftPath, rightPath });
}

export async function getDiffResult(): Promise<DiffResult | null> {
  return invoke("get_diff_result");
}

export async function previewHunkContext(
  hunkId: string,
): Promise<BuiltContext> {
  return invoke("preview_hunk_context", { hunkId });
}

export async function analyzeHunk(hunkId: string): Promise<string> {
  return invoke("analyze_hunk", { hunkId });
}

export async function chatHunk(
  hunkId: string,
  message: string,
): Promise<string> {
  return invoke("chat_hunk", { hunkId, message });
}

export function onAiStream(
  handler: (event: StreamChunkEvent) => void,
): Promise<() => void> {
  return listen<StreamChunkEvent>("ai-stream", (e) => handler(e.payload));
}

export async function getAiSettings(): Promise<AiSettingsView> {
  return invoke("get_ai_settings");
}

/** Tauri IPC 嵌套对象使用 camelCase 字段名 */
function settingsForInvoke(settings: AiSettings) {
  return {
    provider: settings.provider,
    baseUrl: settings.base_url,
    model: settings.model,
    temperature: settings.temperature,
    maxTokens: settings.max_tokens,
  };
}

export async function saveAiSettings(
  settings: AiSettings,
  apiKey: string | null,
  privacyAcknowledged: boolean,
): Promise<void> {
  return invoke("save_ai_settings", {
    settings: settingsForInvoke(settings),
    apiKey,
    privacyAcknowledged,
  });
}

export async function getContextSettings(): Promise<ContextSettings> {
  return invoke("get_context_settings");
}

export async function saveContextSettings(
  settings: ContextSettings,
): Promise<void> {
  return invoke("save_context_settings", { settings });
}

export async function listProviderPresets(): Promise<ProviderPreset[]> {
  return invoke("list_provider_presets_cmd");
}

export async function listFolderPairs(
  leftDir: string,
  rightDir: string,
): Promise<FolderPairEntry[]> {
  return invoke("list_folder_pairs", { leftDir, rightDir });
}

export async function computeFolderDiff(
  relativePath: string,
): Promise<DiffResult> {
  return invoke("compute_folder_diff", { relativePath });
}

export function parseAnalysisJson(text: string) {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
  } catch {
    /* plain text response */
  }
  return null;
}
