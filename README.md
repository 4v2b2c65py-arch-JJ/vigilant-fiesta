# Vigilant Fiesta — KKQM Shadow

Black-hole universe sandbox + chat UI with local model provider, mesh/sector radio comms, MAGA/eMA encoding, and a VS Code extension backend for GitHub release integration and auto code work.

## Projects

| Project | Path | Description |
|---------|------|-------------|
| **True-JS-map** | `True-JS-map/` | Babylon.js black-hole universe sandbox with MAGA/eMA Greek + Roman numeral signal encoding, range-based LOW/HIGH tier identity, sector warping via dimensional holes, Presence beacon relay, and KKQM badge identity. |
| **chat-ui** | `chat-ui/` | Vue 3 + Vite chat UI with OpenAI-compatible streaming, Web Speech TTS, mesh/sector radio channels, mesh mode (publish/subscribe/request via sector channel), and Electron desktop build. |
| **vscode-ext** | `vscode-ext/` | VS Code extension with Python backend for GitHub release download and auto code work assistance. |

## Install the VS Code Extension

One-click install — click below to open VS Code and install the **KKQM Shadow Backend** extension directly from the marketplace:

[**Install KKQM Shadow Backend**](vscode:extension/kkqm-shadow.kkqm-shadow-backend)

Or install from VSIX: download the `.vsix` from [GitHub Releases](https://github.com/4v2b2c65py-arch-JJ/vigilant-fiesta/releases), then in VS Code: Extensions → `…` → `Install from VSIX…`.

## Quick Start

### 1. Local model provider (satoshi=J)

```bash
cd "F:\satoshi=J"
.venv\Scripts\python.exe local_provider.py
```

Serves `gemma-2-2b.Q4_K_M.gguf` at `http://127.0.0.1:8081/v1` with CORS enabled.

### 2. True-JS-map (Babylon.js sandbox)

```bash
cd True-JS-map
npm install
npm run dev      # http://localhost:3000
```

Test the MAGA panel (`#maga-signal`, `#maga-send`) — Greek/Roman encoding, FNV-1a range `1–12`, LOW/HIGH tier, destination `bh-${range}`.

### 3. Chat UI

```bash
cd chat-ui
npm install
npm run dev      # http://localhost:5173
```

Connects directly to the local provider at `127.0.0.1:8081/v1`. Enable "Mesh / radio mode" in Settings to send messages to sector channels (`bh-1` … `bh-12`).

### 4. VS Code Extension + Python Backend

```bash
cd vscode-ext/backend
pip install -r requirements.txt
python server.py   # TCP:8792, HTTP:8793
```

Then install the extension (link above) and run `KKQM Shadow: Connect to Python Backend` from the command palette.

## GitHub Release

The Electron desktop installer (`KKQM Shadow Setup 1.0.0.exe`) is published as a GitHub Release asset. Download it from [Releases](https://github.com/4v2b2c65py-arch-JJ/vigilant-fiesta/releases).

## Repository

https://github.com/4v2b2c65py-arch-JJ/vigilant-fiesta
