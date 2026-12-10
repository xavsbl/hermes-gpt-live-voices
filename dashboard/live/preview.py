"""Attest the native Codex preview guard before opening any realtime session."""

from __future__ import annotations

import json
import logging
import os
import re
import stat
import tempfile
import threading
import tomllib
from contextlib import contextmanager
from pathlib import Path

from .codex_adapter import _require_chatgpt, _require_runtime_voice
from .codex_stdio import CodexStdio
from .contracts import BASELINE_MODEL, LIVE_PROTOCOL, QUALIFIED_VOICE_VERSION

PREVIEW_SECONDS = 20
_log = logging.getLogger("hermes.plugins.talk-desktop")


class PreviewGuardError(RuntimeError):
    """The preview child could not prove that reasoning input is blocked."""


def guard_command() -> str:
    return "exit /b 2" if os.name == "nt" else "exit 2"


# Exactly one static command, no model input and no permission bypass. Exit 2
# rejects UserPromptSubmit; launch errors and timeout must also block.
_GUARD = ('hooks.UserPromptSubmit=[{hooks=[{type="command", command="exit 2", '
          'commandWindows="exit /b 2", onFailure="block", timeout=2}]}]')
_GUARD_FIELDS = {
    "eventName": "userPromptSubmit", "handlerType": "command", "enabled": True,
    "async": False, "source": "sessionFlags", "matcher": None,
}


def verify_guard(result, *, trust: str) -> tuple[str, str]:
    """Accept only the plugin's guard, never a partial or ambiguous inventory."""
    data = result.get("data") if isinstance(result, dict) else None
    if not isinstance(data, list) or len(data) != 1 or not isinstance(data[0], dict):
        raise PreviewGuardError("Invalid preview hook inventory")
    entry = data[0]
    hooks = entry.get("hooks")
    if entry.get("warnings") != [] or entry.get("errors") != [] or not isinstance(hooks, list) or len(hooks) != 1:
        raise PreviewGuardError("Unexpected hooks or warnings in the preview child")
    hook = hooks[0]
    expected = {**_GUARD_FIELDS, "trustStatus": trust, "command": guard_command()}
    if not isinstance(hook, dict) or any(k not in hook or type(hook[k]) is not type(v) or hook[k] != v
                                          for k, v in expected.items()):
        raise PreviewGuardError("The preview hook could not be verified")
    key, digest = hook.get("key"), hook.get("currentHash")
    if (not isinstance(key, str) or not re.fullmatch(r"[^\x00-\x1f\x7f]{1,512}", key)
            or not isinstance(digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest)):
        raise PreviewGuardError("Invalid preview hook identity")
    return key, digest


def check_preview_home(home: Path) -> None:
    """Refuse normal Codex customization; never inspect or copy the OAuth file."""
    try:
        if not home.is_dir() or home.is_symlink() or home.resolve(strict=True) != home:
            raise PreviewGuardError("A separate, unlinked Codex preview home is required")
        auth = home / "auth.json"
        if os.path.lexists(auth):
            attrs = auth.lstat()
            if not stat.S_ISREG(attrs.st_mode) or auth.is_symlink() or auth.stat().st_nlink > 1:
                raise PreviewGuardError("The preview Codex login must use an unlinked regular file")
        for name in ("hooks.json", "AGENTS.md", "AGENTS.override.md", "requirements.toml", "managed_config.toml",
                     "rules", "profiles"):
            if os.path.lexists(home / name):
                raise PreviewGuardError("The preview Codex home contains user configuration")
        # Codex itself populates these on a clean login. They are disabled in
        # the child, and must not be used to admit user-installed content.
        for name, defaults in (("skills", {".system"}), ("plugins", {"cache", ".remote-plugin-install-staging"})):
            directory = home / name
            if os.path.lexists(directory) and (directory.resolve(strict=True) != directory
                    or not directory.is_dir() or any(child.name not in defaults or child.is_symlink()
                                                     for child in directory.iterdir())):
                raise PreviewGuardError("The preview Codex home contains user configuration")
        config = home / "config.toml"
        if not os.path.lexists(config):
            return
        attrs = config.lstat()
        if not stat.S_ISREG(attrs.st_mode) or attrs.st_size > 8192:
            raise PreviewGuardError("The preview Codex configuration is not a small regular file")
        with config.open("rb") as handle:
            config_text = handle.read(8193).decode("utf-8")
        if len(config_text) > 8192 or tomllib.loads(config_text) not in ({}, {"cli_auth_credentials_store": "file"}):
            raise PreviewGuardError("Only file-based OAuth configuration is supported for preview")
    except (OSError, UnicodeError, tomllib.TOMLDecodeError) as exc:
        raise PreviewGuardError("The preview Codex configuration could not be verified") from exc


