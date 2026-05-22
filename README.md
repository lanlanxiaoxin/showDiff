# showDiff

语义增强文件对比桌面应用。以行级传统 diff 为底座，仅对用户手动触发的差异块调用可配置 AI 进行语义解读，支持可追问的气泡与侧边对话。

## 功能

- 双文件行级对比（分屏 / 内联）
- 差异块手动 AI 语义分析（流式输出）
- Hunk 级 scoped 追问对话
- 可配置 AI Provider（OpenAI、DeepSeek、通义千问、Anthropic、Ollama 等）
- API Key 系统密钥链存储
- 多文件类型路由（代码 / 文本 / 结构化 / 二进制）
- 目录对比扫描（Phase 2 预留）

## 开发

### 前置要求

- Node.js 18+
- Rust 1.70+
- Windows: WebView2

### 启动

```bash
npm install
npm run tauri dev
```

### 构建

```bash
npm run tauri build
```

## 架构

```
crates/diff-core       # 行级 diff、hunk 模型
crates/context-builder # Prompt 组装、文件类型路由
crates/ai-bridge       # AI Provider HTTP 流式
src-tauri              # Tauri IPC、设置持久化
src/                   # React + Monaco UI
```

## 使用说明

1. 选择左右文件，点击「开始对比」
2. 在底部差异块列表点击「分析」
3. 阅读气泡摘要，在右侧面板追问
4. 在「设置」中配置 AI Provider；云端需勾选隐私确认

相同行区域不会调用 AI。
