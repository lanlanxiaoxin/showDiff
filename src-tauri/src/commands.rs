use crate::session::{AppState, FolderPairEntry, HunkChatSession};
use crate::settings_store;
use ai_bridge::{AiProvider, AiSettings, ProviderKind};
use context_builder::{BuiltContext, ContextBuilder, ContextSettings};
use diff_core::{compute_line_diff, find_hunk, DiffResult, HunkKind};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub fn filter_drop_paths(paths: Vec<String>) -> Result<Vec<String>, String> {
    let files: Vec<String> = paths
        .into_iter()
        .filter(|p| Path::new(p).is_file())
        .collect();
    if files.is_empty() {
        return Err("请拖拽文件（不支持文件夹）".to_string());
    }
    Ok(files)
}

#[tauri::command]
pub fn compute_diff(
    state: State<AppState>,
    left_path: String,
    right_path: String,
) -> Result<DiffResult, String> {
    let left = fs::read_to_string(&left_path).map_err(|e| e.to_string())?;
    let right = fs::read_to_string(&right_path).map_err(|e| e.to_string())?;

    let left_name = Path::new(&left_path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("left");
    let right_name = Path::new(&right_path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("right");

    let result = compute_line_diff(left_name, right_name, &left, &right);
    *state.diff_result.lock().map_err(|e| e.to_string())? = Some(result.clone());
    *state.hunk_chats.lock().map_err(|e| e.to_string())? = std::collections::HashMap::new();
    Ok(result)
}

#[tauri::command]
pub fn get_diff_result(state: State<AppState>) -> Result<Option<DiffResult>, String> {
    Ok(state.diff_result.lock().map_err(|e| e.to_string())?.clone())
}

#[tauri::command]
pub fn preview_hunk_context(
    state: State<AppState>,
    hunk_id: String,
) -> Result<BuiltContext, String> {
    let result = state
        .diff_result
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("No diff loaded")?;
    let hunk = find_hunk(&result, &hunk_id).ok_or("Hunk not found")?;
    let ctx_settings = state.context_settings.lock().map_err(|e| e.to_string())?.clone();
    let builder = ContextBuilder::new(ctx_settings);
    Ok(builder.build(&result, hunk))
}

#[derive(Debug, Clone, Serialize)]
pub struct StreamChunkEvent {
    pub hunk_id: String,
    pub chunk: String,
    pub done: bool,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn analyze_hunk(
    app: AppHandle,
    state: State<'_, AppState>,
    hunk_id: String,
) -> Result<String, String> {
    let (result, hunk, ctx_settings) = {
        let guard = state.diff_result.lock().map_err(|e| e.to_string())?;
        let result = guard.clone().ok_or("No diff loaded")?;
        let hunk = find_hunk(&result, &hunk_id)
            .ok_or("Hunk not found")?
            .clone();
        if hunk.kind == HunkKind::Equal {
            return Err("Cannot analyze unchanged lines".to_string());
        }
        let ctx_settings = state.context_settings.lock().map_err(|e| e.to_string())?.clone();
        (result, hunk, ctx_settings)
    };

    let ai_settings = settings_store::load_ai_settings();

    let built = ContextBuilder::new(ctx_settings).build(&result, &hunk);
    if !built.supports_ai {
        return Err("AI analysis not supported for this file type".to_string());
    }

    if ai_settings.provider != ProviderKind::Ollama && ai_settings.api_key.is_empty() {
        return Err("请先在「设置」中配置 API Key".to_string());
    }

    let provider = AiProvider::new(ai_settings);
    let hunk_id_clone = hunk_id.clone();
    let app_clone = app.clone();

    let full = provider
        .complete_stream(&built.system_prompt, &built.user_prompt, |chunk| {
            let _ = app_clone.emit(
                "ai-stream",
                StreamChunkEvent {
                    hunk_id: hunk_id_clone.clone(),
                    chunk,
                    done: false,
                    error: None,
                },
            );
        })
        .await
        .map_err(|e| e.to_string())?;

    let _ = app.emit(
        "ai-stream",
        StreamChunkEvent {
            hunk_id: hunk_id.clone(),
            chunk: String::new(),
            done: true,
            error: None,
        },
    );

    let mut chats = state.hunk_chats.lock().map_err(|e| e.to_string())?;
    chats.insert(
        hunk_id.clone(),
        HunkChatSession {
            history: vec![("assistant".to_string(), full.clone())],
            last_analysis: Some(full.clone()),
        },
    );

    Ok(full)
}

#[tauri::command]
pub async fn chat_hunk(
    app: AppHandle,
    state: State<'_, AppState>,
    hunk_id: String,
    message: String,
) -> Result<String, String> {
    let (result, hunk, ctx_settings, history) = {
        let guard = state.diff_result.lock().map_err(|e| e.to_string())?;
        let result = guard.clone().ok_or("No diff loaded")?;
        let hunk = find_hunk(&result, &hunk_id)
            .ok_or("Hunk not found")?
            .clone();
        let ctx_settings = state.context_settings.lock().map_err(|e| e.to_string())?.clone();
        let chats = state.hunk_chats.lock().map_err(|e| e.to_string())?;
        let session = chats.get(&hunk_id);
        let history: Vec<(String, String)> = session
            .map(|s| s.history.clone())
            .unwrap_or_default();
        (result, hunk, ctx_settings, history)
    };

    let ai_settings = settings_store::load_ai_settings();
    if ai_settings.provider != ProviderKind::Ollama && ai_settings.api_key.is_empty() {
        return Err("请先在「设置」中配置 API Key".to_string());
    }

    let builder = ContextBuilder::new(ctx_settings);
    let (system, user) = builder.build_chat_messages(&result, &hunk, &history, &message);

    let provider = AiProvider::new(ai_settings);
    let hunk_id_clone = hunk_id.clone();
    let app_clone = app.clone();

    let full = provider
        .complete_stream(&system, &user, |chunk| {
            let _ = app_clone.emit(
                "ai-stream",
                StreamChunkEvent {
                    hunk_id: hunk_id_clone.clone(),
                    chunk,
                    done: false,
                    error: None,
                },
            );
        })
        .await
        .map_err(|e| e.to_string())?;

    let _ = app.emit(
        "ai-stream",
        StreamChunkEvent {
            hunk_id: hunk_id.clone(),
            chunk: String::new(),
            done: true,
            error: None,
        },
    );

    let mut chats = state.hunk_chats.lock().map_err(|e| e.to_string())?;
    let session = chats.entry(hunk_id).or_insert(HunkChatSession {
        history: Vec::new(),
        last_analysis: None,
    });
    session.history.push(("user".to_string(), message));
    session.history.push(("assistant".to_string(), full.clone()));

    Ok(full)
}

/// Tauri IPC 使用 camelCase 传参，与前端 invoke 对齐
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AiSettingsInput {
    pub provider: ProviderKind,
    pub base_url: String,
    pub model: String,
    pub temperature: f32,
    pub max_tokens: u32,
}

impl Default for AiSettingsInput {
    fn default() -> Self {
        let s = AiSettings::default();
        Self {
            provider: s.provider,
            base_url: s.base_url,
            model: s.model,
            temperature: s.temperature,
            max_tokens: s.max_tokens,
        }
    }
}

impl From<AiSettingsInput> for AiSettings {
    fn from(input: AiSettingsInput) -> Self {
        AiSettings {
            provider: input.provider,
            base_url: input.base_url,
            model: input.model,
            temperature: input.temperature,
            max_tokens: input.max_tokens,
            api_key: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct AiSettingsView {
    pub settings: AiSettings,
    pub privacy_acknowledged: bool,
    pub has_api_key: bool,
}

fn reload_ai_into_state(state: &AppState) -> Result<AiSettings, String> {
    let loaded = settings_store::load_ai_settings();
    let masked = settings_store::mask_settings(loaded.clone());
    *state.ai_settings.lock().map_err(|e| e.to_string())? = loaded;
    Ok(masked)
}

#[tauri::command]
pub fn get_ai_settings(state: State<AppState>) -> Result<AiSettingsView, String> {
    let settings = reload_ai_into_state(&state)?;
    Ok(AiSettingsView {
        privacy_acknowledged: settings_store::is_privacy_acknowledged(),
        has_api_key: settings_store::has_api_key(),
        settings,
    })
}

#[tauri::command]
pub fn save_ai_settings(
    state: State<AppState>,
    settings: AiSettingsInput,
    api_key: Option<String>,
    privacy_acknowledged: bool,
) -> Result<(), String> {
    let mut settings: AiSettings = settings.into();

    if settings.base_url.trim().is_empty() {
        return Err("Base URL 不能为空".to_string());
    }
    if settings.model.trim().is_empty() {
        return Err("模型名称不能为空".to_string());
    }

    if let Some(key) = api_key {
        let k = key.trim().to_string();
        if !k.is_empty() && k != "••••••••" {
            settings.api_key = k;
        } else {
            settings.api_key = settings_store::load_api_key();
        }
    } else {
        settings.api_key = settings_store::load_api_key();
    }

    if settings.provider != ProviderKind::Ollama && !privacy_acknowledged {
        return Err("请先勾选隐私提示后再保存".to_string());
    }

    if settings.provider != ProviderKind::Ollama && settings.api_key.is_empty() {
        return Err("云端 Provider 必须填写 API Key".to_string());
    }

    settings_store::save_ai_settings(&settings, privacy_acknowledged)?;
    reload_ai_into_state(&state)?;
    Ok(())
}

#[tauri::command]
pub fn get_context_settings(state: State<AppState>) -> Result<ContextSettings, String> {
    let loaded = settings_store::load_context_settings();
    *state
        .context_settings
        .lock()
        .map_err(|e| e.to_string())? = loaded.clone();
    Ok(loaded)
}

#[tauri::command]
pub fn save_context_settings(
    state: State<AppState>,
    settings: ContextSettings,
) -> Result<(), String> {
    settings_store::save_context_settings(&settings)?;
    *state.context_settings.lock().map_err(|e| e.to_string())? = settings;
    Ok(())
}

#[tauri::command]
pub fn list_provider_presets_cmd() -> Vec<serde_json::Value> {
    ai_bridge::list_provider_presets()
}

/// Phase 2: list file pairs between two folders
#[tauri::command]
pub fn list_folder_pairs(
    state: State<AppState>,
    left_dir: String,
    right_dir: String,
) -> Result<Vec<FolderPairEntry>, String> {
    let pairs = scan_folder_pairs(&left_dir, &right_dir)?;
    *state.folder_pairs.lock().map_err(|e| e.to_string())? = pairs.clone();
    Ok(pairs)
}

#[tauri::command]
pub fn compute_folder_diff(
    state: State<AppState>,
    relative_path: String,
) -> Result<DiffResult, String> {
    let (left_path, right_path) = {
        let pairs = state.folder_pairs.lock().map_err(|e| e.to_string())?;
        let pair = pairs
            .iter()
            .find(|p| p.relative_path == relative_path)
            .ok_or("Pair not found")?;
        (
            pair.left_path.clone().ok_or("Missing left file")?,
            pair.right_path.clone().ok_or("Missing right file")?,
        )
    };

    compute_diff(state, left_path, right_path)
}

fn scan_folder_pairs(left_dir: &str, right_dir: &str) -> Result<Vec<FolderPairEntry>, String> {
    let left = Path::new(left_dir);
    let right = Path::new(right_dir);
    if !left.is_dir() || !right.is_dir() {
        return Err("Both paths must be directories".to_string());
    }

    let mut left_files = std::collections::HashSet::new();
    let mut right_files = std::collections::HashSet::new();

    collect_files(left, left, &mut left_files)?;
    collect_files(right, right, &mut right_files)?;

    let all: std::collections::HashSet<_> = left_files.union(&right_files).cloned().collect();
    let mut pairs = Vec::new();

    for rel in all {
        let lp = left.join(&rel);
        let rp = right.join(&rel);
        let (left_path, right_path, status) = match (lp.exists(), rp.exists()) {
            (true, true) => (
                Some(lp.to_string_lossy().to_string()),
                Some(rp.to_string_lossy().to_string()),
                "modified".to_string(),
            ),
            (true, false) => (
                Some(lp.to_string_lossy().to_string()),
                None,
                "left_only".to_string(),
            ),
            (false, true) => (
                None,
                Some(rp.to_string_lossy().to_string()),
                "right_only".to_string(),
            ),
            _ => continue,
        };
        pairs.push(FolderPairEntry {
            relative_path: rel,
            left_path,
            right_path,
            status,
        });
    }

    pairs.sort_by(|a, b| a.relative_path.cmp(&b.relative_path));
    Ok(pairs)
}

fn collect_files(
    base: &Path,
    dir: &Path,
    out: &mut std::collections::HashSet<String>,
) -> Result<(), String> {
    for entry in fs::read_dir(dir).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.is_dir() {
            collect_files(base, &path, out)?;
        } else if path.is_file() {
            let rel = path
                .strip_prefix(base)
                .map_err(|e| e.to_string())?
                .to_string_lossy()
                .replace('\\', "/");
            out.insert(rel);
        }
    }
    Ok(())
}
