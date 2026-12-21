"""Codex Live 1.1 call negotiation, separate from stdio and HTTP."""

from __future__ import annotations

import logging
import re
import time
from pathlib import Path

from .codex_stdio import CodexRpcError
from .contracts import BASELINE_MODEL, LIVE_PROTOCOL, opaque_id, session_voice_support
from .preferences import PreferenceError
from .sessions import LiveCall


CODEX_LIVE_MODEL = BASELINE_MODEL
_log = logging.getLogger("hermes.plugins.talk-desktop")
_RT_DROPPABLE = {
    "delegationackfiller": ("delegationAckFiller",),
}


def _rejected_field_name(message: str) -> str | None:
    match = re.search(r"unknown\s+field\s*[:=]?\s*[`'\"]?([A-Za-z_][A-Za-z0-9_.\-]*)", message, re.IGNORECASE)
    return match.group(1) if match else None


def _require_chatgpt(request) -> None:
    result = request("account/read", {"refreshToken": False}, timeout=15) or {}
    account = result.get("account") or {}
    if account.get("type") != "chatgpt":
        raise RuntimeError("Live Voice requires a Codex ChatGPT OAuth sign-in; API-key fallback is disabled.")


def _require_runtime_voice(request, voice: str) -> None:
    # Check metadata on the actual, credentialed transport, not just the
    # isolated L3 probe. Never list or mutate account voice settings.
    try:
        result = request("thread/realtime/listVoices", {}, timeout=5)
    except (CodexRpcError, OSError, RuntimeError) as exc:
        raise PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE") from exc
    versions = result.get("voices") if isinstance(result, dict) else None
    ids = versions.get(LIVE_PROTOCOL) if isinstance(versions, dict) else None
    if not isinstance(ids, list) or len(ids) > 512 or not all(map(opaque_id, ids)):
        raise PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE")
    if voice not in ids:
        raise PreferenceError(422, "VOICE_NOT_SELECTABLE")