def preview_auth_home(root: Path) -> Path:
    home = root / "talk-desktop-private" / "codex-preview"
    check_preview_home(home)
    try:
        default = (Path.home() / ".codex").resolve()
        normal = Path(os.environ["CODEX_HOME"]).resolve() if os.environ.get("CODEX_HOME") else default
    except (OSError, ValueError, RuntimeError) as exc:
        raise PreviewGuardError("The separate preview login could not be verified") from exc
    if home in (normal, default) or not (home / "auth.json").is_file():
        raise PreviewGuardError("Sign in separately to the preview Codex home")
    return home


def _check_cancelled(cancelled: threading.Event | None) -> None:
    if cancelled is not None and cancelled.is_set():
        raise PreviewGuardError("Preview cancelled")


def guard_flags(identity: tuple[str, str] | None = None) -> tuple[str, ...]:
    flags = ("--strict-config", "--enable", "hooks", "--disable", "shell_tool", "--disable", "plugins",
             "-c", 'approval_policy="never"', "-c", 'sandbox_mode="read-only"',
             "-c", 'web_search="disabled"', "-c", "mcp_servers={}",
             "-c", "skills.bundled.enabled=false", "-c", "skills.include_instructions=false",
             "-c", 'cli_auth_credentials_store="file"', "-c", _GUARD)
    if identity is None:
        return flags
    key, digest = (json.dumps(part, ensure_ascii=False) for part in identity)
    return (*flags, "-c", f"hooks.state={{ {key} = {{ trusted_hash={digest} }} }}")


def verify_preview_config(result, identity: tuple[str, str]) -> None:
    config = result.get("config") if isinstance(result, dict) else None
    expected = {"plugins": {}, "mcp_servers": {}, "sandbox_mode": "read-only", "approval_policy": "never",
                "web_search": "disabled", "model_provider": "openai",
                "experimental_realtime_webrtc_call_base_url": None, "experimental_realtime_ws_base_url": None}
    if not isinstance(config, dict) or any(k not in config or config[k] != v for k, v in expected.items()):
        raise PreviewGuardError("Unexpected provider, tools or sandbox in the preview child")
    features, hooks, skills = config.get("features"), config.get("hooks"), config.get("skills")
    if (not isinstance(features, dict) or features.get("hooks") is not True or features.get("plugins") is not False
            or features.get("shell_tool") is not False or features.get("realtime_conversation") is not True
            or not isinstance(hooks, dict) or not isinstance(skills, dict)
            or skills.get("bundled") != {"enabled": False} or skills.get("include_instructions") is not False
            or skills.get("config") not in (None, [])):
        raise PreviewGuardError("Unexpected features in the preview child")
    key, digest = identity
    handler = {"type": "command", "command": "exit 2", "commandWindows": "exit /b 2", "timeout": 2,
               "async": False, "statusMessage": None, "onFailure": "block"}
    if (hooks.get("UserPromptSubmit") != [{"matcher": None, "hooks": [handler]}]
            or hooks.get("state") != {key: {"trusted_hash": digest}}
            or any(value != [] for name, value in hooks.items() if name not in {"UserPromptSubmit", "state"})):
        raise PreviewGuardError("The effective preview hook configuration changed")


def guarded_thread(transport, cwd: Path, identity: tuple[str, str], *, timeout=4, cancelled=None) -> str:
    """Attest before and after the ephemeral thread is created."""
    _check_cancelled(cancelled)
    verify_preview_config(transport.request("config/read", {"cwd": str(cwd), "includeLayers": False},
                                            timeout=timeout), identity)
    _check_cancelled(cancelled)
    inventory = transport.request("hooks/list", {"cwds": [str(cwd)]}, timeout=timeout)
    if verify_guard(inventory, trust="trusted") != identity:
        raise PreviewGuardError("The preview hook changed before thread creation")
    _check_cancelled(cancelled)
    result = transport.request("thread/start", {"cwd": str(cwd), "ephemeral": True,
                               "approvalPolicy": "never", "sandbox": "read-only", "modelProvider": "openai",
                               "allowProviderModelFallback": False}, timeout=timeout)
    thread = result.get("thread") if isinstance(result, dict) else None
    tid = thread.get("id") if isinstance(thread, dict) else None
    if not isinstance(tid, str) or not tid:
        raise PreviewGuardError("No temporary Codex thread")
    _check_cancelled(cancelled)
    if verify_guard(transport.request("hooks/list", {"threadId": tid}, timeout=timeout), trust="trusted") != identity:
        raise PreviewGuardError("The preview thread did not keep its guard")
    return tid


