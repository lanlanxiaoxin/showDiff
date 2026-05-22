//! Compare session model — shared by single-file and folder compare (Phase 2).
#![allow(dead_code)]

use diff_core::DiffResult;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompareSession {
    pub id: String,
    pub left_root: Option<String>,
    pub right_root: Option<String>,
    pub pairs: Vec<FilePair>,
    pub active_pair: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FilePair {
    pub relative_path: String,
    pub left_path: Option<String>,
    pub right_path: Option<String>,
    pub status: PairStatus,
    pub diff: Option<DiffResult>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PairStatus {
    Modified,
    LeftOnly,
    RightOnly,
    Identical,
}

impl CompareSession {
    pub fn new_single_file() -> Self {
        Self {
            id: uuid_placeholder(),
            left_root: None,
            right_root: None,
            pairs: Vec::new(),
            active_pair: None,
        }
    }

    pub fn new_folder(left_root: String, right_root: String) -> Self {
        Self {
            id: uuid_placeholder(),
            left_root: Some(left_root),
            right_root: Some(right_root),
            pairs: Vec::new(),
            active_pair: None,
        }
    }
}

fn uuid_placeholder() -> String {
    format!("session-{}", std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0))
}
