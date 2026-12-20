# KKQM Shadow VS Code Extension

A VS Code extension with a Python backend for GitHub release integration and auto code work.

## Quick Install

**One-click install in VS Code** (click to open & install):

[**Install KKQM Shadow Backend**](vscode:extension/kkqm-shadow.kkqm-shadow-backend)

Or manually: Extensions view (`Ctrl+Shift+X`) → search `KKQM Shadow Backend` → Install.

**Install from VSIX** (downloaded from GitHub Releases):
1. Download the `.vsix` from the [GitHub Releases](https://github.com/4v2b2c65py-arch-JJ/vigilant-fiesta/releases) page
2. In VS Code: Extensions view → `…` → `Install from VSIX…` → select the file

**Run from source:**
```bash
cd vscode-ext
npm install
npm run compile
# Press F5 in VS Code to launch the Extension Development Host
```

## Features

- **Connect to Python Backend** - Start/communicate with the local Python backend server
- **Download GitHub Release Asset** - Download assets from the KKQM Shadow GitHub releases
- **Auto Code Work** - Get code assistance for the currently open file
- **Show Backend Status** - Check backend connection status

## Commands

| Command | Description |
|---------|-------------|
| `KKQM Shadow: Connect to Python Backend` | Connect to the Python backend |
| `KKQM Shadow: Download GitHub Release Asset` | Download a release asset |
| `KKQM Shadow: Auto Code Work` | Auto-assist with code on the active file |
| `KKQM Shadow: Show Backend Status` | Show backend status |

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `kkqm-shadow.backendPort` | `8792` | Python backend server port |
| `kkqm-shadow.githubRepo` | `4v2b2c65py-arch-JJ/vigilant-fiesta` | GitHub repo for releases |
| `kkqm-shadow.githubToken` | `` | GitHub personal access token (optional) |

## Backend

The Python backend runs locally and provides:

- TCP server on the configured port (newline-delimited JSON)
- HTTP server on port+1 (POST `/api/<cmd>`)
- GitHub release asset download
- Auto code work assistance
- Local model integration (satoshi=J gemma provider at `127.0.0.1:8081`)

### Start the Python backend

```bash
cd vscode-ext/backend
pip install -r requirements.txt
python server.py
```

## Files

- `src/extension.ts` - VS Code extension entry point
- `src/pythonBridge.ts` - Bridge between extension and Python backend
- `backend/server.py` - Python backend server
- `backend/auto_code.py` - Auto code work module
- `backend/requirements.txt` - Python dependencies

## Development

```bash
# Install extension dependencies
cd vscode-ext
npm install

# Compile TypeScript
npm run compile

# Package the extension
npm run package
```
