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
  <a href="README.md">English</a> · 简体中文
</p>

**showDiff** 是一款语义增强的文件对比桌面应用。以行级传统 diff 为底座，仅对用户**手动触发**的差异块调用可配置 AI 进行语义解读，支持可追问的气泡与侧边对话；相同行区域不会调用 AI。

## 功能特性

- 双文件行级对比（分屏 / 内联，基于 Monaco Editor）
- 差异块手动 AI 语义分析（流式输出）
- 按 Hunk 划分的追问对话（气泡摘要 + 右侧面板）
- 可配置 AI Provider：OpenAI 兼容接口、Anthropic、Ollama、DeepSeek、通义千问等
- API Key 通过系统密钥链（keyring）安全存储
- 多文件类型路由（代码 / 文本 / 结构化 / 二进制）
- 目录对比扫描（Phase 2 规划中）

## 技术栈

| 层级 | 技术 |
|------|------|
| 桌面壳 | [Tauri](https://tauri.app/) 2 |
| 界面 | React 19、TypeScript、Tailwind CSS、Monaco Editor |
| 后端 | Rust 工作区（`diff-core`、`context-builder`、`ai-bridge`、`src-tauri`） |

## 环境要求

- **Node.js** 18+
- **Rust** 1.70+
- **Windows**：需安装 [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) 运行时

## 快速开始

```bash
git clone https://github.com/lanlanxiaoxin/showDiff.git
cd showDiff
npm install
npm run tauri dev
```

## 构建发布包

```bash
npm run tauri build
```

安装包输出目录：`src-tauri/target/release/bundle/`。

## 使用说明

1. 选择左右文件，点击「开始对比」。
2. 在底部差异块列表中，对关心的块点击「分析」。
3. 阅读气泡中的摘要，在右侧面板继续追问。
4. 在「设置」中配置 AI Provider、模型与 API Key；使用云端服务时需勾选隐私确认。

## 架构

```
crates/diff-core         # 行级 diff、hunk 模型
crates/context-builder   # Prompt 组装、文件类型路由
crates/ai-bridge         # AI Provider HTTP 流式调用
src-tauri                # Tauri IPC、设置持久化、密钥链
src/                     # React + Monaco 界面
```

## 仓库地址

https://github.com/lanlanxiaoxin/showDiff

## 开源协议

Copyright © showDiff contributors.

本项目采用 [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) 开源，完整条款见仓库根目录 [LICENSE](LICENSE) 文件。
