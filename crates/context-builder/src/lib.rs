mod tree_sitter_clip;

use diff_core::{lines_from_content, DiffHunk, DiffResult, HunkKind};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileTypeInfo {
    pub kind: String,
    pub language: String,
    pub supports_ai: bool,
}

pub trait FileTypeHandler {
    fn kind(&self) -> &str;
    fn supports_ai(&self) -> bool;
    fn context_line_count(&self, default: usize) -> usize;
}

pub struct CodeHandler;
pub struct TextHandler;
pub struct StructuredHandler;
pub struct BinaryHandler;

impl FileTypeHandler for CodeHandler {
    fn kind(&self) -> &str {
        "code"
    }
    fn supports_ai(&self) -> bool {
        true
    }
    fn context_line_count(&self, default: usize) -> usize {
        default
    }
}

impl FileTypeHandler for TextHandler {
    fn kind(&self) -> &str {
        "text"
    }
    fn supports_ai(&self) -> bool {
        true
    }
    fn context_line_count(&self, default: usize) -> usize {
        default
    }
}

impl FileTypeHandler for StructuredHandler {
    fn kind(&self) -> &str {
        "structured"
    }
    fn supports_ai(&self) -> bool {
        true
    }
    fn context_line_count(&self, default: usize) -> usize {
        default
    }
}

impl FileTypeHandler for BinaryHandler {
    fn kind(&self) -> &str {
        "binary"
    }
    fn supports_ai(&self) -> bool {
        false
    }
    fn context_line_count(&self, _: usize) -> usize {
        0
    }
}

pub fn handler_for_kind(kind: &str) -> Box<dyn FileTypeHandler> {
    match kind {
        "code" => Box::new(CodeHandler),
        "structured" => Box::new(StructuredHandler),
        "binary" => Box::new(BinaryHandler),
        _ => Box::new(TextHandler),
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuiltContext {
    pub hunk_id: String,
    pub system_prompt: String,
    pub user_prompt: String,
    pub supports_ai: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContextSettings {
    pub context_lines: usize,
}

impl Default for ContextSettings {
    fn default() -> Self {
        Self { context_lines: 20 }
    }
}

pub struct ContextBuilder {
    pub settings: ContextSettings,
}

impl ContextBuilder {
    pub fn new(settings: ContextSettings) -> Self {
        Self { settings }
    }

    pub fn build(&self, result: &DiffResult, hunk: &DiffHunk) -> BuiltContext {
        let handler = handler_for_kind(&result.file_kind);
        let ctx_lines = handler.context_line_count(self.settings.context_lines);

        let system_prompt = SYSTEM_PROMPT.to_string();
        let user_prompt = if handler.supports_ai() {
            build_user_prompt(result, hunk, ctx_lines)
        } else {
            "Binary files cannot be analyzed with AI.".to_string()
        };

        BuiltContext {
            hunk_id: hunk.id.clone(),
            system_prompt,
            user_prompt,
            supports_ai: handler.supports_ai() && hunk.kind != HunkKind::Equal,
        }
    }

    pub fn build_chat_messages(
        &self,
        result: &DiffResult,
        hunk: &DiffHunk,
        history: &[(String, String)],
        user_message: &str,
    ) -> (String, String) {
        let base = self.build(result, hunk);
        let mut user_prompt = base.user_prompt.clone();
        user_prompt.push_str("\n\n--- Conversation ---\n");
        for (role, content) in history {
            user_prompt.push_str(&format!("{role}: {content}\n"));
        }
        user_prompt.push_str(&format!("user: {user_message}\n"));
        (base.system_prompt, user_prompt)
    }
}

const SYSTEM_PROMPT: &str = r#"You are a code review assistant analyzing a specific diff hunk.
Respond in the same language as the user's question (default: Chinese if unclear).

Rules:
1. Only reference symbols and lines present in the provided hunk and context.
2. State whether the change likely affects runtime behavior vs formatting/rename only.
3. Be concise in summaries; expand only when asked.

For the first analysis, respond with JSON:
{
  "summary": "brief description",
  "change_type": "logic|format|rename|uncertain",
  "risks": ["..."],
  "questions_for_reviewer": ["..."]
}

For follow-up questions, respond in plain text."#;

fn build_user_prompt(result: &DiffResult, hunk: &DiffHunk, ctx_lines: usize) -> String {
    let left_hunk = lines_from_content(
        &result.left_content,
        hunk.left_start,
        hunk.left_end.max(hunk.left_start),
    );
    let right_hunk = lines_from_content(
        &result.right_content,
        hunk.right_start,
        hunk.right_end.max(hunk.right_start),
    );

    let left_ctx = extract_context(&result.left_content, hunk.left_start, hunk.left_end, ctx_lines);
    let right_ctx =
        extract_context(&result.right_content, hunk.right_start, hunk.right_end, ctx_lines);

    format!(
        r#"Compare these two file versions.

Left file: {}
Right file: {}
Language: {}
File kind: {}
Hunk kind: {:?}
Left lines: {}-{}
Right lines: {}-{}

--- Left hunk ---
{}
--- Right hunk ---
{}
--- Left context (±{ctx_lines} lines) ---
{}
--- Right context (±{ctx_lines} lines) ---
{}"#,
        result.left_path,
        result.right_path,
        result.language,
        result.file_kind,
        hunk.kind,
        hunk.left_start,
        hunk.left_end,
        hunk.right_start,
        hunk.right_end,
        format_numbered(&left_hunk, hunk.left_start),
        format_numbered(&right_hunk, hunk.right_start),
        left_ctx,
        right_ctx,
    )
}

fn extract_context(content: &str, start: usize, end: usize, padding: usize) -> String {
    if start == 0 {
        return String::new();
    }
    let line_count = content.lines().count();
    let start_idx = start.saturating_sub(1).saturating_sub(padding);
    let end_idx = (end.max(start)).saturating_add(padding).min(line_count);
    let lines: Vec<String> = content
        .lines()
        .enumerate()
        .filter(|(i, _)| *i >= start_idx && *i < end_idx)
        .map(|(_, l)| l.to_string())
        .collect();
    format_numbered(&lines, start_idx + 1)
}

fn format_numbered(lines: &[String], start_line: usize) -> String {
    lines
        .iter()
        .enumerate()
        .map(|(i, l)| format!("{:>6}| {}", start_line + i, l))
        .collect::<Vec<_>>()
        .join("\n")
}
