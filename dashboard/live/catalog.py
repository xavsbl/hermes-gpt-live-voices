"""Read-only app-server metadata, scoped and cached separately from live calls."""

from __future__ import annotations

import hashlib
import logging
import time
from collections import OrderedDict
from concurrent.futures import Future, ThreadPoolExecutor
from contextlib import closing
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from uuid import uuid4

from .codex_stdio import CodexRpcError
from .contracts import Capabilities, LIVE_PROTOCOL, Pagination, VoiceStatus, opaque_id, session_voice_support

_log = logging.getLogger("hermes.plugins.talk-desktop")
_VOICES = "thread/realtime/listVoices"
_MODELS = "model/list"
_TIMEOUT = 5
_MAX_PAGES = 4
_MAX_SCOPES = 32


def _status(method):
    return {"status": "unknown", "source": method, "scope": "unknown", "evidence": "none"}


def _unobserved(model, voice_status: VoiceStatus = "unavailable") -> dict:
    return {
        "voices": {"status": voice_status, "items": []},
        "models": {"status": "not_exposed", "pagination": "unknown", "requested": model, "confirmed": None, "items": []},
        "features": {"voiceList": _status(_VOICES), "reasoningModelList": _status(_MODELS),
                     "sessionVoice": _status("qualifiedRuntime")},
    }


def _lookup(transport, method, params):
    try:
        return "supported", transport.request(method, params, timeout=_TIMEOUT)
    except CodexRpcError as exc:
        if exc.code in (-32601, 401):
            return ("unsupported" if exc.code == -32601 else "auth_required"), None
    except (RuntimeError, OSError):
        pass
    return "unknown", None


def discover(transport, model: str) -> dict:
    """Use only the two metadata RPCs, never list thread history or inspect an account."""
    result = _unobserved(model)
    support, payload = _lookup(transport, _VOICES, {})
    if support == "auth_required":
        return _unobserved(model, "auth_required")
    voices, features = result["voices"], result["features"]
    features["voiceList"].update(status=support, evidence="rpc" if support != "unknown" else "none")
    selectable = session_voice_support(transport.version, model)
    features["sessionVoice"].update(status=selectable, scope="session", evidence={
        "supported": "qualifiedRuntime", "unsupported": "schema", "unknown": "none"
    }[selectable])
    if support == "unsupported":
        voices["status"] = "unsupported"
    elif isinstance(payload, dict) and isinstance(payload.get("voices"), dict):
        ids = payload["voices"].get(LIVE_PROTOCOL)
        if ids is None:
            voices["status"] = "not_exposed"
        elif isinstance(ids, list) and len(ids) <= 512 and all(map(opaque_id, ids)):
            voices["status"] = "available" if ids else "empty"
            voices["items"] = [
                {"id": voice, "catalogued": True, "sessionSelectable": selectable,
                 "providerConfirmed": False, "scope": "unknown"} for voice in dict.fromkeys(ids)
            ]

    # Some runtimes list Codex reasoning models. Their entries are never promoted to
    # Live models, even with an identical ID. Only record whether pagination finished.
    support, pagination = _reasoning_pagination(transport)
    if support == "auth_required":
        return _unobserved(model, "auth_required")
    result["models"]["pagination"] = pagination
    features["reasoningModelList"].update(status=support, evidence="rpc" if support != "unknown" else "none")
    return result


def _reasoning_pagination(transport) -> tuple[str, Pagination]:
    cursor = None
    seen = set()
    for _ in range(_MAX_PAGES):
        params = {"limit": 50} if cursor is None else {"limit": 50, "cursor": cursor}
        support, data = _lookup(transport, _MODELS, params)
        if support == "auth_required":
            return support, "unknown"
        if support != "supported":
            if seen:
                return "supported", "incomplete"
            return support, "unsupported" if support == "unsupported" else "unknown"
        if not isinstance(data, dict) or not isinstance(data.get("data"), list):
            break
        cursor = data.get("nextCursor")
        if cursor is None:
            return "supported", "complete"
        if not isinstance(cursor, str) or not cursor or len(cursor) > 2048 or cursor in seen:
            break
        seen.add(cursor)
    return "supported", "incomplete"


def _stamp(binary):
    if binary:
        try:
            path = Path(binary).resolve(strict=True)
            s = path.stat()
            return path, s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns, s.st_ctime_ns
        except (OSError, RuntimeError):
            pass
    return None


def _time(value):
    return datetime.fromtimestamp(value, timezone.utc).isoformat()


