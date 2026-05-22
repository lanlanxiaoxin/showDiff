export type HunkKind = "equal" | "delete" | "insert" | "modify";

export interface DiffHunk {
  id: string;
  kind: HunkKind;
  left_start: number;
  left_end: number;
  right_start: number;
  right_end: number;
  preview: string;
}

export interface DiffStats {
  total_changes: number;
  inserts: number;
  deletes: number;
  modifies: number;
}

export interface DiffResult {
  left_path: string;
  right_path: string;
  left_content: string;
  right_content: string;
  left_line_count: number;
  right_line_count: number;
  hunks: DiffHunk[];
  stats: DiffStats;
  language: string;
  file_kind: string;
}

export type ProviderKind =
  | "open_ai_compatible"
  | "anthropic"
  | "ollama"
  | "deepseek"
  | "qwen";

export interface ProviderPreset {
  id: string;
  label: string;
  kind: string;
  base_url: string;
  model: string;
  requires_api_key: boolean;
}

export interface AiSettings {
  provider: ProviderKind;
  base_url: string;
  api_key: string;
  model: string;
  temperature: number;
  max_tokens: number;
}

export interface AiSettingsView {
  settings: AiSettings;
  privacy_acknowledged: boolean;
  has_api_key: boolean;
}

export interface ContextSettings {
  context_lines: number;
}

export interface BuiltContext {
  hunk_id: string;
  system_prompt: string;
  user_prompt: string;
  supports_ai: boolean;
}

export interface StreamChunkEvent {
  hunk_id: string;
  chunk: string;
  done: boolean;
  error?: string;
}

export interface AnalysisResult {
  summary?: string;
  change_type?: string;
  risks?: string[];
  questions_for_reviewer?: string[];
}

export interface FolderPairEntry {
  relative_path: string;
  left_path: string | null;
  right_path: string | null;
  status: string;
}

export type ViewMode = "split" | "unified";

export interface HunkAnalysisState {
  streaming: boolean;
  content: string;
  parsed?: AnalysisResult;
  error?: string;
}
