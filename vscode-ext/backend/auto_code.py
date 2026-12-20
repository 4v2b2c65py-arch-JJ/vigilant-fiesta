"""Auto code work module for KKQM Shadow backend.

Provides code assistance operations that can be extended to call
local LLMs (e.g. the satoshi=J/local_provider.py gemma server) or
remote models for generating and applying code changes.
"""

import os
import json
from typing import Any, Dict, Optional


def analyze_file(file_path: str) -> Dict[str, Any]:
    """Read and summarize a file for auto-code context."""
    if not file_path or not os.path.exists(file_path):
        return {"ok": False, "message": "File not found"}

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception as exc:
        return {"ok": False, "message": f"Could not read file: {exc}"}

    lines = content.splitlines()
    return {
        "ok": True,
        "path": file_path,
        "lines": len(lines),
        "size": len(content),
        "content": content,
    }


def apply_edit(file_path: str, old_string: str, new_string: str) -> Dict[str, Any]:
    """Apply a string replacement to a file."""
    if not os.path.exists(file_path):
        return {"ok": False, "message": "File not found"}

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception as exc:
        return {"ok": False, "message": f"Could not read file: {exc}"}

    if old_string not in content:
        return {"ok": False, "message": "Search string not found in file"}

    new_content = content.replace(old_string, new_string, 1)

    try:
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(new_content)
    except Exception as exc:
        return {"ok": False, "message": f"Could not write file: {exc}"}

    return {"ok": True, "message": "Edit applied successfully"}


def call_local_model(prompt: str, base_url: str = "http://127.0.0.1:8081") -> str:
    """Call the local satoshi=J gemma provider for code generation."""
    import urllib.request
    import urllib.error

    payload = json.dumps({
        "model": "gemma-2-2b.Q4_K_M.gguf",
        "messages": [
            {"role": "system", "content": "You are a helpful coding assistant. Reply with code only."},
            {"role": "user", "content": prompt},
        ],
        "stream": False,
        "max_tokens": 1024,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{base_url}/v1/chat/completions",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data.get("choices", [{}])[0].get("message", {}).get("content", "")
    except Exception as exc:
        return f"Model call failed: {exc}"
