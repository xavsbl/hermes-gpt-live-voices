"""Admission and ownership for the Codex voice lane of one gateway."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from .codex_stdio import CodexStdio, RealtimeEvents


class LiveBusy(RuntimeError):
    """The process already owns a call that cannot be replaced."""


@dataclass(frozen=True)
class AgentContext:
    profile: str | None
    home: Path
    bot_name: str
    language: str


@dataclass
class LiveCall:
    owner: AgentContext
    abandoned: threading.Event | None = None
    opening_id: str | None = None
    transport: CodexStdio | None = None
    events: RealtimeEvents | None = None
    confirmation: threading.Timer | None = None
    release_admission: Callable[[], None] | None = None
    preview_timeout: threading.Timer | None = None
    close_preview: Callable[[], None] | None = None

    @property
    def thread_id(self) -> str | None:
        return self.events.thread_id if self.events else None

    def close(self) -> None:
        if self.confirmation is not None:
            self.confirmation.cancel()
            self.confirmation = None
        if self.preview_timeout is not None:
            self.preview_timeout.cancel()
            self.preview_timeout = None
        try:
            if self.close_preview is not None:
                self.close_preview()
            elif self.transport is not None:
                self.transport.close()
        finally:
            release = self.release_admission
            self.release_admission = None
            if release is not None:
                release()


class LiveSessions:
    _confirmation_timeout = 20.0

    def __init__(self):
        self._lock = threading.Lock()
        self._active: LiveCall | None = None
        self._ready = False
        self._cancelled: dict[tuple[Path, str], float] = {}

    def start(self, owner, negotiate, abandoned: threading.Event, opening_id: str | None, *, acquire=None,
              preview_seconds: float | None = None) -> dict:
        with self._lock:
            if abandoned.is_set() or (opening_id and self._cancelled.get((owner.home, opening_id), 0) > time.monotonic()):
                raise RuntimeError("codex live: inicio cancelado")
            if self._active is not None:
                events = self._active.events
                if not self._ready or events is None or not events.ended:
                    raise LiveBusy("LIVE_BUSY: ya hay una llamada Codex Live en curso")
                self._release()
            release = acquire() if acquire is not None else None
            if abandoned.is_set():
                if release is not None:
                    release()
                raise RuntimeError("codex live: inicio cancelado")
            call = self._active = LiveCall(owner, abandoned, opening_id, release_admission=release)
            if preview_seconds is not None:
                call.preview_timeout = threading.Timer(preview_seconds, self._expire_preview, (call,))
                call.preview_timeout.daemon = True
                call.preview_timeout.start()
        try:
            result = negotiate(call)
        except BaseException:
            with self._lock:
                self._release()
            raise
        with self._lock:
            if abandoned.is_set():
                self._release()
                raise RuntimeError("codex live: inicio cancelado")
            self._ready = True
            if opening_id:
                # HTTP send completion may mean only that a proxy buffered
                # the answer. Keep this opening provisional until Desktop acks.
                call.confirmation = threading.Timer(self._confirmation_timeout, self._expire_opening, (call,))
                call.confirmation.daemon = True
                call.confirmation.start()
                result = {**result, "openingAck": True}
            threading.Thread(target=self._reap, args=(call,), daemon=True).start()
        return result

    def confirm(self, opening_id: str, thread_id: str, home: Path) -> bool:
        with self._lock:
            call = self._owned(thread_id, home)
            if call is None or call.opening_id != opening_id or call.events is None or call.events.ended:
                return False
            if call.confirmation is not None:
                call.confirmation.cancel()
                call.confirmation = None
            return True

    def _expire_opening(self, call: LiveCall) -> None:
        with self._lock:
            if self._active is call and call.confirmation is not None:
                self._release()

    def _expire_preview(self, call: LiveCall) -> None:
        with self._lock:
            if self._active is call and call.preview_timeout is not None:
                self._cancel_call(call)

    def cancel(self, abandoned: threading.Event) -> None:
        # A late cancellation must never close a newer call. Until negotiation
        # publishes its result the worker owns cleanup; setting the flag wakes it.
        abandoned.set()
        with self._lock:
            call = self._active
            if call is not None and call.abandoned is abandoned:
                self._cancel_call(call)

    def stop_opening(self, opening_id: str, home: Path) -> None:
        # A hosted gateway may not forward a disconnect to the plugin host.
        # An opening ID is scoped to the owner's home; it cannot stop another call.
        with self._lock:
            now = time.monotonic()
            self._cancelled = {key: expiry for key, expiry in self._cancelled.items() if expiry > now}
            if len(self._cancelled) >= 256:
                del self._cancelled[next(iter(self._cancelled))]
            self._cancelled[(home, opening_id)] = now + 120
            call = self._active
            if call is not None and call.owner.home == home and call.opening_id == opening_id:
                self._cancel_call(call)

    def _cancel_call(self, call: LiveCall) -> None:
        if call.abandoned is not None:
            call.abandoned.set()
        if self._ready:
            self._release()
        elif call.transport is not None and call.preview_timeout is None:
            # A preview still needs stdio to stop its own provider session.
            call.transport.cancel()

    def _reap(self, call: LiveCall) -> None:
        events = call.events
        if events is not None:
            events.wait_for_end()
            with self._lock:
                if self._active is call:
                    self._release()

    def _release(self) -> None:
        try:
            if self._active is not None:
                self._active.close()
        finally:
            self._active = None
            self._ready = False

    def _owned(self, thread_id: str, home: Path) -> LiveCall | None:
        # Never turn a missing or retired thread ID into the current call.
        call = self._active
        return call if self._ready and call and thread_id == call.thread_id and home == call.owner.home else None

    def interrupt(self, thread_id: str, turn_id: str, home: Path) -> None:
        with self._lock:
            call = self._owned(thread_id, home)
            if (call is None or call.preview_timeout is not None or call.events is None
                    or call.transport is None or call.events.ended):
                raise RuntimeError("codex live: threadId no activo")
            call.transport.request("turn/interrupt", {"threadId": thread_id, "turnId": turn_id}, timeout=8)

    def stop(self, thread_id: str, home: Path) -> None:
        with self._lock:
            call = self._owned(thread_id, home)
            if call is None:
                return
            try:
                if (call.close_preview is None and call.events is not None and call.transport is not None
                        and not call.events.ended):
                    call.transport.request("thread/realtime/stop", {"threadId": thread_id}, timeout=8)
            except Exception:  # stop is idempotent and best-effort on the wire
                pass
            finally:
                self._release()