def negotiate(call: LiveCall, open_transport, *, voice: str, offer: str, persona: str,
              instructions: str, client_managed: bool, agent_model: str | None,
              live_model: str = CODEX_LIVE_MODEL, managed: bool = False,
              initial_items: list[dict[str, str]] | None = None, identity: str | None = None) -> dict:
    # Leave time for teardown before Hermes' hosted 60s REST proxy can time out.
    deadline = time.monotonic() + 48

    def budget(timeout):
        if call.abandoned is not None and call.abandoned.is_set():
            raise RuntimeError("codex live: inicio cancelado")
        left = deadline - time.monotonic()
        if left <= 0:
            raise TimeoutError("codex live: negociación agotada")
        return min(left, timeout)

    transport = call.transport = open_transport()

    def request(method, params, timeout):
        return transport.request(method, params, timeout=budget(timeout))

    qualified = session_voice_support(transport.version, live_model) == "supported"
    if voice and not qualified:
        if managed:
            raise PreferenceError(422, "VOICE_UNSUPPORTED")
        raise RuntimeError(
            "LIVE_VOICE_UNSUPPORTED: explicit session voice requires the qualified Codex 0.173.0 runtime "
            "and the qualified Live model. No voice was substituted."
        )
    supports_items = managed and client_managed and qualified
    if initial_items is not None and not supports_items:
        raise PreferenceError(422, "CONTEXT_UNAVAILABLE")
    _require_chatgpt(request)
    if managed and voice:
        _require_runtime_voice(request, voice)

    def new_thread():
        body = {"cwd": str(Path.home()), "modelProvider": "openai", "ephemeral": True}
        if agent_model:
            body["model"] = agent_model
        result = request("thread/start", body, timeout=30)
        tid = ((result or {}).get("thread") or {}).get("id")
        if not tid:
            raise RuntimeError("codex: no se pudo crear el thread")
        return tid

    tid = new_thread()
    params = {
        "threadId": tid,
        "transport": {"type": "webrtc", "sdp": offer},
        "outputModality": "audio",
        "version": LIVE_PROTOCOL,
        "model": live_model,
        "prompt": persona,
        "realtimeStartInstructions": instructions,
        "clientManagedHandoffs": client_managed,
        "delegationAckFiller": True,
    }
    if client_managed:
        # Hermes supplies the identity. Do not mix in unrelated Codex workspace history.
        params["includeStartupContext"] = False
    # V3 WebRTC serializes this developer message as session.initial_items input_text,
    # independently of session.instructions. Never count it as a shared chat turn.
    if supports_items and identity:
        params["initialItems"] = [{"role": "developer", "text": identity}, *(initial_items or [])]
    elif initial_items is not None:
        params["initialItems"] = initial_items
    if voice:
        params["voice"] = voice

    def start_thread():
        # SDP can arrive before the JSON-RPC response.
        call.events = transport.watch(params["threadId"])
        request("thread/realtime/start", params, timeout=25)

    dropped = []
    while True:
        try:
            start_thread()
            break
        except CodexRpcError as exc:
            if initial_items is not None:
                # One consent, one submission. Never retry with less context or a new thread.
                raise PreferenceError(422, "CONTEXT_UNAVAILABLE") from None
            low = str(exc).lower()
            if "usage limit" in low or "hit your usage" in low:
                raise RuntimeError(
                    "LIVE_SIN_QUOTA: Codex reports a ChatGPT usage limit. No alternate engine was selected."
                ) from None
            name = _rejected_field_name(str(exc))
            norm = (name or "").replace("_", "").lower()
            if managed and norm == "voice" and voice:
                raise PreferenceError(422, "VOICE_UNSUPPORTED") from None
            if "initialItems" in params:
                # Identity-only opens also carry private context. Do not retry or echo it.
                raise PreferenceError(422, "CONTEXT_UNAVAILABLE") from None
            if "unknown field" in low:
                if norm == "clientmanagedhandoffs" and "clientManagedHandoffs" in params:
                    if client_managed:
                        raise RuntimeError(
                            "LIVE_HANDOFF_NO_SOPORTADO: el app-server de Codex no soporta clientManagedHandoffs; "
                            "actualiza Codex, usa delegation=server o el motor gpt-realtime"
                        ) from exc
                    group = ("clientManagedHandoffs",)
                else:
                    group = _RT_DROPPABLE.get(norm, ())
                present = [field for field in group if field in params]
                if present:
                    for field in present:
                        del params[field]
                    dropped.extend(present)
                    continue
                shown = f"'{name}'" if name else "(sin nombre legible)"
                raise RuntimeError(
                    f"codex live: el app-server rechazó el campo {shown} de thread/realtime/start "
                    f"y no se puede omitir: {str(exc)[:200]}"
                ) from exc
            missing = "thread" in low and any(word in low for word in ("not found", "no such", "not loaded", "missing"))
            already = "already" in low and (not managed or "thread" in low)
            if not missing and not already:
                raise
            if not missing:
                try:
                    request("thread/realtime/stop", {"threadId": tid}, timeout=8)
                except Exception:  # noqa: BLE001
                    pass
            # A retry cannot share the old thread's late SDP or error notifications.
            params["threadId"] = tid = new_thread()
            start_thread()
            break

    events = call.events
    assert events is not None
    try:
        answer, session_id = events.wait_for_answer(timeout=budget(45))
    except RuntimeError:
        # The asynchronous realtime/error notification may also quote submitted text.
        if "initialItems" in params:
            raise PreferenceError(422, "CONTEXT_UNAVAILABLE") from None
        raise
    result = {"answer": answer, "realtimeSessionId": session_id, "threadId": tid, "version": LIVE_PROTOCOL, "engine": "codex",
              "requestedModel": live_model, "authMode": "chatgpt",
              "handoff": "client" if client_managed else "server"}
    if initial_items is not None:
        result["initialItemCount"] = len(initial_items)
    if dropped:
        _log.warning("codex live: app-server no soporta %s (se omitieron)", ", ".join(dropped))
        result["droppedFields"] = dropped
        result["warning"] = "el app-server no soporta: " + ", ".join(dropped) + " (se omitieron)"
    return result
