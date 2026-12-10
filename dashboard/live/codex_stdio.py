"""One Codex app-server stdio connection. No plugin or session policy."""

from __future__ import annotations

import json
import os
import re
import subprocess
import tempfile
import threading
import time
from pathlib import Path


class CodexRpcError(RuntimeError):
    """The app-server explicitly rejected a JSON-RPC request."""

    def __init__(self, message: str, *, code: int | None = None):
        super().__init__(message)
        self.code = code


def _codex_runtime_version(binary: str, env: dict) -> str | None:
    try:
        version = subprocess.run([binary, "--version"], env=env, capture_output=True, text=True, timeout=5)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    match = re.fullmatch(r"codex-cli (\S+)", version.stdout.strip()) if version.returncode == 0 else None
    return match.group(1) if match else None


class RealtimeEvents:
    """Negotiation notifications for one thread on this connection."""

    def __init__(self, transport: CodexStdio, thread_id: str):
        self._transport = transport
        self.thread_id = thread_id
        self._answer = None
        self._session_id = None
        self._closed = False
        self._negotiated = False
        self._error = None

    def _accept(self, method, params):
        if method == "thread/realtime/started":
            self._session_id = params.get("realtimeSessionId")
        elif method == "thread/realtime/sdp":
            self._answer = self._answer or params.get("sdp")
        elif method == "thread/realtime/error" and not self._negotiated:
            self._error = "codex live: " + str(params.get("message"))[:300]
        elif method == "thread/realtime/closed":
            self._closed = True

    @property
    def ended(self) -> bool:
        with self._transport._changed:
            return self._closed or self._transport._eof

    def wait_for_end(self) -> None:
        with self._transport._changed:
            self._transport._changed.wait_for(lambda: self._closed or self._transport._eof)

    def wait_for_answer(self, timeout: float = 45, *, cancelled: threading.Event | None = None) -> tuple[str, str | None]:
        transport = self._transport
        with transport._changed:
            transport._wait_for(lambda: self._answer or self._error or self._closed or transport._eof,
                                time.monotonic() + timeout, cancelled)
            if self._error:
                raise RuntimeError(self._error)
            if self._closed or transport._eof:
                raise RuntimeError("codex live: sesión cerrada durante la negociación")
            if not self._answer:
                raise TimeoutError("codex live: sin SDP de respuesta")
            self._negotiated = True
            return self._answer, self._session_id


