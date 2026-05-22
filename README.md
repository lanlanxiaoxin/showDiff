# showDiff

<p align="center">
  <a href="https://github.com/lanlanxiaoxin/showDiff/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="Apache License 2.0">
  </a>
  <a href="https://github.com/lanlanxiaoxin/showDiff">
    <img src="https://img.shields.io/github/v/release/lanlanxiaoxin/showDiff?label=version" alt="Release">
  </a>
</p>

<p align="center">
  English · <a href="README.zh-CN.md">简体中文</a>
</p>

**showDiff** is a desktop file comparison app with optional AI-powered semantic explanations. It builds on traditional line-level diff and only sends **manually triggered** change blocks to a configurable AI provider—never identical lines.

## Features

- Side-by-side and inline line-level diff (Monaco Editor)
- Manual, per-hunk AI semantic analysis with streaming output
- Scoped follow-up chat per diff hunk (bubble + side panel)
- Configurable AI providers: OpenAI-compatible APIs, Anthropic, Ollama, DeepSeek, Qwen (Tongyi), and more
- API keys stored in the OS credential store (keyring)
- File-type routing (code / text / structured / binary)
- Directory scan comparison (Phase 2, planned)

## Tech stack

| Layer | Stack |
|-------|--------|
| Desktop shell | [Tauri](https://tauri.app/) 2 |
| UI | React 19, TypeScript, Tailwind CSS, Monaco Editor |
| Backend | Rust workspace (`diff-core`, `context-builder`, `ai-bridge`, `src-tauri`) |

## Prerequisites

- **Node.js** 18+
- **Rust** 1.70+
- **Windows**: [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) runtime

## Getting started

```bash
git clone https://github.com/lanlanxiaoxin/showDiff.git
cd showDiff
npm install
npm run tauri dev
```

## Build

```bash
npm run tauri build
```

Installers are produced under `src-tauri/target/release/bundle/`.

## Usage

1. Pick left and right files, then click **Compare**.
2. In the diff hunk list, click **Analyze** on a block you care about.
3. Read the summary bubble; ask follow-up questions in the side panel.
4. Open **Settings** to choose provider, model, and API key. For cloud providers, confirm the privacy notice.

AI is **not** called for equal (unchanged) regions.

## Architecture

```
crates/diff-core         # Line-level diff, hunk model
crates/context-builder   # Prompt assembly, file-type routing
crates/ai-bridge         # AI provider HTTP streaming
src-tauri                # Tauri IPC, settings persistence, keyring
src/                     # React + Monaco UI
```

## Repository

https://github.com/lanlanxiaoxin/showDiff

## License

Copyright © showDiff contributors.

Licensed under the [Apache License, Version 2.0](https://www.apache.org/licenses/LICENSE-2.0). See [LICENSE](LICENSE) for the full text.
