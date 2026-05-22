use futures_util::StreamExt;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProviderKind {
    #[serde(rename = "open_ai_compatible")]
    OpenAiCompatible,
    Anthropic,
    Ollama,
    #[serde(rename = "deepseek", alias = "deep_seek")]
    DeepSeek,
    Qwen,
}

impl ProviderKind {
    pub fn uses_openai_chat_api(&self) -> bool {
        matches!(
            self,
            ProviderKind::OpenAiCompatible
                | ProviderKind::Ollama
                | ProviderKind::DeepSeek
                | ProviderKind::Qwen
        )
    }

    pub fn requires_api_key(&self) -> bool {
        !matches!(self, ProviderKind::Ollama)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiSettings {
    pub provider: ProviderKind,
    pub base_url: String,
    pub api_key: String,
    pub model: String,
    pub temperature: f32,
    pub max_tokens: u32,
}

impl Default for AiSettings {
    fn default() -> Self {
        Self {
            provider: ProviderKind::Ollama,
            base_url: "http://localhost:11434/v1".to_string(),
            api_key: String::new(),
            model: "llama3.2".to_string(),
            temperature: 0.2,
            max_tokens: 2048,
        }
    }
}

#[derive(Debug, Error)]
pub enum AiError {
    #[error("HTTP error: {0}")]
    Http(String),
    #[error("Provider error: {0}")]
    Provider(String),
    #[error("Stream error: {0}")]
    Stream(String),
}

pub struct AiProvider {
    client: Client,
    pub settings: AiSettings,
}

impl AiProvider {
    pub fn new(settings: AiSettings) -> Self {
        Self {
            client: Client::new(),
            settings,
        }
    }

    pub async fn complete_stream<F>(
        &self,
        system: &str,
        user: &str,
        mut on_chunk: F,
    ) -> Result<String, AiError>
    where
        F: FnMut(String),
    {
        if self.settings.provider.uses_openai_chat_api() {
            return self
                .stream_openai_compatible(system, user, &mut on_chunk)
                .await;
        }
        self.stream_anthropic(system, user, &mut on_chunk).await
    }

    async fn stream_openai_compatible<F>(
        &self,
        system: &str,
        user: &str,
        on_chunk: &mut F,
    ) -> Result<String, AiError>
    where
        F: FnMut(String),
    {
        let url = format!(
            "{}/chat/completions",
            self.settings.base_url.trim_end_matches('/')
        );

        let body = serde_json::json!({
            "model": self.settings.model,
            "temperature": self.settings.temperature,
            "max_tokens": self.settings.max_tokens,
            "stream": true,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user}
            ]
        });

        let mut req = self.client.post(&url).json(&body);
        if !self.settings.api_key.is_empty() {
            req = req.bearer_auth(&self.settings.api_key);
        }

        let response = req
            .send()
            .await
            .map_err(|e| AiError::Http(e.to_string()))?;

        if !response.status().is_success() {
            let status = response.status();
            let text = response.text().await.unwrap_or_default();
            return Err(AiError::Provider(format!("{status}: {text}")));
        }

        let mut full = String::new();
        let mut stream = response.bytes_stream();

        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|e| AiError::Stream(e.to_string()))?;
            let text = String::from_utf8_lossy(&chunk);
            for line in text.lines() {
                let line = line.trim();
                if !line.starts_with("data:") {
                    continue;
                }
                let data = line.trim_start_matches("data:").trim();
                if data == "[DONE]" {
                    continue;
                }
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(data) {
                    if let Some(content) = json["choices"][0]["delta"]["content"].as_str() {
                        full.push_str(content);
                        on_chunk(content.to_string());
                    }
                }
            }
        }

        Ok(full)
    }

    async fn stream_anthropic<F>(
        &self,
        system: &str,
        user: &str,
        on_chunk: &mut F,
    ) -> Result<String, AiError>
    where
        F: FnMut(String),
    {
        let url = format!(
            "{}/messages",
            self.settings.base_url.trim_end_matches('/')
        );

        let body = serde_json::json!({
            "model": self.settings.model,
            "max_tokens": self.settings.max_tokens,
            "temperature": self.settings.temperature,
            "stream": true,
            "system": system,
            "messages": [{"role": "user", "content": user}]
        });

        let response = self
            .client
            .post(&url)
            .header("x-api-key", &self.settings.api_key)
            .header("anthropic-version", "2023-06-01")
            .json(&body)
            .send()
            .await
            .map_err(|e| AiError::Http(e.to_string()))?;

        if !response.status().is_success() {
            let status = response.status();
            let text = response.text().await.unwrap_or_default();
            return Err(AiError::Provider(format!("{status}: {text}")));
        }

        let mut full = String::new();
        let mut stream = response.bytes_stream();

        while let Some(chunk) = stream.next().await {
            let chunk = chunk.map_err(|e| AiError::Stream(e.to_string()))?;
            let text = String::from_utf8_lossy(&chunk);
            for line in text.lines() {
                let line = line.trim();
                if !line.starts_with("data:") {
                    continue;
                }
                let data = line.trim_start_matches("data:").trim();
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(data) {
                    if json["type"] == "content_block_delta" {
                        if let Some(content) = json["delta"]["text"].as_str() {
                            full.push_str(content);
                            on_chunk(content.to_string());
                        }
                    }
                }
            }
        }

        Ok(full)
    }
}

pub fn default_base_url(kind: &ProviderKind) -> String {
    match kind {
        ProviderKind::OpenAiCompatible => "https://api.openai.com/v1".to_string(),
        ProviderKind::Anthropic => "https://api.anthropic.com/v1".to_string(),
        ProviderKind::Ollama => "http://localhost:11434/v1".to_string(),
        ProviderKind::DeepSeek => "https://api.deepseek.com/v1".to_string(),
        ProviderKind::Qwen => {
            "https://dashscope.aliyuncs.com/compatible-mode/v1".to_string()
        }
    }
}

pub fn default_model(kind: &ProviderKind) -> String {
    match kind {
        ProviderKind::OpenAiCompatible => "gpt-4o-mini".to_string(),
        ProviderKind::Anthropic => "claude-3-5-sonnet-20241022".to_string(),
        ProviderKind::Ollama => "llama3.2".to_string(),
        ProviderKind::DeepSeek => "deepseek-chat".to_string(),
        ProviderKind::Qwen => "qwen-plus".to_string(),
    }
}

pub fn list_provider_presets() -> Vec<serde_json::Value> {
    let presets: &[(&str, &str, ProviderKind)] = &[
        ("openai", "OpenAI", ProviderKind::OpenAiCompatible),
        ("deepseek", "DeepSeek", ProviderKind::DeepSeek),
        ("qwen", "通义千问", ProviderKind::Qwen),
        ("anthropic", "Anthropic", ProviderKind::Anthropic),
        ("ollama", "Ollama 本地", ProviderKind::Ollama),
    ];

    presets
        .iter()
        .map(|(id, label, kind)| {
            serde_json::json!({
                "id": id,
                "label": label,
                "kind": provider_kind_id(kind),
                "base_url": default_base_url(kind),
                "model": default_model(kind),
                "requires_api_key": kind.requires_api_key(),
            })
        })
        .collect()
}

/// Stable provider id shared with the frontend (serde wire format).
pub fn provider_kind_id(kind: &ProviderKind) -> &'static str {
    match kind {
        ProviderKind::OpenAiCompatible => "open_ai_compatible",
        ProviderKind::Anthropic => "anthropic",
        ProviderKind::Ollama => "ollama",
        ProviderKind::DeepSeek => "deepseek",
        ProviderKind::Qwen => "qwen",
    }
}