@contextmanager
def open_guarded_thread(binary: Path, auth_home: Path, *, cancelled=None):
    """Use the official file-based login without consuming a preview or copying auth."""
    if not binary.is_absolute() or not binary.is_file() or binary.is_symlink():
        raise PreviewGuardError("A native Codex executable is required")
    _check_cancelled(cancelled)
    check_preview_home(auth_home)
    with tempfile.TemporaryDirectory(prefix="talk-codex-preview-") as path:
        cwd = Path(path).resolve()
        env = {key: os.environ[key] for key in ("SYSTEMROOT", "WINDIR", "PATHEXT") if key in os.environ}
        if os.name == "nt":
            if not env.get("SYSTEMROOT"):
                raise PreviewGuardError("The Windows system directory is unavailable")
            system = Path(env["SYSTEMROOT"]) / "System32"
            env.update(PATH=str(system), COMSPEC=str(system / "cmd.exe"))
        else:
            env["PATH"] = os.defpath
        env.update({key: str(cwd) for key in ("HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "XDG_CONFIG_HOME",
                                               "XDG_DATA_HOME", "TEMP", "TMP", "TMPDIR")})
        # Inspect the declaration in a credential-free process first, not the live account.
        blocked = "http://127.0.0.1:0"
        probe_env = dict(env, CODEX_HOME=str(cwd), HTTP_PROXY=blocked, HTTPS_PROXY=blocked, ALL_PROXY=blocked)
        probe = CodexStdio._open(str(binary), probe_env, cwd=cwd, flags=guard_flags(), initialize_timeout=4,
                               cancelled=cancelled)
        try:
            _check_cancelled(cancelled)
            if probe.version != QUALIFIED_VOICE_VERSION:
                raise PreviewGuardError("The Codex preview guard is not qualified on this version")
            identity = verify_guard(probe.request("hooks/list", {"cwds": [str(cwd)]}, timeout=4), trust="untrusted")
        finally:
            probe.close()
        _check_cancelled(cancelled)
        check_preview_home(auth_home)
        _check_cancelled(cancelled)
        live = CodexStdio._open(str(binary), dict(env, CODEX_HOME=str(auth_home),
                                CODEX_REFRESH_TOKEN_URL_OVERRIDE="file:///hermes-preview-refresh-disabled"),
                                cwd=cwd, flags=guard_flags(identity), initialize_timeout=4, cancelled=cancelled)
        try:
            if live.version != QUALIFIED_VOICE_VERSION:
                raise PreviewGuardError("The Codex preview runtime changed")
            yield live, guarded_thread(live, cwd, identity, cancelled=cancelled)
        finally:
            live.close()


def negotiate_preview(call, binary: Path, auth_home: Path, voice: str, offer: str, recheck) -> dict:
    guard = open_guarded_thread(binary, auth_home, cancelled=call.abandoned)
    transport, tid = guard.__enter__()
    call.transport = transport
    started = False

    def close():
        try:
            if started and not call.events.ended:
                transport.request("thread/realtime/stop", {"threadId": tid}, timeout=2)
        except (RuntimeError, OSError):
            _log.warning("Codex did not acknowledge preview stop; closing the isolated child")
        finally:
            guard.__exit__(None, None, None)

    call.close_preview = close

    def request(method, params, timeout):
        if call.abandoned.is_set():
            raise PreviewGuardError("Preview cancelled")
        return transport.request(method, params, timeout=min(timeout, 4))

    _require_chatgpt(request)
    _require_runtime_voice(request, voice)
    recheck()
    call.events = transport.watch(tid)
    _check_cancelled(call.abandoned)
    started = True
    transport.request("thread/realtime/start", {
        "threadId": tid, "transport": {"type": "webrtc", "sdp": offer}, "version": LIVE_PROTOCOL,
        "model": BASELINE_MODEL, "voice": voice, "outputModality": "audio", "includeStartupContext": False,
        "clientManagedHandoffs": True, "delegationAckFiller": False,
        "prompt": 'Repeat only the neutral sentence: The morning light falls across the garden. Do not delegate.',
    }, timeout=4, cancelled=call.abandoned)
    answer, _ = call.events.wait_for_answer(timeout=5, cancelled=call.abandoned)
    return {"answer": answer, "threadId": tid, "preview": True, "requestedVoiceId": voice}


