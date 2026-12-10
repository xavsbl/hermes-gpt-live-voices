"""Versioned discovery contract. A catalogue is not a session receipt."""

from typing import Literal, TypedDict

LIVE_PROTOCOL = "v3"
QUALIFIED_VOICE_VERSION = "0.173.0"
BASELINE_MODEL = "gpt-live-1.1-codex"
Support = Literal["supported", "unsupported", "unknown"]
VoiceStatus = Literal["available", "empty", "not_exposed", "unsupported", "unavailable", "auth_required"]
Pagination = Literal["complete", "incomplete", "unsupported", "unknown"]


class Choice(TypedDict):
    id: str
    catalogued: bool
    sessionSelectable: Support
    providerConfirmed: bool
    scope: Literal["session", "account", "unknown"]


class Voices(TypedDict):
    status: VoiceStatus
    items: list[Choice]


class Models(TypedDict):
    status: Literal["not_exposed"]
    pagination: Pagination
    requested: str
    confirmed: None
    items: list[Choice]


class Capabilities(TypedDict):
    schemaVersion: Literal[1]
    generation: str
    engine: Literal["codex"]
    protocol: Literal["v3"]
    models: Models
    voices: Voices
    features: dict
    source: dict
    observedAt: str
    expiresAt: str
    stale: bool


def opaque_id(value: object) -> bool:
    # Reject malformed data without lowercasing, aliasing or trimming a valid ID.
    return isinstance(value, str) and 0 < len(value) <= 256 and value.isprintable() and value == value.strip()


def session_voice_support(version: str | None, model: str) -> Support:
    if version == QUALIFIED_VOICE_VERSION and model == BASELINE_MODEL:
        return "supported"
    if version == "0.174.0":  # voice is absent from the realtime start schema
        return "unsupported"
    return "unknown"

