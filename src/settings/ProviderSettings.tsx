import { useEffect, useState } from "react";
import {
  getAiSettings,
  getContextSettings,
  listProviderPresets,
  saveAiSettings,
  saveContextSettings,
} from "../api";
import type {
  AiSettings,
  AiSettingsView,
  ContextSettings,
  ProviderKind,
  ProviderPreset,
} from "../types";

interface Props {
  onSaved: (ai: AiSettingsView, ctx: ContextSettings) => void;
}

/** Normalize provider string from API / legacy saves. */
function normalizeProviderKind(kind: string): ProviderKind {
  const map: Record<string, ProviderKind> = {
    open_ai_compatible: "open_ai_compatible",
    openai_compatible: "open_ai_compatible",
    anthropic: "anthropic",
    ollama: "ollama",
    deepseek: "deepseek",
    deep_seek: "deepseek",
    qwen: "qwen",
  };
  return map[kind] ?? "open_ai_compatible";
}

function providerFromPreset(preset: ProviderPreset): ProviderKind {
  return normalizeProviderKind(preset.kind);
}

function findPresetForProvider(
  presets: ProviderPreset[],
  provider: ProviderKind,
): ProviderPreset | undefined {
  return presets.find((p) => providerFromPreset(p) === provider);
}

export function ProviderSettings({ onSaved }: Props) {
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [contextLines, setContextLines] = useState(20);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [privacyAck, setPrivacyAck] = useState(false);
  const [presets, setPresets] = useState<ProviderPreset[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      getAiSettings(),
      getContextSettings(),
      listProviderPresets(),
    ]).then(([view, ctx, p]) => {
      const ai = view.settings;
      setSettings({
        ...ai,
        provider: normalizeProviderKind(ai.provider),
      });
      setPrivacyAck(view.privacy_acknowledged);
      setContextLines(ctx.context_lines);
      setPresets(p);
      if (view.has_api_key) {
        setApiKeyInput("");
      }
    });
  }, []);

  if (!settings) {
    return (
      <div className="flex flex-1 items-center justify-center text-[#8b949e]">
        加载设置…
      </div>
    );
  }

  const selectedPresetId =
    findPresetForProvider(presets, settings.provider)?.id ?? "openai";
  const currentPreset = presets.find((p) => p.id === selectedPresetId);
  const isCloud = settings.provider !== "ollama";

  const applyPreset = (preset: ProviderPreset) => {
    setSettings({
      ...settings,
      provider: providerFromPreset(preset),
      base_url: preset.base_url,
      model: preset.model,
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    if (isCloud && !privacyAck) {
      setMessage("请先勾选隐私提示后再保存");
      setSaving(false);
      return;
    }

    if (isCloud && !apiKeyInput.trim() && settings.api_key !== "••••••••") {
      setMessage("请填写 API Key");
      setSaving(false);
      return;
    }

    try {
      const keyToSave = apiKeyInput.trim() || null;
      await saveAiSettings(settings, keyToSave, privacyAck);
      await saveContextSettings({ context_lines: contextLines });
      const view = await getAiSettings();
      const ctx = await getContextSettings();
      setSettings({
        ...view.settings,
        provider: normalizeProviderKind(view.settings.provider),
      });
      setPrivacyAck(view.privacy_acknowledged);
      setApiKeyInput("");
      setMessage("设置已保存");
      onSaved(view, ctx);
    } catch (e) {
      setMessage(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <h2 className="mb-4 text-xl font-semibold">AI Provider 设置</h2>

      {isCloud && (
        <div className="mb-6 rounded-lg border border-[#d29922] bg-[#3d2e00] p-4 text-sm">
          <p className="font-medium text-[#f0c674]">隐私提示</p>
          <p className="mt-1 text-[#e6edf3]">
            使用云端 Provider（含 DeepSeek、通义千问等）时，您手动触发的差异块及上下文行将发送至所选服务商。
            API Key 保存在本机用户配置目录（%APPDATA%/showdiff），不会进入项目仓库。
          </p>
          <label className="mt-3 flex items-center gap-2">
            <input
              type="checkbox"
              checked={privacyAck}
              onChange={(e) => setPrivacyAck(e.target.checked)}
            />
            我已了解并同意上述数据传输方式
          </label>
        </div>
      )}

      <div className="grid max-w-xl gap-4">
        <label className="block">
          <span className="text-sm text-[#8b949e]">Provider 类型</span>
          <select
            className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
            value={selectedPresetId}
            onChange={(e) => {
              const preset = presets.find((p) => p.id === e.target.value);
              if (preset) applyPreset(preset);
            }}
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        {currentPreset && (
          <p className="text-xs text-[#8b949e]">
            {currentPreset.label} 使用 OpenAI 兼容接口
            {currentPreset.requires_api_key ? "，需配置 API Key" : "，无需 Key"}
          </p>
        )}

        <label className="block">
          <span className="text-sm text-[#8b949e]">Base URL</span>
          <input
            className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
            value={settings.base_url}
            onChange={(e) =>
              setSettings({ ...settings, base_url: e.target.value })
            }
          />
        </label>

        {isCloud && (
          <label className="block">
            <span className="text-sm text-[#8b949e]">
              API Key（留空则保持已保存的密钥）
            </span>
            <input
              type="password"
              className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
              placeholder={
                settings.api_key === "••••••••"
                  ? "已保存 Key（留空不修改，输入新值可覆盖）"
                  : "输入 API Key"
              }
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
            />
            {settings.provider === "deepseek" && (
              <span className="mt-1 block text-xs text-[#6e7681]">
                在 platform.deepseek.com 创建 API Key
              </span>
            )}
            {settings.provider === "qwen" && (
              <span className="mt-1 block text-xs text-[#6e7681]">
                在阿里云百炼 / DashScope 控制台创建 API Key（compatible-mode）
              </span>
            )}
          </label>
        )}

        <label className="block">
          <span className="text-sm text-[#8b949e]">模型</span>
          <input
            className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
            value={settings.model}
            onChange={(e) =>
              setSettings({ ...settings, model: e.target.value })
            }
            placeholder={
              settings.provider === "qwen"
                ? "如 qwen-plus、qwen-turbo、qwen-max"
                : settings.provider === "deepseek"
                  ? "如 deepseek-chat、deepseek-reasoner"
                  : undefined
            }
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm text-[#8b949e]">Temperature</span>
            <input
              type="number"
              step="0.1"
              min="0"
              max="2"
              className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
              value={settings.temperature}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  temperature: parseFloat(e.target.value),
                })
              }
            />
          </label>
          <label className="block">
            <span className="text-sm text-[#8b949e]">Max Tokens</span>
            <input
              type="number"
              className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
              value={settings.max_tokens}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  max_tokens: parseInt(e.target.value, 10),
                })
              }
            />
          </label>
        </div>

        <label className="block">
          <span className="text-sm text-[#8b949e]">
            上下文行数（hunk 上下各 N 行）
          </span>
          <input
            type="number"
            min="0"
            max="100"
            className="mt-1 w-full rounded border border-[#30363d] bg-[#0d1117] p-2"
            value={contextLines}
            onChange={(e) => setContextLines(parseInt(e.target.value, 10))}
          />
        </label>

        <button
          type="button"
          className="btn-primary px-4 py-2"
          onClick={handleSave}
          disabled={saving || (isCloud && !privacyAck)}
        >
          {saving ? "保存中…" : "保存设置"}
        </button>

        {message && (
          <p
            className={`text-sm ${message.includes("已保存") ? "text-[#3fb950]" : "text-[#ffa198]"}`}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
