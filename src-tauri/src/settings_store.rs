use ai_bridge::{default_base_url, default_model, AiSettings, ProviderKind};
use context_builder::ContextSettings;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

const SERVICE: &str = "showdiff";
const AI_KEY_ACCOUNT: &str = "ai_api_key";

#[derive(Debug, Clone, Serialize, Deserialize)]
struct StoredAiConfig {
    pub provider: ProviderKind,
    pub base_url: String,
    pub model: String,
    pub temperature: f32,
    pub max_tokens: u32,
    pub privacy_acknowledged: bool,
    /// 本地配置文件备份 API Key（密钥链失败时仍可加载）
    #[serde(default, skip_serializing_if = "str_is_empty")]
    pub api_key: String,
}

fn str_is_empty(s: &str) -> bool {
    s.is_empty()
}

fn config_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("showdiff")
}

pub fn config_dir_display() -> String {
    config_dir().to_string_lossy().to_string()
}

fn ai_config_path() -> PathBuf {
    config_dir().join("ai_config.json")
}

fn context_config_path() -> PathBuf {
    config_dir().join("context_config.json")
}

fn load_api_key_from_keyring() -> String {
    keyring::Entry::new(SERVICE, AI_KEY_ACCOUNT)
        .and_then(|e| e.get_password())
        .unwrap_or_default()
}

fn try_save_api_key_keyring(key: &str) {
    if let Ok(entry) = keyring::Entry::new(SERVICE, AI_KEY_ACCOUNT) {
        if key.is_empty() {
            let _ = entry.delete_credential();
        } else {
            let _ = entry.set_password(key);
        }
    }
}

pub fn load_api_key_from_file() -> String {
    fs::read_to_string(ai_config_path())
        .ok()
        .and_then(|d| serde_json::from_str::<StoredAiConfig>(&d).ok())
        .map(|c| c.api_key)
        .unwrap_or_default()
}

pub fn load_api_key() -> String {
    let from_file = load_api_key_from_file();
    if !from_file.is_empty() {
        return from_file;
    }
    load_api_key_from_keyring()
}

pub fn has_api_key() -> bool {
    !load_api_key().is_empty()
}

pub fn load_ai_settings() -> AiSettings {
    let path = ai_config_path();
    let mut settings = AiSettings::default();

    match fs::read_to_string(&path) {
        Ok(data) => match serde_json::from_str::<StoredAiConfig>(&data) {
            Ok(stored) => {
                settings.provider = stored.provider;
                settings.base_url = stored.base_url;
                settings.model = stored.model;
                settings.temperature = stored.temperature;
                settings.max_tokens = stored.max_tokens;
                settings.api_key = stored.api_key;
            }
            Err(e) => {
                eprintln!("[showdiff] Failed to parse {}: {e}", path.display());
            }
        },
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => {
            eprintln!("[showdiff] Failed to read {}: {e}", path.display());
        }
        Err(_) => {}
    }

    if settings.api_key.is_empty() {
        settings.api_key = load_api_key_from_keyring();
    }

    settings
}

pub fn save_ai_settings(settings: &AiSettings, privacy_acknowledged: bool) -> Result<(), String> {
    fs::create_dir_all(config_dir()).map_err(|e| e.to_string())?;

    let stored = StoredAiConfig {
        provider: settings.provider.clone(),
        base_url: settings.base_url.clone(),
        model: settings.model.clone(),
        temperature: settings.temperature,
        max_tokens: settings.max_tokens,
        privacy_acknowledged,
        api_key: settings.api_key.clone(),
    };

    let json = serde_json::to_string_pretty(&stored).map_err(|e| e.to_string())?;
    fs::write(ai_config_path(), &json).map_err(|e| {
        format!(
            "无法写入配置文件 {}: {e}",
            ai_config_path().display()
        )
    })?;

    // 密钥链仅作最佳努力，不阻塞保存
    try_save_api_key_keyring(&settings.api_key);

    eprintln!(
        "[showdiff] Settings saved to {} (provider={:?})",
        ai_config_path().display(),
        settings.provider
    );

    Ok(())
}

pub fn is_privacy_acknowledged() -> bool {
    fs::read_to_string(ai_config_path())
        .ok()
        .and_then(|d| serde_json::from_str::<StoredAiConfig>(&d).ok())
        .map(|c| c.privacy_acknowledged)
        .unwrap_or(false)
}

pub fn load_context_settings() -> ContextSettings {
    fs::read_to_string(context_config_path())
        .ok()
        .and_then(|d| serde_json::from_str(&d).ok())
        .unwrap_or_default()
}

pub fn save_context_settings(settings: &ContextSettings) -> Result<(), String> {
    fs::create_dir_all(config_dir()).map_err(|e| e.to_string())?;
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(context_config_path(), json).map_err(|e| e.to_string())
}

pub fn mask_settings(mut settings: AiSettings) -> AiSettings {
    if !settings.api_key.is_empty() {
        settings.api_key = "••••••••".to_string();
    }
    settings
}

pub fn apply_provider_defaults(kind: ProviderKind) -> AiSettings {
    let mut s = AiSettings::default();
    s.provider = kind.clone();
    s.base_url = default_base_url(&kind);
    s.model = default_model(&kind);
    s
}
