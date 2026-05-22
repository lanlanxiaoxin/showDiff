use ai_bridge::AiSettings;
use context_builder::ContextSettings;
use diff_core::DiffResult;
use std::collections::HashMap;
use std::sync::Mutex;

pub struct HunkChatSession {
    pub history: Vec<(String, String)>,
    pub last_analysis: Option<String>,
}

pub struct AppState {
    pub diff_result: Mutex<Option<DiffResult>>,
    pub hunk_chats: Mutex<HashMap<String, HunkChatSession>>,
    pub ai_settings: Mutex<AiSettings>,
    pub context_settings: Mutex<ContextSettings>,
    /// Phase 2: folder compare session
    pub folder_pairs: Mutex<Vec<FolderPairEntry>>,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct FolderPairEntry {
    pub relative_path: String,
    pub left_path: Option<String>,
    pub right_path: Option<String>,
    pub status: String,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            diff_result: Mutex::new(None),
            hunk_chats: Mutex::new(HashMap::new()),
            ai_settings: Mutex::new(crate::settings_store::load_ai_settings()),
            context_settings: Mutex::new(crate::settings_store::load_context_settings()),
            folder_pairs: Mutex::new(Vec::new()),
        }
    }
}
