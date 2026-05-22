use serde::{Deserialize, Serialize};
use similar::{DiffTag, TextDiff};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum HunkKind {
    Equal,
    Delete,
    Insert,
    Modify,
}

/// A single change region (non-equal only in API responses).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffHunk {
    pub id: String,
    pub kind: HunkKind,
    pub left_start: usize,
    pub left_end: usize,
    pub right_start: usize,
    pub right_end: usize,
    /// Short preview for the changes list (first meaningful line).
    pub preview: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffStats {
    pub total_changes: usize,
    pub inserts: usize,
    pub deletes: usize,
    pub modifies: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiffResult {
    pub left_path: String,
    pub right_path: String,
    pub left_content: String,
    pub right_content: String,
    pub left_line_count: usize,
    pub right_line_count: usize,
    pub hunks: Vec<DiffHunk>,
    pub stats: DiffStats,
    pub language: String,
    pub file_kind: String,
}

pub fn compute_line_diff(left_path: &str, right_path: &str, left: &str, right: &str) -> DiffResult {
    let left_line_count = left.lines().count();
    let right_line_count = right.lines().count();

    let diff = TextDiff::from_lines(left, right);
    let mut raw_hunks = Vec::new();

    for op in diff.ops() {
        let tag = op.tag();
        let old_range = op.old_range();
        let new_range = op.new_range();

        let (kind, left_start, left_end, right_start, right_end) = match tag {
            DiffTag::Equal => (
                HunkKind::Equal,
                old_range.start + 1,
                old_range.end,
                new_range.start + 1,
                new_range.end,
            ),
            DiffTag::Delete => (
                HunkKind::Delete,
                old_range.start + 1,
                old_range.end,
                new_range.start,
                new_range.start,
            ),
            DiffTag::Insert => (
                HunkKind::Insert,
                old_range.start,
                old_range.start,
                new_range.start + 1,
                new_range.end,
            ),
            DiffTag::Replace => (
                HunkKind::Modify,
                old_range.start + 1,
                old_range.end,
                new_range.start + 1,
                new_range.end,
            ),
        };

        if kind == HunkKind::Equal {
            continue;
        }

        let preview =
            extract_preview(left, right, &kind, left_start, left_end, right_start, right_end);

        raw_hunks.push(DiffHunk {
            id: format!("hunk-{}-{}", left_start, right_start),
            kind,
            left_start,
            left_end,
            right_start,
            right_end,
            preview,
        });
    }

    let hunks = merge_modify_hunks(raw_hunks, left, right);
    let stats = compute_stats(&hunks);

    let ext = std::path::Path::new(left_path)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("");

    DiffResult {
        left_path: left_path.to_string(),
        right_path: right_path.to_string(),
        left_content: left.to_string(),
        right_content: right.to_string(),
        left_line_count,
        right_line_count,
        hunks,
        stats,
        language: detect_language(ext),
        file_kind: detect_file_kind(ext),
    }
}

fn extract_preview(
    left: &str,
    right: &str,
    kind: &HunkKind,
    left_start: usize,
    _left_end: usize,
    right_start: usize,
    _right_end: usize,
) -> String {
    let line = match kind {
        HunkKind::Insert => line_at(right, right_start),
        HunkKind::Delete => line_at(left, left_start),
        _ => line_at(left, left_start).or_else(|| line_at(right, right_start)),
    };
    truncate_preview(line.unwrap_or_default())
}

fn line_at(content: &str, line_no: usize) -> Option<String> {
    if line_no == 0 {
        return None;
    }
    content.lines().nth(line_no - 1).map(|s| s.to_string())
}

fn truncate_preview(s: String) -> String {
    const MAX: usize = 120;
    if s.chars().count() <= MAX {
        s
    } else {
        format!("{}…", s.chars().take(MAX).collect::<String>())
    }
}

fn merge_modify_hunks(hunks: Vec<DiffHunk>, _left: &str, _right: &str) -> Vec<DiffHunk> {
    let mut result = Vec::new();
    let mut i = 0;
    while i < hunks.len() {
        if i + 1 < hunks.len()
            && hunks[i].kind == HunkKind::Delete
            && hunks[i + 1].kind == HunkKind::Insert
        {
            let del = &hunks[i];
            let ins = &hunks[i + 1];
            let preview = if !ins.preview.is_empty() {
                ins.preview.clone()
            } else {
                del.preview.clone()
            };
            result.push(DiffHunk {
                id: format!("hunk-{}-{}", del.left_start, ins.right_start),
                kind: HunkKind::Modify,
                left_start: del.left_start,
                left_end: del.left_end,
                right_start: ins.right_start,
                right_end: ins.right_end,
                preview,
            });
            i += 2;
        } else {
            result.push(hunks[i].clone());
            i += 1;
        }
    }
    result
}

fn compute_stats(hunks: &[DiffHunk]) -> DiffStats {
    let mut inserts = 0;
    let mut deletes = 0;
    let mut modifies = 0;
    for h in hunks {
        match h.kind {
            HunkKind::Insert => inserts += 1,
            HunkKind::Delete => deletes += 1,
            HunkKind::Modify => modifies += 1,
            HunkKind::Equal => {}
        }
    }
    DiffStats {
        total_changes: hunks.len(),
        inserts,
        deletes,
        modifies,
    }
}

pub fn diff_hunks_only(result: &DiffResult) -> Vec<&DiffHunk> {
    result.hunks.iter().collect()
}

pub fn find_hunk<'a>(result: &'a DiffResult, hunk_id: &str) -> Option<&'a DiffHunk> {
    result.hunks.iter().find(|h| h.id == hunk_id)
}

