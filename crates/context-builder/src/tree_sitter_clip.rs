//! Phase 2 placeholder: tree-sitter context clipping for code hunks.
//!
//! When enabled, this module will expand/shrink context to function or block
//! boundaries instead of fixed line padding.

use diff_core::DiffHunk;

#[allow(dead_code)]
pub fn clip_hunk_context(_language: &str, hunk: &DiffHunk, padding: usize) -> (usize, usize) {
    // MVP: defer to line-based padding in ContextBuilder
    let start = hunk.left_start.saturating_sub(padding);
    let end = hunk.left_end.saturating_add(padding);
    (start, end)
}