class CapabilityCatalog:
    """Per-gateway in-memory cache of public metadata; no account identity or token."""

    def __init__(self, *, clock=time.time, ttl=900):
        self._clock = clock
        self._ttl = ttl
        self._lock = Lock()
        self._saved: OrderedDict[tuple, tuple[Capabilities, float]] = OrderedDict()
        self._pending = {}
        self._revoked = set()
        self._refreshing = set()

    def _revoke_home(self, home):
        # Fence other models and launchers immediately, before teardown or a
        # slow (possibly failing) digest can delay publication of the refusal.
        with self._lock:
            for key in tuple(self._saved):
                if key[0] == home:
                    self._saved.pop(key)
            self._revoked.update(probe for key, probe in self._pending.items() if key[0] == home)

    def _probe(self, home, binary, launcher, model, open_probe):
        # Open before launch. Only the single-flight leader starts a worker;
        # join it before closing the file, even if initialization fails.
        with launcher.open("rb") as artifact, ThreadPoolExecutor(max_workers=1) as pool:
            digest = pool.submit(hashlib.file_digest, artifact, "sha256")
            version, values = None, _unobserved(model)
            try:
                # Even an unchanged native launcher may wrap a different child.
                with closing(open_probe(str(Path(binary).absolute()))) as transport:
                    version = transport.version
                    values = discover(transport, model)
                    if values["voices"]["status"] == "auth_required":
                        self._revoke_home(home)
            except CodexRpcError as exc:
                if exc.code == 401:  # initialization can also refuse access
                    self._revoke_home(home)
            except (OSError, RuntimeError, ValueError):
                pass  # do not leak raw CLI errors, paths, or metadata payloads
            return version, digest.result().hexdigest(), values

    def get(self, home, binary, model, open_probe, *, refresh=False) -> Capabilities:
        stamp = _stamp(binary)
        key = (home, stamp, model)
        with self._lock:
            pending = self._pending.get(key)
            if pending is None and len(self._pending) >= _MAX_SCOPES:
                return self._snapshot(_unobserved(model), None, None, self._clock(), self._clock())
            leader = pending is None
            if leader:
                pending = self._pending[key] = Future()
            if refresh:
                self._refreshing.add(pending)
            previous = self._saved.get(key)
        if not leader:
            return deepcopy(pending.result())
        try:
            version = digest = None
            values = _unobserved(model)
            if stamp is not None:
                try:
                    version, digest, values = self._probe(home, binary, stamp[0], model, open_probe)
                except (OSError, RuntimeError, ValueError):
                    pass  # no publication of child metadata without a complete digest
            changed = _stamp(binary) != stamp
            if changed:
                version = digest = None
                values = _unobserved(model)
            if not isinstance(version, str) or not version.isascii() or not all(c.isalnum() or c in '.-+' for c in version) or len(version) > 48:
                version = None
            now = self._clock()
            with self._lock:
                revoked = pending in self._revoked
                if revoked:
                    values = _unobserved(model, "auth_required")
                expiry = now + self._ttl
                snapshot = self._snapshot(values, version, digest, now, expiry)
                if not revoked and not changed and stamp is not None and version is not None:
                    # A matching observation preserves the existing date and expiry.
                    # Only an explicit refresh renews unchanged data. Versions and
                    # payloads may change behind an unchanged launcher, so compare both.
                    if previous is not None and pending not in self._refreshing:
                        cached, old_expiry = previous
                        if all(snapshot[key] == cached[key] for key in ("source", "voices", "models", "features")):
                            expiry = old_expiry
                            snapshot = deepcopy(cached)
                            snapshot["stale"] = now >= expiry
                    self._saved[key] = (snapshot, expiry)
                    self._saved.move_to_end(key)
                    while len(self._saved) > _MAX_SCOPES:
                        self._saved.popitem(last=False)
                self._pending.pop(key)
                pending.set_result(snapshot)
            _log.info("codex capability generation=%s protocol=%s version=%s voices=%s model_pagination=%s",
                      snapshot["generation"], LIVE_PROTOCOL, version, values["voices"]["status"],
                      values["models"]["pagination"])
            return deepcopy(snapshot)
        except BaseException as exc:
            if not pending.done():
                pending.set_exception(exc)
            raise
        finally:
            with self._lock:
                if self._pending.get(key) is pending:
                    self._pending.pop(key)
                self._revoked.discard(pending)
                self._refreshing.discard(pending)

    @staticmethod
    def _snapshot(values, version, digest, observed, expires) -> Capabilities:
        return Capabilities(schemaVersion=1, generation=uuid4().hex, engine="codex", protocol=LIVE_PROTOCOL,
                            source={"kind": "isolatedAppServer", "codexVersion": version, "launcherSha256": digest,
                                    "accountVerified": False}, observedAt=_time(observed), expiresAt=_time(expires),
                            stale=observed >= expires, **values)