class CodexStdio:
    def __init__(self, proc, version: str | None):
        self.version = version
        self._proc = proc
        self._catalog_home = None
        self._metadata_only = False
        self._changed = threading.Condition()
        self._write_lock = threading.Lock()
        self._eof = False
        self._seq = 0
        self._pending: dict[int, dict | None] = {}
        self._events: RealtimeEvents | None = None
        self._reader = threading.Thread(target=self._read, daemon=True)
        self._reader.start()

    @classmethod
    def open(cls, binary: str | None) -> CodexStdio:
        if not binary:
            raise RuntimeError("codex no encontrado (PATH del servicio sin ~/.npm-global/bin)")
        env = os.environ.copy()
        env["PATH"] = os.pathsep.join(filter(None, (str(Path.home() / ".npm-global" / "bin"), env.get("PATH"))))
        env.pop("OPENAI_API_KEY", None)
        env.pop("CODEX_API_KEY", None)
        return cls._open(binary, env)

    @classmethod
    def open_catalog(cls, binary: str) -> CodexStdio:
        """Keep catalogue discovery clear of live Codex config and credentials."""
        home = tempfile.TemporaryDirectory(prefix="talk-codex-catalog-")
        isolated = home.name
        env = {key: os.environ[key] for key in ("PATH", "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT")
               if key in os.environ}
        env.update({key: isolated for key in ("CODEX_HOME", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA",
                                              "XDG_CONFIG_HOME", "XDG_DATA_HOME", "TMP", "TEMP", "TMPDIR")})
        # A reasoning catalogue can try provider discovery on some builds. There
        # is no usable provider endpoint or credential in this subprocess.
        blocked = "http://127.0.0.1:0"
        env.update(HTTP_PROXY=blocked, HTTPS_PROXY=blocked, ALL_PROXY=blocked)
        try:
            transport = cls._open(binary, env, catalog_dir=isolated)
        except BaseException:
            home.cleanup()
            raise
        transport._catalog_home = home
        return transport

    @classmethod
    def _open(cls, binary: str, env: dict, *, catalog_dir: str | None = None,
              cwd: Path | None = None, flags: tuple[str, ...] = (), initialize_timeout: float | None = None,
              cancelled: threading.Event | None = None) -> CodexStdio:
        if cancelled is not None and cancelled.is_set():
            raise RuntimeError("Codex startup cancelled")
        version = _codex_runtime_version(binary, env)
        args = [binary, "app-server", "--listen", "stdio://",
                "--enable", "realtime_conversation", "-c", "model_provider=openai",
                "-c", 'forced_login_method="chatgpt"', "-c", "suppress_unstable_features_warning=true"]
        if catalog_dir is not None:
            args.extend(("-c", 'cli_auth_credentials_store="file"',
                         "-c", 'chatgpt_base_url="http://127.0.0.1:0"',
                         "-c", 'openai_base_url="http://127.0.0.1:0"'))
        if cancelled is not None and cancelled.is_set():
            raise RuntimeError("Codex startup cancelled")
        proc = subprocess.Popen(
            [*args, *flags],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True, encoding="utf-8", bufsize=1, env=env, cwd=catalog_dir or cwd,
        )
        transport = cls(proc, version)
        transport._metadata_only = catalog_dir is not None
        try:
            transport.request("initialize", {"clientInfo": {"name": "hermes-talk-desktop", "version": "1.0"},
                                             "capabilities": {"experimentalApi": True}},
                              timeout=initialize_timeout if initialize_timeout is not None else (12 if catalog_dir else 25))
            transport._send({"jsonrpc": "2.0", "method": "initialized"})
        except BaseException:
            transport.close()
            raise
        return transport

    def _send(self, obj: dict) -> None:
        if self._metadata_only and obj.get("method") not in {
                "initialize", "initialized", "thread/realtime/listVoices", "model/list"}:
            raise RuntimeError("Not a catalogue RPC")
        with self._write_lock:
            if self._proc.poll() is not None:
                raise RuntimeError("codex app-server no disponible")
            self._proc.stdin.write(json.dumps(obj) + "\n")
            self._proc.stdin.flush()

    def _read(self) -> None:
        try:
            for line in self._proc.stdout:
                try:
                    message = json.loads(line)
                except ValueError:
                    continue
                if not isinstance(message, dict):
                    continue
                with self._changed:
                    rid = message.get("id")
                    if type(rid) is int and rid in self._pending and ("result" in message or "error" in message):
                        if self._pending[rid] is None:
                            self._pending[rid] = message
                            self._changed.notify_all()
                    elif self._events and isinstance(message.get("params"), dict) and rid is None:
                        params = message["params"]
                        if params.get("threadId") == self._events.thread_id:
                            self._events._accept(message.get("method"), params)
                            self._changed.notify_all()
        except (OSError, ValueError):
            pass
        finally:
            with self._changed:
                self._eof = True
                self._changed.notify_all()
            self._proc.stdout.close()

    def _wait_for(self, ready, deadline: float, cancelled: threading.Event | None) -> None:
        # Called with the condition held. Cancelling one wait must not signal
        # EOF: the preview worker still needs to send and receive Stop.
        if cancelled is None:
            self._changed.wait_for(ready, timeout=max(0, deadline - time.monotonic()))
            return
        while not (cancelled.is_set() or ready()) and (remaining := deadline - time.monotonic()) > 0:
            self._changed.wait(min(remaining, 0.1))
        if cancelled.is_set():
            raise RuntimeError("Codex voice opening cancelled")

    def request(self, method: str, params: dict, timeout: float = 30, *, cancelled: threading.Event | None = None):
        deadline = time.monotonic() + timeout
        with self._changed:
            self._seq += 1
            rid = self._seq
            self._pending[rid] = None
        try:
            if cancelled is not None and cancelled.is_set():
                raise RuntimeError("Codex voice opening cancelled")
            self._send({"jsonrpc": "2.0", "id": rid, "method": method, "params": params})
            with self._changed:
                self._wait_for(lambda: self._pending[rid] is not None or self._eof, deadline, cancelled)
                reply = self._pending[rid]
                if reply is None:
                    if self._eof:
                        raise RuntimeError("codex app-server no disponible")
                    raise TimeoutError(f"codex app-server: {method} sin respuesta")
            if "error" in reply:
                error = reply["error"]
                code = error.get("code") if isinstance(error, dict) else None
                raise CodexRpcError(str((error.get("message") if isinstance(error, dict) else None) or error)[:400],
                                    code=code if type(code) is int else None)
            return reply.get("result")
        finally:
            with self._changed:
                self._pending.pop(rid, None)

    def watch(self, thread_id: str) -> RealtimeEvents:
        with self._changed:
            self._events = RealtimeEvents(self, thread_id)
            return self._events

    def cancel(self) -> None:
        # Unblock the worker, which performs the single process teardown.
        with self._changed:
            self._eof = True
            self._changed.notify_all()

    def close(self) -> None:
        try:
            self._proc.stdin.close()  # EOF reaches Codex even when launched through a shim.
        except OSError:
            pass
        try:
            try:
                self._proc.wait(timeout=1)
            except subprocess.TimeoutExpired:
                self._proc.terminate()
                try:
                    self._proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    self._proc.kill()
                    self._proc.wait(timeout=4)
        except (OSError, subprocess.SubprocessError):
            pass
        finally:
            self._reader.join(timeout=1)
            if self._catalog_home is not None:
                self._catalog_home.cleanup()
                self._catalog_home = None