/// Extract numbered lines from file content for a 1-based inclusive line range.
pub fn lines_from_content(content: &str, start: usize, end: usize) -> Vec<String> {
    if start == 0 || end == 0 {
        return Vec::new();
    }
    let start_idx = start.saturating_sub(1);
    let end_idx = end.max(start);
    content
        .lines()
        .enumerate()
        .filter(|(i, _)| *i >= start_idx && *i < end_idx)
        .map(|(_, l)| l.to_string())
        .collect()
}

fn detect_language(ext: &str) -> String {
    match ext.to_lowercase().as_str() {
        "ts" | "tsx" => "typescript",
        "js" | "jsx" => "javascript",
        "py" => "python",
        "rs" => "rust",
        "json" => "json",
        "yaml" | "yml" => "yaml",
        "md" => "markdown",
        "toml" => "toml",
        "html" => "html",
        "css" => "css",
        "go" => "go",
        "java" => "java",
        "cpp" | "cc" | "h" => "cpp",
        _ => "plaintext",
    }
    .to_string()
}

fn detect_file_kind(ext: &str) -> String {
    match ext.to_lowercase().as_str() {
        "ts" | "tsx" | "js" | "jsx" | "py" | "rs" | "go" | "java" | "cpp" | "cc" | "h" | "cs"
        | "rb" | "php" => "code",
        "json" | "yaml" | "yml" | "toml" | "xml" => "structured",
        "md" | "txt" | "rst" => "text",
        "png" | "jpg" | "jpeg" | "gif" | "pdf" | "exe" | "dll" | "zip" => "binary",
        _ => "text",
    }
    .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_single_line_change() {
        let result = compute_line_diff("a.txt", "b.txt", "line1\nline2\n", "line1\nLINE2\n");
        assert_eq!(result.hunks.len(), 1);
        assert!(result.left_content.contains("line2"));
        assert!(!result.hunks[0].preview.is_empty());
    }

    #[test]
    fn skips_equal_hunks() {
        let result = compute_line_diff("a.txt", "b.txt", "same\n", "same\n");
        assert!(result.hunks.is_empty());
    }
}
