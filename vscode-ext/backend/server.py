"""KKQM Shadow Python Backend

Serves as a local backend for the VS Code extension, providing:
- GitHub release asset download
- Auto code work assistance
- Status reporting

Communicates via TCP (newline-delimited JSON) and HTTP POST /api/<cmd>.
"""

import json
import os
import sys
import socket
import threading
import http.server
import socketserver
import urllib.request
import urllib.error
from typing import Any, Dict, Optional

try:
    import requests  # type: ignore
except Exception:  # pragma: no cover - requests is optional
    requests = None  # type: ignore

PORT = int(os.environ.get("KKQM_BACKEND_PORT", "8792"))
REPO = os.environ.get("KKQM_GITHUB_REPO", "4v2b2c65py-arch-JJ/vigilant-fiesta")
GITHUB_TOKEN = os.environ.get("KKQM_GITHUB_TOKEN", "")
DOWNLOAD_DIR = os.path.join(os.path.expanduser("~"), "kkqm-downloads")
os.makedirs(DOWNLOAD_DIR, exist_ok=True)


class BackendHandler(http.server.BaseHTTPRequestHandler):
    """HTTP request handler for the backend."""

    def _send_json(self, status: int, body: Dict[str, Any]) -> None:
        payload = json.dumps(body).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self) -> None:
        path = self.path
        if path.startswith("/api/"):
            cmd = path[len("/api/"):]
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                payload = json.loads(raw.decode("utf-8"))
            except Exception:
                payload = {}
            result = dispatch(cmd, payload)
            self._send_json(200, result)
        else:
            self._send_json(404, {"ok": False, "message": "unknown path"})

    def log_message(self, format: str, *args) -> None:  # type: ignore[override]
        # Silence default request logging
        pass


def github_headers() -> Dict[str, str]:
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "kkqm-shadow-backend"}
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"
    return headers


def github_api(path: str) -> Any:
    url = f"https://api.github.com/repos/{REPO}/{path}"
    req = urllib.request.Request(url, headers=github_headers())
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"GitHub API error {e.code}: {body}")


def list_releases() -> Any:
    return github_api("releases")


def get_latest_release() -> Any:
    return github_api("releases/latest")


def download_release_asset(asset_name: str) -> Dict[str, Any]:
    """Download a release asset from GitHub."""
    try:
        release = get_latest_release()
    except Exception as exc:
        return {"ok": False, "message": f"Failed to fetch releases: {exc}"}

    assets = release.get("assets", [])
    match = None
    for asset in assets:
        if asset.get("name") == asset_name:
            match = asset
            break

    if not match:
        available = [a.get("name") for a in assets]
        return {
            "ok": False,
            "message": f"Asset '{asset_name}' not found in latest release. Available: {available}",
        }

    download_url = match.get("browser_download_url")
    if not download_url:
        return {"ok": False, "message": "Asset has no download URL"}

    req = urllib.request.Request(download_url, headers=github_headers())
    out_path = os.path.join(DOWNLOAD_DIR, asset_name)
    try:
        with urllib.request.urlopen(req, timeout=120) as resp, open(out_path, "wb") as out_f:
            while True:
                chunk = resp.read(8192)
                if not chunk:
                    break
                out_f.write(chunk)
        return {
            "ok": True,
            "message": f"Downloaded {asset_name} to {out_path}",
            "path": out_path,
            "size": os.path.getsize(out_path),
        }
    except Exception as exc:
        return {"ok": False, "message": f"Download failed: {exc}"}


def auto_code_work(prompt: str, file_path: str) -> Dict[str, Any]:
    """Placeholder for auto code work assistance.

    In a full implementation this would call an LLM or code model to
    generate/apply changes to the given file based on the prompt.
    """
    if not file_path or not os.path.exists(file_path):
        return {
            "ok": False,
            "message": "No active file to apply changes to. Open a file first.",
            "applied": False,
        }

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception as exc:
        return {"ok": False, "message": f"Could not read file: {exc}", "applied": False}

    # Echo back a summary - real implementation would invoke an LLM here
    lines = content.splitlines()
    return {
        "ok": True,
        "message": f"Received auto-code request for {file_path} ({len(lines)} lines). "
                   f"Prompt: {prompt[:80]}... (LLM integration pending)",
        "applied": False,
    }


def get_status() -> Dict[str, Any]:
    return {
        "ok": True,
        "message": f"KKQM Shadow backend running on port {PORT}, repo {REPO}",
        "port": PORT,
        "repo": REPO,
        "download_dir": DOWNLOAD_DIR,
    }


def dispatch(cmd: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    if cmd == "status":
        return get_status()
    if cmd == "download_release":
        return download_release_asset(payload.get("assetName", ""))
    if cmd == "auto_code":
        return auto_code_work(payload.get("prompt", ""), payload.get("filePath", ""))
    return {"ok": False, "message": f"unknown command: {cmd}"}


def handle_tcp_conn(conn: socket.socket, addr: Any) -> None:
    """Handle a single TCP connection (newline-delimited JSON)."""
    buf = b""
    try:
        while True:
            chunk = conn.recv(4096)
            if not chunk:
                break
            buf += chunk
            while b"\n" in buf:
                line, buf = buf.split(b"\n", 1)
                line = line.strip()
                if not line:
                    continue
                try:
                    msg = json.loads(line.decode("utf-8"))
                except Exception:
                    resp = {"ok": False, "message": "invalid JSON"}
                    conn.sendall((json.dumps(resp) + "\n").encode("utf-8"))
                    continue
                cmd = msg.get("cmd", "")
                result = dispatch(cmd, msg)
                conn.sendall((json.dumps(result) + "\n").encode("utf-8"))
    except Exception:
        pass
    finally:
        try:
            conn.close()
        except Exception:
            pass


def start_tcp_server() -> None:
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", PORT))
    server.listen(5)
    print(f"KKQM Shadow TCP backend listening on 127.0.0.1:{PORT}", flush=True)
    while True:
        conn, addr = server.accept()
        t = threading.Thread(target=handle_tcp_conn, args=(conn, addr), daemon=True)
        t.start()


def start_http_server() -> None:
    http_port = PORT + 1
    handler = BackendHandler
    with socketserver.TCPServer(("127.0.0.1", http_port), handler) as httpd:
        print(f"KKQM Shadow HTTP backend listening on 127.0.0.1:{http_port}", flush=True)
        httpd.serve_forever()


def main() -> None:
    print(f"KKQM Shadow Python Backend starting (repo={REPO}, port={PORT})", flush=True)
    tcp_thread = threading.Thread(target=start_tcp_server, daemon=True)
    tcp_thread.start()
    start_http_server()


if __name__ == "__main__":
    main()
