"""talk-desktop — backend half: mintea sesiones Realtime para el desktop nativo.

Reusa el lane Codex-OAuth del plugin hermes-talk (talk_* modules) y agrega lo
que el browser tab no tiene: identity por BOT (SOUL.md del profile del VPS)
y gestión de la sesión Codex OAuth (estado, login device-code, logout).

Routes (mounted at /api/plugins/talk-desktop/):
  GET  /status              → auth codex ok? profile list? modelo/voz configuradas?
  POST /session             → {profile?, voice?} → descriptor efímero (to_wire)
  GET  /codex/status        → estado de la sesión Codex (sin secretos) + login en curso
  POST /codex/login/start   → inicia `codex login --device-auth` (URL + código para el usuario)
  POST /codex/login/cancel  → cancela un login pendiente
  POST /codex/logout        → no borra nada: indica `hermes auth logout openai-codex` (la sesión es de Hermes)
  GET  /codex/usage         → uso/quota del plan ChatGPT (agent.account_usage de Hermes, solo lectura)
  GET  /voice/usage         → uso local acumulado de Live Voice (últimos 7 días)
  POST /voice/usage/report  → {durationMs, audioMs} → acumula la sesión al día (lo llama el renderer al colgar)
  POST /tool                → ejecuta una tool de voz (talk_tools) y devuelve texto para hablar
  POST /codexlive/session   → {profile?, voice?, offer(SDP)} → negocia GPT-Live (v3) vía codex app-server
  POST /codexlive/stop      → {threadId} → cierra la sesión realtime de Codex Live
  POST /codexlive/interrupt → {threadId, turnId} → interrumpe solo la llamada indicada
  GET  /codexlive/model     → modelo solicitado y autenticación requerida
  GET  /v1/capabilities    → catálogo Codex V3 de solo lectura (no inicia audio)
  GET/PUT /v1/preferences  → preferencias Codex V3 del perfil autenticado (CAS)

El secret efímero va SOLO al renderer del desktop. Con la suscripción ChatGPT el plugin
NUNCA toca el token: Hermes firma el request (`credentialed_provider_request`, requiere
`requires_auth: [openai-codex]` en plugin.yaml) con su propio refresh bajo lock.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path
from uuid import UUID

_PLUGIN_ROOT = Path(__file__).resolve().parent.parent
_TALK_VENDOR_ROOT = _PLUGIN_ROOT / "dashboard" / "talk_vendor"
_HERMES_TALK_ROOT = Path.home() / ".hermes" / "plugins" / "hermes-talk"
# Orden de precedencia (el último insertado gana): el plugin hermes-talk completo
# si está instalado; si no, el bundle vendorizado que viaja en el repo.
for _p in (str(_PLUGIN_ROOT), str(_TALK_VENDOR_ROOT), str(_HERMES_TALK_ROOT)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

from dashboard.live.catalog import CapabilityCatalog  # noqa: E402
from dashboard.live.codex_adapter import CODEX_LIVE_MODEL, negotiate  # noqa: E402
from dashboard.live.codex_stdio import CodexStdio  # noqa: E402
from dashboard.live.contracts import QUALIFIED_VOICE_VERSION, opaque_id  # noqa: E402
from dashboard.live.preferences import (  # noqa: E402
    PreferenceEdit, PreferenceError, PreferenceStore, acquire_voice_admission, invalid, require_selectable, unavailable,
    valid_owner, valid_revision,
)
from dashboard.live.preview import PREVIEW_SECONDS, negotiate_preview, preview_auth_home  # noqa: E402
from dashboard.live.sessions import AgentContext, LiveBusy, LiveSessions  # noqa: E402


def _load_vendored_talk_auth():
    """Pin `talk_auth` to the bundled copy, even when hermes-talk is installed.

    The vendored module never refreshes or rewrites a Codex token (Hermes signs those
    requests). Registering it in sys.modules first means any hermes-talk module that does
    `import talk_auth` in this process gets the same non-refreshing copy, so there is
    only one refresher: Hermes.
    """
    import importlib.util

    cached = sys.modules.get("talk_auth")
    vendored = _TALK_VENDOR_ROOT / "talk_auth.py"
    if cached is not None and Path(getattr(cached, "__file__", "") or "").resolve() == vendored.resolve():
        return cached
    spec = importlib.util.spec_from_file_location("talk_auth", vendored)
    module = importlib.util.module_from_spec(spec)
    sys.modules["talk_auth"] = module
    spec.loader.exec_module(module)
    return module


talk_auth = _load_vendored_talk_auth()
import talk_capabilities  # noqa: E402
import talk_config  # noqa: E402
import talk_host  # noqa: E402
import talk_identity  # noqa: E402
import talk_tools  # noqa: E402
import talk_wire  # noqa: E402

try:
    from fastapi import APIRouter, HTTPException, Request
except ImportError:  # pragma: no cover
    APIRouter = None
    HTTPException = None
    Request = None

router = APIRouter() if APIRouter else None
_log = logging.getLogger("hermes.plugins.talk-desktop")


def _legacy_profiles_root() -> Path:
    try:
        from hermes_constants import get_default_hermes_root
    except ImportError:
        # Older hosts and the standalone bundle only expose the current home.
        home = Path(talk_config.get_hermes_home())
        root = home.parent.parent if home.parent.name == "profiles" else home
    else:
        root = Path(get_default_hermes_root())
    return root / "profiles"


# Snapshot the legacy catalogue before /session temporarily overrides the home.
# Codex ownership is resolved separately from the authenticated request home.
_PROFILES_ROOT = _legacy_profiles_root()
_MINT_LOCK = threading.Lock()
_LIVE_SESSIONS = LiveSessions()
_CAPABILITY_CATALOG = CapabilityCatalog()


def _list_bots() -> list[str]:
    if not _PROFILES_ROOT.is_dir():
        return []
    return sorted(
        e.name for e in _PROFILES_ROOT.iterdir()
        if e.is_dir() and (e / "SOUL.md").is_file()
    )


def _profile_home(profile: str) -> Path | None:
    # Nombre de perfil simple (sin traversal). Los perfiles pueden ser symlinks
    # (p.ej. mi-bot → ~/.hermes-mi-bot), así que NO se exige que el path
    # resuelto quede bajo profiles/ — solo que el nombre sea seguro y exista.
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", profile or ""):
        return None
    p = _PROFILES_ROOT / profile
    if not p.is_dir():
        return None
    return p.resolve()


def _host_bot_name() -> str:
    """Nombre del bot host: `agent.name` del config.yaml del host; si no hay, "Hermes"."""
    try:
        import yaml  # PyYAML viene con Hermes

        cfg = yaml.safe_load((talk_config.get_hermes_home() / "config.yaml").read_text(encoding="utf-8")) or {}
        name = str(((cfg.get("agent") or {}).get("name") or "")).strip()
        if name and len(name) <= 64:
            return name
    except Exception:
        pass
    return "Hermes"


def _bot_display_name(profile: str, home: Path | None = None) -> str:
    """Nombre del bot desde el encabezado del SOUL.md; fallback al slug.

    Formatos vistos: "# SOUL.md — MiBot", "# Asistente — CEO de Acme", "# Ops",
    "# MiProyecto DevOps".
    """
    home = home if home is not None else _profile_home(profile)
    if home is not None:
        try:
            first = ((home / "SOUL.md").read_text(encoding="utf-8", errors="replace").splitlines() or [""])[0].strip()
        except OSError:
            first = ""
        first = re.sub(r"[^\w\sÁÉÍÓÚÜÑáéíóúüñ—·-]", " ", first.lstrip("#").strip())
        parts = [p.strip() for p in first.split("—") if p.strip()]
        name = ""
        for part in parts:
            if part.lower().replace(" ", "").startswith("soul.md") or part.lower().startswith("soul"):
                continue
            name = part
            break
        if not name and parts:
            name = parts[-1]
        name = name.split("·")[0].strip()
        if name:
            return name[:40]
    return profile.capitalize()


def _bot_identity_sections(profile: str, home: Path | None = None) -> dict[str, str]:
    """Identity del bot: SOUL.md del profile, con la misma sanitización que hermes-talk."""
    home = home if home is not None else _profile_home(profile)
    if home is None:
        return {}
    sections: dict[str, str] = {}
    soul = home / "SOUL.md"
    if soul.is_file():
        try:
            body = soul.read_text(encoding="utf-8", errors="replace").strip()
        except OSError:
            body = ""
        if body:
            try:
                body = talk_host._sanitize_identity_entries(body, "SOUL.md")
            except Exception:  # noqa: BLE001
                body = ""
            if body:
                sections["PERSONA"] = body[: talk_config.identity_char_limit("persona") or 8000]
    return sections


_DIRECTIVE_PATH = _PLUGIN_ROOT / "language_directive.txt"
_LANGUAGE_DIRECTIVE_DEFAULT = {
    "es": (
        '\n\nIDIOMA Y VOZ: Habla en el idioma en que te habla el usuario — si te habla en español, responde en '
        'español natural de Chile; si te habla en inglés, en inglés. Nunca mezcles idiomas ni respondas en '
        'inglés cuando te hablan en español. Tu voz debe sonar como la de un hablante nativo del idioma que '
        'estés usando.'
    ),
    "en": (
        '\n\nLANGUAGE AND VOICE: Speak the language the user speaks to you — if they speak Spanish, reply in '
        'natural Chilean Spanish; if they speak English, reply in English. Never mix languages or reply in '
        'English when the user speaks Spanish. Your voice should sound like a native speaker of the language '
        'you are using.'
    ),
    "de": (
        '\n\nSPRACHE UND STIMME: Sprich in der Sprache des Nutzers. Antworte auf Deutsch, wenn der Nutzer Deutsch '
        'spricht; auf Spanisch in natürlichem chilenischem Spanisch, wenn er Spanisch spricht; und auf Englisch, '
        'wenn er Englisch spricht. Mische niemals unnötig die Sprachen. Deine Stimme soll wie die eines '
        'Muttersprachlers der jeweils verwendeten Sprache klingen.'
    ),
}

_LANGUAGE_DIRECTIVE_BUNDLE = "\n\n".join(value.strip() for value in _LANGUAGE_DIRECTIVE_DEFAULT.values())


def _normalize_language(language: str | None) -> str:
    """Normalize supported locales; unknown or missing values default to English."""
    value = str(language or "").strip().lower().replace("_", "-").split("-", 1)[0]
    if value == "de":
        return "de"
    if value == "es":
        return "es"
    return "en"


def _language_directive(language: str = "en") -> str:
    """Select shipped defaults by locale; preserve custom file content verbatim."""
    try:
        if _DIRECTIVE_PATH.is_file():
            text = _DIRECTIVE_PATH.read_text(encoding="utf-8")
            shipped = {value.strip() for value in _LANGUAGE_DIRECTIVE_DEFAULT.values()}
            shipped.add(_LANGUAGE_DIRECTIVE_BUNDLE)
            shipped.add("\n\n".join(_LANGUAGE_DIRECTIVE_DEFAULT[key].strip() for key in ("es", "en")))
            if text.strip() and text.strip() not in shipped:
                return "\n\n" + text
    except OSError:
        pass
    return _LANGUAGE_DIRECTIVE_DEFAULT[_normalize_language(language)]


def _resolve_voice(requested: str | None) -> str:
    """Voice pedida o la configurada (TALK_VOICE / config)."""
    if requested:
        v = str(requested).strip().lower()
        if v in talk_config.OPENAI_REALTIME_VOICES:
            return v
        raise HTTPException(status_code=400, detail=f"voice '{v}' no disponible")
    try:
        return talk_config.voice() or "marin"
    except Exception:  # noqa: BLE001
        return "marin"


_SEND_TO_CHAT_DESC = (
    "Send a request to the user's currently open chat session so the REAL agent handles it "
    "with its full context, memory and tools. The request appears in that chat as a message "
    "from the user and the agent's reply streams there; you receive the reply text back and "
    "read or summarize it aloud. Use this whenever the user asks for actual work, actions, or "
    "information from their conversations, files or services \u2014 anything beyond a quick "
    "conversational answer. Do NOT use it for small talk or things you can answer instantly."
)


def _send_to_chat_tool() -> dict:
    return {
        "type": "function",
        "name": "send_to_chat",
        "description": _SEND_TO_CHAT_DESC,
        "parameters": {
            "type": "object",
            "properties": {
                "request": {
                    "type": "string",
                    "description": "The full request to hand to the agent, phrased naturally in the user's own language.",
                },
            },
            "required": ["request"],
        },
    }


def _mint_for(profile: str | None, voice: str, allow_chat: bool = True, language: str = "en"):
    """Mint con identity del bot (o del host si no se pide profile)."""
    language = _normalize_language(language)
    tools = talk_tools.default_talk_tools()
    if allow_chat:
        tools = tools + [_send_to_chat_tool()]
    if profile:
        sections = _bot_identity_sections(profile)
    else:
        sections = talk_host.host().identity_sections()
    instructions = talk_identity.build_instructions(
        sections,
        tools=tools,
        lane="dashboard",
        capabilities=talk_capabilities.instruction_section(),
    )
    instructions = instructions + _language_directive(language)
    if allow_chat:
        instructions += (
            (
                "\n\nVOICE + CHAT: The user has a chat open in the app. Answer quick questions and "
                "small talk directly yourself. When they ask for REAL WORK (doing, creating, reviewing, "
                "searching their information, or taking action), call send_to_chat with the complete "
                "request phrased naturally in their language. The system sends it to their open chat, "
                "where the real agent replies. You will then receive the result; read or summarize it "
                "aloud naturally in no more than 2-3 sentences. If no chat is open, the tool will tell you."
            ) if language == "en" else (
                "\n\nSPRACHE + CHAT: Der Nutzer hat einen Chat in der App geöffnet. Beantworte einfache Fragen und "
                "Smalltalk selbst. Wenn der Nutzer echte Arbeit verlangt (etwas erledigen, erstellen, prüfen, "
                "Informationen suchen oder handeln), rufe send_to_chat mit der vollständigen Anfrage in seiner "
                "Sprache auf. Das System sendet sie an den geöffneten Chat, wo der eigentliche Agent antwortet. "
                "Lies das Ergebnis anschließend natürlich in höchstens 2–3 Sätzen vor. Falls kein Chat geöffnet ist, "
                "weist dich das Tool darauf hin."
            ) if language == "de" else (
                "\n\nVOZ + CHAT: el usuario tiene un chat abierto en la aplicaci\u00f3n. Para conversaci\u00f3n "
                "r\u00e1pida, preguntas simples o charla, responde T\u00da directo. Cuando pida TRABAJO REAL "
                "(hacer, crear, revisar, buscar en sus cosas, actuar sobre algo), llama a send_to_chat con la "
                "petici\u00f3n completa y natural en su idioma: el sistema la env\u00eda a su chat abierto, el "
                "agente real responde all\u00ed, y luego recibir\u00e1s el resultado \u2014 l\u00e9elo o "
                "res\u00famelo en voz alta con naturalidad, m\u00e1ximo 2-3 frases. Si no hay chat abierto, "
                "la herramienta te lo dir\u00e1."
            )
        )
    instructions += _voice_policy(language)
    if profile:
        name = _bot_display_name(profile)
        if "You are Hermes, speaking live" in instructions:
            instructions = instructions.replace("You are Hermes, speaking live", f"You are {name}, speaking live", 1)
        instructions += (
            (
                f"\n\nIDENTITY: You are {name}. If asked who you are, "
                f"answer as {name} in that role — never say you are Hermes, a model, or a generic assistant."
            ) if language == "en" else (
                f"\n\nIDENTITÄT: Du bist {name}. Wenn du gefragt wirst, wer du bist, antworte als {name} in dieser Rolle — "
                "sage niemals, dass du Hermes, ein Modell oder ein allgemeiner Assistent bist."
            ) if language == "de" else (
                f"\n\nIDENTIDAD: Eres {name}. Si te preguntan quién eres, "
                f"responde como {name} con su rol — nunca digas que eres Hermes, un modelo, ni un asistente genérico."
            )
        )
    auth = talk_auth.resolve_auth()
    model = talk_config.talk_model()
    if auth.source == "codex-oauth":  # talk_auth.SOURCE_CODEX_OAUTH: no token, Hermes signs
        session = talk_wire.build_session_payload(
            model=model, voice=voice, instructions=instructions, tools=tools, text_output=False,
        )
        secret, expires_at_ms = talk_wire.parse_client_secret(_post_client_secret(session))
        descriptor = talk_wire.TalkSessionDescriptor(
            client_secret=secret,
            expires_at_ms=expires_at_ms,
            offer_url=talk_wire.OPENAI_REALTIME_OFFER_URL,
            model=model,
            voice=voice,
        )
    else:
        # The operator's own API key (TALK_OPENAI_API_KEY / OPENAI_API_KEY).
        descriptor = talk_wire.mint_ephemeral_session(
            auth_token=auth.token,
            model=model,
            voice=voice,
            instructions=instructions,
            tools=tools,
            text_output=False,
        )
    return descriptor, auth


# ── Hermes-signed provider requests (the plugin never holds the Codex token) ──

_HERMES_LOGOUT_CMD = "hermes auth logout openai-codex"


def _provider_requests():
    """Hermes core's signed-request API; None on a Hermes too old to ship it."""
    try:
        from hermes_cli import plugin_provider_requests
    except ImportError:
        return None
    return plugin_provider_requests


def _post_client_secret(session: dict) -> dict:
    """Mint a Realtime client secret with the user's Hermes openai-codex sign-in.

    Hermes resolves the token through its own locked refresh, sends it only to
    api.openai.com and never follows redirects. This must stay a plugin function
    called from plugin code: Hermes attributes the request to the plugin it finds
    on the call stack, and checks `requires_auth: [openai-codex]` in plugin.yaml.
    """
    ppr = _provider_requests()
    if ppr is None:
        raise talk_wire.TalkUpstreamError(
            "This Hermes is too old for subscription voice: update Hermes "
            "(it needs core-signed provider requests), or set TALK_OPENAI_API_KEY."
        )
    try:
        r = ppr.credentialed_provider_request(
            "openai-codex", "POST", talk_wire.CLIENT_SECRETS_URL,
            json={"session": session}, timeout=30,
        )
    except ppr.ProviderNotSignedIn as exc:
        raise talk_wire.TalkUpstreamError(str(exc)) from exc
    if r.status >= 400:
        raise talk_wire.TalkUpstreamError(
            f"OpenAI Realtime client secret failed ({r.status}): {r.text[:300]}"
        )
    try:
        payload = r.json()
    except Exception as exc:  # noqa: BLE001
        raise talk_wire.TalkUpstreamError("OpenAI Realtime client secret returned non-JSON") from exc
    if not isinstance(payload, dict):
        raise talk_wire.TalkUpstreamError("OpenAI Realtime client secret returned invalid payload")
    return payload


# Hermes labels the Codex windows "Session" (5h) and "Weekly"; the panel keeps its own labels.
_CODEX_WINDOWS = {"session": ("5h", 300), "weekly": ("semanal", 7 * 1440)}


def _window_minutes(label: str) -> tuple[str, int | None]:
    return _CODEX_WINDOWS.get((label or "").strip().lower(), (str(label), None))


def _codex_usage_snapshot() -> dict:
    """Plan usage from Hermes's own read-only fetcher, in the panel's shape."""
    try:
        from agent.account_usage import fetch_account_usage
    except ImportError:
        return {"ok": False, "error": "update Hermes to read Codex usage"}
    try:
        snap = fetch_account_usage("openai-codex", read_only=True)
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"[:160]}
    if snap is None:
        return {"ok": False, "error": "usage unavailable (sign in to openai-codex in Hermes)"}
    if getattr(snap, "unavailable_reason", None):
        return {"ok": False, "error": str(snap.unavailable_reason)[:160]}
    windows: dict = {}
    for w in getattr(snap, "windows", ()) or ():
        if getattr(w, "scope", "account") != "account":
            continue
        reset = getattr(w, "reset_at", None)
        label, minutes = _window_minutes(str(w.label))
        windows[label] = {
            "usedPercent": None if w.used_percent is None else round(float(w.used_percent)),
            "windowMinutes": minutes,
            "resetsAt": int(reset.timestamp()) if reset is not None else None,
        }
    return {"ok": True, "plan": getattr(snap, "plan", None) or None, "windows": windows}


# ── Codex OAuth: sesión de voz (device-code login / logout / status) ─────────

_LOGIN_URL = "https://auth.openai.com/codex/device"
_URL_RE = re.compile(r"https://auth\.openai\.com/codex/device")
# Device code is a hyphenated uppercase token (codex 0.145 prints e.g.
# "IK34-27GA1"). codex wraps it in ANSI SGR colour codes with no surrounding
# whitespace, so the escape's trailing "m" (a word char) sits right before the
# code and defeats a leading \b word boundary — the old pattern silently never
# matched, so the code was never exposed (the URL regex has no \b, which is
# exactly why copying the sign-in link worked). Strip ANSI first, then match.
_ANSI_RE = re.compile(r"\x1b\[[0-9;]*m")
_CODE_RE = re.compile(r"\b([A-Z0-9]{4}-[A-Z0-9]{4,5})\b")
_LOGIN_TIMEOUT_S = 16 * 60

_LOGIN: dict = {
    "status": "idle",  # idle | pending | done | error
    "url": None,
    "code": None,
    "message": None,
    "started_at": None,
    "proc": None,
    "output": "",
}
_LOGIN_LOCK = threading.Lock()


def _codex_auth_path() -> Path:
    configured = os.environ.get("CODEX_HOME", "").strip()
    base = Path(configured) if configured else Path.home() / ".codex"
    return base / "auth.json"


def _codex_binary() -> str | None:
    candidates = (str(Path.home() / ".local" / "bin" / "codex"), shutil.which("codex"), "/usr/local/bin/codex")
    for cand in candidates:
        if cand and os.access(cand, os.X_OK):
            return cand
    return None


def _terminate(proc) -> None:
    try:
        proc.terminate()
        try:
            proc.wait(timeout=4)
        except Exception:  # noqa: BLE001
            proc.kill()
    except Exception:  # noqa: BLE001
        pass


def _login_reader(proc) -> None:
    try:
        for line in iter(proc.stdout.readline, ""):
            _LOGIN["output"] = (_LOGIN["output"] + line)[-4000:]
            clean = _ANSI_RE.sub("", line)
            if not _LOGIN["url"]:
                m = _URL_RE.search(clean)
                if m:
                    _LOGIN["url"] = m.group(0)
            if not _LOGIN["code"]:
                m = _CODE_RE.search(clean)
                if m:
                    _LOGIN["code"] = m.group(1)
    except Exception:  # noqa: BLE001
        pass


def _login_check() -> None:
    """Fold the device-login process state into _LOGIN (call before reporting)."""
    proc = _LOGIN.get("proc")
    if _LOGIN.get("status") != "pending":
        return
    if proc is not None and proc.poll() is None:
        started = _LOGIN.get("started_at") or 0
        if time.time() - started > _LOGIN_TIMEOUT_S:
            _terminate(proc)
            _LOGIN.update(status="error", message_code="timeout", message=None, proc=None)
        return
    # process finished (or vanished)
    try:
        diag = talk_auth.auth_diagnostic()
        state = diag.get("codex_oauth")
    except Exception:  # noqa: BLE001
        state = None
    if state in {"valid", "expired"}:
        _LOGIN.update(status="done", message_code="done", message=None, proc=None, url=None, code=None,
                      output="")
    else:
        tail = " / ".join((_LOGIN.get("output") or "").strip().splitlines()[-3:])
        _LOGIN.update(status="error", message_code="failed", message=(f"Details: {tail}" if tail else None),
                      proc=None)


def _start_codex_login() -> dict:
    with _LOGIN_LOCK:
        _login_check()
        proc = _LOGIN.get("proc")
        if proc is not None and proc.poll() is None:
            _terminate(proc)
        binary = _codex_binary()
        if not binary:
            return {"ok": False, "message_code": "codex_missing"}
        # Respaldo de la sesión actual: iniciar un login nuevo puede reemplazar/limpiar
        # ~/.codex/auth.json antes de completarse (verificado 2026-09-11).
        auth_path = _codex_auth_path()
        if auth_path.exists():
            try:
                ts = time.strftime("%Y%m%dT%H%M%SZ", time.gmtime())
                shutil.copy2(auth_path, auth_path.with_name(f"auth.json.bak-pre-login-{ts}"))
            except OSError:
                pass
        env = os.environ.copy()
        # El home resuelto (CODEX_HOME si está definido) es el mismo que usan
        # backup/estado/logout: no se poppea para que todo lea el mismo auth.json.
        proc = subprocess.Popen(
            [binary, "login", "--device-auth"],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
            env=env,
            cwd=str(Path.home()),
        )
        _LOGIN.update(status="pending", url=None, code=None, message=None,
                      started_at=time.time(), proc=proc, output="")
        threading.Thread(target=_login_reader, args=(proc,), daemon=True).start()
    # el reader tarda unos ms en capturar URL/código — esperar un poco
    deadline = time.time() + 8
    while time.time() < deadline and not (_LOGIN.get("url") and _LOGIN.get("code")):
        time.sleep(0.2)
    return {"ok": True, "url": _LOGIN.get("url") or _LOGIN_URL, "code": _LOGIN.get("code"),
            "status": _LOGIN["status"]}


if router is not None:

    @router.get("/status")
    async def status(request: Request) -> dict:
        try:
            auth = talk_auth.resolve_auth()
            auth_source = auth.source
        except Exception as exc:  # noqa: BLE001
            auth_source = f"unavailable: {exc}"
        return {
            "ok": True,
            "auth": auth_source,
            "model": talk_config.talk_model(),
            "voices": list(talk_config.OPENAI_REALTIME_VOICES),
            "bots": await asyncio.to_thread(_status_bots, request),
        }

    @router.post("/session")
    async def create_session(request: Request) -> dict:
        body = {}
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        profile = str(body.get("profile") or "").strip() or None
        allow_chat = bool(body.get("allowChat", True))
        selected_home = _profile_home(profile) if profile else None
        if profile and (selected_home is None or not _named_voice_home_live(_PROFILES_ROOT / profile)
                        or not _eligible_voice_home(selected_home)):
            raise HTTPException(status_code=400, detail=f"perfil '{profile}' no existe")
        voice = _resolve_voice(body.get("voice"))

        def _do():
            # Serializar mints con identity override: el patch de get_hermes_home es
            # global al proceso mientras dura _mint_for; un mint a la vez. El lock
            # vive en este worker, no en el coroutine: un threading.Lock tomado a
            # través de un await bloquea el event loop — al esperar el lock, el
            # callback que lo liberaría no puede correr (deadlock). Así el override
            # también se restaura en el mismo worker que mintea.
            with _MINT_LOCK:
                if profile:
                    orig = talk_config.get_hermes_home
                    talk_config.get_hermes_home = lambda: selected_home
                    try:
                        return _mint_for(profile, voice, allow_chat, body.get("language"))
                    finally:
                        talk_config.get_hermes_home = orig
                return _mint_for(None, voice, allow_chat, body.get("language"))

        descriptor, auth = await asyncio.to_thread(_do)
        return {
            "ok": True,
            "profile": profile,
            "botName": _bot_display_name(profile) if profile else _host_bot_name(),
            **descriptor.to_wire(),
            "authSource": auth.source,
            "voiceMode": "native",
        }

    @router.get("/codex/status")
    async def codex_status() -> dict:
        _login_check()
        try:
            st = talk_auth.auth_status()
            diag = talk_auth.auth_diagnostic()
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "error": f"{type(exc).__name__}: {exc}",
                    "login": {k: _LOGIN.get(k) for k in ("status", "url", "code", "message")}}
        return {
            "ok": True,
            "configured": st.get("configured"),
            "lane": st.get("source"),
            "detail": st.get("detail"),
            "codexOauth": diag.get("codex_oauth"),
            "refreshRequired": diag.get("refresh_required"),
            "preference": diag.get("preference"),
            "login": {k: _LOGIN.get(k) for k in ("status", "url", "code", "message")},
        }

    @router.get("/codex/usage")
    async def codex_usage() -> dict:
        return await asyncio.to_thread(_codex_usage_snapshot)

    # ── uso de Live Voice (metrado local por sesión) ──────────────────────────
    _VU_FILE = _PLUGIN_ROOT / "data" / "voice-usage.json"
    _VU_LOCK = threading.Lock()

    def _vu_load() -> dict:
        try:
            data = json.loads(_VU_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("sessions"), list):
                return data
        except Exception:  # noqa: BLE001
            pass
        return {"sessions": []}

    def _vu_save(data: dict) -> None:
        try:
            _VU_FILE.parent.mkdir(parents=True, exist_ok=True)
            _VU_FILE.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        except Exception:  # noqa: BLE001
            pass

    @router.post("/voice/usage/report")
    async def voice_usage_report(request: Request) -> dict:
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        dur = max(0, int((body or {}).get("durationMs") or 0))
        aud = max(0, int((body or {}).get("audioMs") or 0))
        if dur <= 0:
            return {"ok": False, "error": "durationMs requerido"}
        now_ms = int(time.time() * 1000)
        with _VU_LOCK:
            data = _vu_load()
            sess = data.setdefault("sessions", [])
            sess.append({"t": now_ms, "ms": dur, "audio_ms": aud})
            keep = [s for s in sess if isinstance(s, dict) and int(s.get("t") or 0) > now_ms - 8 * 24 * 3600 * 1000]
            data["sessions"] = keep[-2000:]
            _vu_save(data)
        return {"ok": True}

    @router.get("/voice/usage")
    async def voice_usage() -> dict:
        with _VU_LOCK:
            data = _vu_load()
        import datetime as _dt
        now_ms = int(time.time() * 1000)
        midnight = _dt.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        today_ms = int(midnight.timestamp() * 1000)
        sess = [s for s in (data.get("sessions") or []) if isinstance(s, dict)]

        def agg(since_ms: int) -> dict:
            ms = aud = n = 0
            for s in sess:
                if int(s.get("t") or 0) >= since_ms:
                    ms += int(s.get("ms") or 0)
                    aud += int(s.get("audio_ms") or 0)
                    n += 1
            return {"minutes": ms / 60000.0, "audioMinutes": aud / 60000.0, "sessions": n}

        return {
            "ok": True,
            "rolling5h": agg(now_ms - 5 * 3600 * 1000),
            "rolling24h": agg(now_ms - 24 * 3600 * 1000),
            "week": agg(now_ms - 7 * 24 * 3600 * 1000),
            "today": agg(today_ms),
        }

    @router.post("/tool")
    async def run_tool(request: Request) -> dict:
        body = {}
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        language = _normalize_language(body.get("language"))
        name = str(body.get("name") or "").strip()
        arguments = body.get("arguments")
        if not isinstance(arguments, dict):
            arguments = {}
        if not name:
            raise HTTPException(status_code=400, detail=("name is required" if language == "en" else "Name ist erforderlich" if language == "de" else "name requerido"))
        try:
            output = await asyncio.wait_for(
                asyncio.to_thread(
                    talk_tools.execute_talk_tool, name, arguments,
                    **({"language": language} if getattr(talk_tools, "SUPPORTS_LANGUAGE", False) else {}),
                ),
                timeout=110,
            )
        except asyncio.TimeoutError:
            output = (
                (
                    f"The tool {name} is still running; I will stop waiting here. "
                    "Ask me to check the result in a moment."
                ) if language == "en" else (
                    f"Das Tool {name} läuft noch; ich warte hier nicht länger. Bitte mich gleich, das Ergebnis zu prüfen."
                ) if language == "de" else (
                    f"La herramienta {name} sigue corriendo; no espero más aquí. "
                    "Pídeme revisar el resultado en un momento."
                )
            )
        except talk_tools.TalkToolError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        return {"ok": True, "output": output}

    @router.post("/codex/login/start")
    async def codex_login_start() -> dict:
        return await asyncio.to_thread(_start_codex_login)

    @router.post("/codex/login/cancel")
    async def codex_login_cancel() -> dict:
        with _LOGIN_LOCK:
            proc = _LOGIN.get("proc")
            if proc is not None and proc.poll() is None:
                _terminate(proc)
            _LOGIN.update(status="idle", proc=None, url=None, code=None, message=None, output="")

        def _restore_if_needed() -> None:
            # Un login cancelado puede dejar ~/.codex/auth.json limpio; restaurar el
            # respaldo pre-login más reciente para no perder la sesión previa.
            path = _codex_auth_path()
            if path.exists():
                return
            backups = sorted(path.parent.glob("auth.json.bak-pre-login-*"))
            if backups:
                try:
                    shutil.copy2(backups[-1], path)
                except OSError:
                    pass

        await asyncio.to_thread(_restore_if_needed)
        return {"ok": True}

    @router.post("/codex/logout")
    async def codex_logout() -> dict:
        # The sign-in belongs to Hermes (and the Codex CLI), not to this plugin: deleting
        # ~/.codex/auth.json here used to sign the Codex CLI out too. Point at Hermes instead.
        return {
            "ok": False,
            "managedBy": "hermes",
            "command": _HERMES_LOGOUT_CMD,
            "message": f"Sign out with `{_HERMES_LOGOUT_CMD}` or Hermes Desktop > Providers.",
        }


# ── GPT-Live (v3/frameless) vía codex app-server ───────
#
# El app-server de Codex (>=0.154) negocia una sesión WebRTC contra el backend
# de ChatGPT usando la suscripción (model_provider=openai). El cliente manda su
# SDP offer; acá se devuelve el answer. El audio va directo cliente<->OpenAI.

def _codex_binary() -> str | None:
    """Prefer the plugin's separately installed Codex release; preserve the stock resolver."""
    local_root = globals().get("_PLUGIN_ROOT")
    if local_root is not None:
        home = Path(local_root).parents[1]
        exe = "codex.exe" if os.name == "nt" else "codex"
        roots = (home, home.parents[1]) if home.parent.name == "profiles" else (home,)
        for root in roots:
            pinned = root / "tools" / "codex-live" / QUALIFIED_VOICE_VERSION / exe
            if pinned.is_file() and os.access(pinned, os.X_OK):
                return str(pinned)
    try:
        found = shutil.which("codex")
    except Exception:  # noqa: BLE001
        found = None
    if found:
        return found

    if os.name == "nt":
        appdata = os.environ.get("APPDATA", "").strip()
        if appdata:
            for name in ("codex.exe", "codex.cmd", "codex"):
                candidate = Path(appdata) / "npm" / name
                if candidate.is_file():
                    return str(candidate)

        tool_roots: list[Path] = []
        hermes_home = os.environ.get("HERMES_HOME", "").strip()
        if hermes_home:
            tool_roots.append(Path(hermes_home) / "tools")
        plugin_root = globals().get("_PLUGIN_ROOT")
        if plugin_root is not None:
            try:
                tool_roots.append(Path(plugin_root).parents[1] / "tools")
            except IndexError:
                pass
        local_app_data = os.environ.get("LOCALAPPDATA", "").strip()
        if local_app_data:
            tool_roots.append(Path(local_app_data) / "hermes" / "tools")

        seen_roots: set[Path] = set()
        for tool_root in tool_roots:
            if tool_root in seen_roots:
                continue
            seen_roots.add(tool_root)
            try:
                node_dirs = sorted(tool_root.glob("node-*-win32-*"), reverse=True)
            except OSError:
                node_dirs = []
            for node_dir in node_dirs:
                for name in ("codex.exe", "codex.cmd", "codex"):
                    candidate = node_dir / name
                    if candidate.is_file():
                        return str(candidate)

    for cand in (Path.home() / ".npm-global" / "bin" / "codex",
                 Path("/usr/local/bin/codex"),
                 Path.home() / ".local" / "bin" / "codex",
                 Path("/usr/bin/codex")):
        if cand.exists():
            return str(cand)
    try:
        out = subprocess.run(["bash", "-lc", "command -v codex"], capture_output=True, text=True, timeout=10)
        if out.returncode == 0 and out.stdout.strip():
            return out.stdout.strip().splitlines()[0]
    except Exception:  # noqa: BLE001
        pass
    return None

def _codexlive_persona(owner: AgentContext) -> str:
    profile, language, name = owner.profile, owner.language, owner.bot_name
    if profile:
        sections = _bot_identity_sections(profile, owner.home)
    else:
        sections = talk_host.host().identity_sections()
    base = talk_identity.build_instructions(sections, tools=[], lane="dashboard")
    if profile and "You are Hermes, speaking live" in base:
        base = base.replace("You are Hermes, speaking live", f"You are {name}, speaking live", 1)
    base += _language_directive(language)
    base += (
        (
            f"\n\nVOICE: You are speaking with the user in a live voice session. Keep replies brief, natural, and to the point."
            f" IDENTITY: You are {name}; if asked who you are, answer as {name} in that role — never as a generic assistant."
        ) if language == "en" else (
            f"STIMME: Du sprichst mit dem Nutzer in einer Live-Sprachsitzung. Antworte kurz, natürlich und auf den Punkt."
            f"\n\nIDENTITÄT: Du bist {name}; wenn du gefragt wirst, wer du bist, antworte als {name} in dieser Rolle — nie als allgemeiner Assistent."
        ) if language == "de" else (
            f"\n\nVOZ: hablas con el usuario en una sesión de voz en vivo. Respuestas breves, naturales y al grano."
            f" IDENTIDAD: eres {name}; si te preguntan quién eres, responde como {name} con su rol — nunca como un asistente genérico."
        )
    )
    base += _voice_policy(language)
    return base


_AGENT_INSTR = {
    "es": (
        'Estás conectado a una sesión de voz en vivo con el usuario. Cuando la sesión de voz te delegue una '
        'petición, actúala con tus herramientas y responde conciso: tu texto se leerá en voz alta.'
    ),
    "en": (
        'You are connected to a live voice session with the user. When the voice session delegates a request '
        'to you, carry it out with your tools and reply concisely: your text will be read aloud.'
    ),
    "de": (
        'Du bist mit einer Live-Sprachsitzung des Nutzers verbunden. Wenn die Sprachsitzung dir eine Anfrage '
        'weitergibt, erledige sie mit deinen Tools und antworte knapp: Dein Text wird vorgelesen.'
    ),
}

# Modo cliente (default): el CLIENTE ejecuta lo que la voz pide (chat de Hermes del usuario).
# El core igual rutea cada delegación a este thread como fallback fantasma — si el agente
# hiciera trabajo aquí (tool calls, gpt-5.6-sol), quemaría el plan ChatGPT y duplicaría todo.
# Esta instrucción lo neutraliza: responder 'skip' sin usar herramientas.
_AGENT_INSTR_SKIP = {
    "es": (
        'Estás conectado a una sesión de voz en vivo, pero es el CLIENTE (la app) quien ejecuta las '
        'peticiones de esa sesión. Si recibes un mensaje <realtime_delegation>, NO ejecutes nada, NO uses '
        'herramientas y NO leas archivos: responde únicamente la palabra: skip'
    ),
    "en": (
        'You are connected to a live voice session, but the CLIENT (the app) executes the requests from that '
        'session. If you receive a <realtime_delegation> message, do NOT execute anything, do NOT use tools, '
        'and do NOT read files: reply with only the word: skip'
    ),
    "de": (
        'Du bist mit einer Live-Sprachsitzung verbunden, aber der CLIENT (die App) führt die Anfragen aus. '
        'Wenn du eine <realtime_delegation>-Nachricht erhältst, führe nichts aus, verwende keine Tools und '
        'lies keine Dateien: Antworte ausschließlich mit dem Wort: skip'
    ),
}

# Política de delegación para el MODELO DE VOZ (el que decide qué pasa al backend).
# Sin esto delega cualquier cosa (saludos, fragmentos, "aló") y satura el chat con turnos largos.
_VOICE_POLICY = (
    "\n\nVOICE DELEGATION POLICY (live call):\n"
    "- Delegate to the chat/backend ONLY when the user asks you to DO something (check, review, find, run, make, fix, send, remember) or when answering needs real facts/actions from the backend.\n"
    "- Do NOT delegate greetings, small talk, acknowledgements, filler, thinking out loud, fragments, or repeats of something already answered (e.g. 'dale', 'ok', 'ya', 'bueno', '¿aló?', '¿me escuchas?'). Answer those yourself, briefly, or stay quiet.\n"
    "- If the request is unclear, ask ONE short clarifying question yourself instead of delegating.\n"
    "- While a task is running: say ONE brief line in the user's language ('sure, I will check') and WAIT silently; do not guess results, do not delegate again in the meantime; if the user speaks, tell them you are still on it.\n"
    "- When the result arrives, read the key facts back in one or two short sentences."
)

_VOICE_POLICY_DE = (
    "\n\nRICHTLINIE ZUR WEITERGABE (Live-Anruf):\n"
    "- Gib eine Anfrage NUR dann an den Chat/das Backend weiter, wenn der Nutzer dich bittet, etwas zu TUN "
    "(prüfen, nachsehen, finden, ausführen, erstellen, korrigieren, senden, merken) oder eine Antwort echte "
    "Informationen bzw. Aktionen aus dem Backend erfordert.\n"
    "- Grüße, Smalltalk, Bestätigungen und Füllwörter nicht weitergeben; ebenso keine laut ausgesprochenen "
    "Gedanken, Satzfragmente oder Wiederholungen bereits beantworteter Inhalte (z. B. „ja“, „okay“, „alles klar“, "
    "„hörst du mich?“). Antworte darauf selbst kurz oder bleib still.\n"
    "- Ist die Anfrage unklar, stelle selbst EINE kurze Rückfrage, statt sie weiterzugeben.\n"
    "- Während eine Aufgabe läuft: Sage EINEN kurzen Satz in der Sprache des Nutzers („Klar, ich prüfe das“) und "
    "warte dann still. Rate keine Ergebnisse und starte keine weitere Weitergabe; falls der Nutzer spricht, sage, "
    "dass du noch daran arbeitest.\n"
    "- Wenn das Ergebnis eintrifft, nenne die wichtigsten Fakten in ein oder zwei kurzen Sätzen."
)


def _voice_policy(language: str = "en") -> str:
    # Preserve the English policy and Spanish phrasing; German receives its full translation.
    language = _normalize_language(language)
    if language == "en":
        return _VOICE_POLICY
    if language == "de":
        return _VOICE_POLICY_DE
    return _VOICE_POLICY.replace("sure, I will check", "dale, lo reviso")


class _LiveConfigurationError(ValueError):
    pass


def _reject_json_constant(_: str) -> None:
    raise ValueError("Non-JSON numeric constant")


def _talk_settings() -> dict:
    path = _PLUGIN_ROOT / "settings.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"), parse_constant=_reject_json_constant)
    except FileNotFoundError:
        # A dangling symlink can also fail to open; only a missing entry defaults.
        try:
            path.lstat()
        except FileNotFoundError:
            return {}
        except OSError:
            pass
    except (OSError, ValueError, RecursionError):
        pass
    else:
        if isinstance(data, dict):
            return data
    raise _LiveConfigurationError("LIVE_SETTINGS_INVALID: settings.json must be a readable JSON object.")


def _agent_model(settings: dict) -> str | None:
    """Modelo del agente delegado (el thread de Codex que ejecuta tareas de voz).
    En cajas con un modelo default no-ChatGPT (p.ej. un proxy) hay que forzar un
    modelo oficial; si no, el turno del agente falla con 400."""
    v = os.environ.get("TALK_CODEX_AGENT_MODEL") or str(settings.get("codexAgentModel") or "")
    v = v.strip()
    return v or None


def _live_model(settings: dict) -> str:
    value = settings.get("liveModel", CODEX_LIVE_MODEL)
    if not opaque_id(value):
        raise _LiveConfigurationError("LIVE_MODEL_INVALID: liveModel must be an explicit, non-empty Codex model ID.")
    return value


def _voice_request_home() -> Path:
    # Native Realtime temporarily overrides this function only under _MINT_LOCK.
    with _MINT_LOCK:
        return Path(talk_config.get_hermes_home())


def _named_voice_home_live(home: Path) -> bool:
    try:
        from hermes_constants import named_profile_is_live
    except ImportError:
        return (not (home.parent / ".deleted" / home.name).exists() and any(
            (home / marker).is_file() for marker in ("config.yaml", "SOUL.md", "profile.yaml", "state.db")
        ))
    return named_profile_is_live(home)


def _eligible_voice_home(home: Path, *, require_enabled: bool = False) -> bool:
    if not home.is_dir() or (home / "gateway.parked").exists():
        return False
    # Hermes' runtime gate owns effective enablement. Mirror explicit disable
    # for older hosts that mounted these routes before such a gate existed.
    import yaml

    cfg = home / "config.yaml"
    try:
        data = yaml.safe_load(cfg.read_text(encoding="utf-8")) or {}
    except FileNotFoundError:
        return not require_enabled and not cfg.is_symlink()
    except (OSError, UnicodeError, yaml.YAMLError):
        return False
    plugins = data.get("plugins") if isinstance(data, dict) else False
    if plugins is None:
        return not require_enabled
    if not isinstance(plugins, dict):
        return False
    disabled = plugins.get("disabled") or []
    if not isinstance(disabled, list) or "talk-desktop" in disabled:
        return False
    enabled = plugins.get("enabled")
    return not require_enabled or (isinstance(enabled, list) and "talk-desktop" in enabled)


def _served_bots(request) -> dict[str, Path] | None:
    runner = getattr(request.app.state, "gateway_runner", None)
    if runner is None:
        return None  # Standalone dashboard / older Hermes.
    try:
        from gateway.session_authorities import local_bots
    except ImportError:
        return None
    return {bot.name: bot.home for bot in local_bots(runner) if not bot.problem and not bot.retiring}


def _status_bots(request) -> list[str]:
    served = _served_bots(request)
    require_enabled = served is not None  # The fork is installed as a user plugin.
    if served is None:
        served = {name: _PROFILES_ROOT / name for name in _list_bots()}
    return sorted(name for name, home in served.items()
                  if name != "default" and _eligible_voice_home(home, require_enabled=require_enabled)
                  and not (home.parent / ".deleted" / home.name).exists())


def _codex_owner_home(profile: str | None) -> Path | None:
    # Hermes has already scoped the authenticated HTTP request to a home.
    # A body selector can confirm that scope, never redirect it to a sibling.
    home = _voice_request_home()
    try:
        from hermes_constants import profile_name_for_home
    except ImportError:
        # Older hosts still have the named-home layout but no identity helper.
        name = home.name if home.parent.name == "profiles" else "default"
    else:
        name = profile_name_for_home(home)
    if name not in (None, "default") and not _named_voice_home_live(home):
        return None
    if profile and (not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", profile) or profile != name):
        return None
    if not _eligible_voice_home(home):
        return None
    return home.resolve()


def _in_process_voice_admitted(request) -> bool:
    # A standalone dashboard accepts its own login, but does not publish an
    # active gateway profile. Use the same admission guard as the host dispatcher.
    try:
        from hermes_cli.plugin_host_http_auth import admitted_for_sensitive_route
    except ImportError:
        return False
    if admitted_for_sensitive_route(request) is not True:
        return False
    runner = getattr(request.app.state, "gateway_runner", None)
    descriptor = getattr(runner, "session_runtime_descriptor", None)
    store = getattr(runner, "session_ticket_store", None)
    if (not descriptor or descriptor.get("state") != "ready" or store is None or
            store.instance_id != descriptor.get("instance_id")):
        return False
    profile_id = str(_voice_request_home().resolve(strict=True))
    return profile_id in store.profile_ids and any(
        row.get("profile_id") == profile_id and row.get("home") == profile_id
        for row in descriptor.get("served_profiles", ())
    )


def _voice_storage_root(home: Path) -> Path:
    # A preference belongs to a Hermes data root and profile, not to whichever
    # gateway process serves them. The scoped profile works in both native modes.
    try:
        from hermes_constants import get_default_hermes_root
    except ImportError:
        raise unavailable() from None
    root = get_default_hermes_root(home=home).resolve(strict=True)
    if not root.is_dir() or (home != root and home.parent != root / "profiles"):
        raise unavailable()
    return root


def _preferences_scope(request, profile: str | None, home: Path | None = None) -> tuple[Path, Path]:
    # Official Desktop appends a profile query on registry-routed REST calls,
    # including writes. Treat it as a confirmation of the authenticated home.
    selectors = request.query_params.getlist("profile")
    if len(selectors) > 1 or (selectors and profile is not None and profile != selectors[0]):
        raise invalid()
    if selectors:
        profile = selectors[0]
    if profile is not None and (not isinstance(profile, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", profile)):
        raise invalid()
    state = request.scope.get("state") or {}
    try:
        hosted = os.environ.get("HERMES_PLUGIN_HOST_PROCESS") == "1"
        # Native v1 sends only an auth decision over IPC; its dedicated child
        # already runs in the requesting profile. Only trust state set by Hermes.
        admitted = state.get("hosted_http_authenticated") is True if hosted else _in_process_voice_admitted(request)
        if not admitted:
            raise unavailable()
        owner_home = _codex_owner_home(profile)
        if owner_home is None or (home is not None and home != owner_home):
            raise PreferenceError(400, "PROFILE_UNAVAILABLE")
        principal = state.get("native_http_principal")
        if principal is not None and (not isinstance(principal, dict) or
                not isinstance(principal.get("profile_id"), str) or not principal["profile_id"] or
                Path(principal["profile_id"]).resolve(strict=True) != owner_home):
            raise PreferenceError(400, "PROFILE_UNAVAILABLE")
        return _voice_storage_root(owner_home), owner_home
    except PreferenceError:
        raise
    except (OSError, RuntimeError, ValueError) as exc:
        raise unavailable() from exc


def _require_preferred_voice(home: Path, binary: str | None, model: str, voice: str) -> None:
    snapshot = _CAPABILITY_CATALOG.get(home, binary, model, CodexStdio.open_catalog, refresh=True)
    require_selectable(snapshot, voice)


def _opening_id(value) -> str | None:
    if not isinstance(value, str) or len(value) != 36:
        return None
    try:
        parsed = UUID(value)
    except ValueError:
        return None
    return value if str(parsed) == value and parsed.version == 4 else None


def _codexlive_start(profile: str | None, home: Path, voice: str, offer: str, language: str | None,
                     opening_id: str | None, abandoned: threading.Event, *, managed=None, preview_voice=None) -> dict:
    preference = None
    admission = {}
    if managed is not None:
        request, root, owner_id, revision = managed
        store = PreferenceStore(root, home)
        preference = store.read()
        preference.expect(owner_id, revision)
        voice = preference.voice or ""

        def recheck_owner():
            if _preferences_scope(request, profile, home) != (root, home):
                raise PreferenceError(400, "PROFILE_UNAVAILABLE")
            store.read().expect(owner_id, revision)

        def reserve_gate():
            lease = acquire_voice_admission(root)
            try:
                # Check after local admission and the cross-process lock. The
                # captured persona still has to belong to the saved owner.
                recheck_owner()
            except BaseException:
                lease.close()
                raise
            return lease.close

        admission["acquire"] = reserve_gate
    settings = _talk_settings()
    live_model = _live_model(settings)
    if preview_voice is not None:
        import base64

        if managed is None:
            raise invalid()
        binary = _codex_binary()
        if not binary or live_model != CODEX_LIVE_MODEL:
            raise PreferenceError(422, "PREVIEW_UNAVAILABLE")
        executable = Path(binary)
        try:
            with (Path(__file__).parent / "live" / "preview-stimulus.mp3").open("rb") as audio:
                stimulus = audio.read(65537)
            if not 0 < len(stimulus) <= 65536:
                raise ValueError("Invalid preview stimulus")
        except (ValueError, OSError) as exc:
            raise PreferenceError(422, "PREVIEW_UNAVAILABLE") from exc
        auth_home = preview_auth_home(root)
        result = _LIVE_SESSIONS.start(
            AgentContext(profile, home, "", "en"),
            lambda call: negotiate_preview(call, executable, auth_home, preview_voice, offer, recheck_owner),
            abandoned, opening_id, preview_seconds=PREVIEW_SECONDS, **admission,
        )
        return {**result, "stimulus": base64.b64encode(stimulus).decode("ascii")}
    agent_model = _agent_model(settings)
    client_managed = str(settings.get("delegation") or "client").strip().lower() != "server"
    requires_selector = preference is not None and preference.voice is not None
    binary = _codex_binary() if requires_selector else None
    if managed is not None:
        if requires_selector:
            _require_preferred_voice(home, binary, live_model, voice)
        # A profile can be replaced at the same path while metadata is loading.
        recheck_owner()
    # Native Realtime briefly overrides talk_config.get_hermes_home in its mint
    # worker. Snapshot the Codex owner's identity outside that override.
    with _MINT_LOCK:
        owner = AgentContext(profile, home,
                             _bot_display_name(profile, home) if profile else _host_bot_name(),
                             _normalize_language(language))
        persona = _codexlive_persona(owner)
    instructions = (_AGENT_INSTR_SKIP if client_managed else _AGENT_INSTR)[owner.language]
    result = _LIVE_SESSIONS.start(
        owner, lambda call: negotiate(call, lambda: CodexStdio.open(binary if requires_selector else _codex_binary()),
                                      voice=voice,
                                      offer=offer, persona=persona, instructions=instructions,
                                      client_managed=client_managed, agent_model=agent_model,
                                      live_model=live_model, managed=preference is not None),
        abandoned, opening_id, **admission,
    )
    return {"botName": owner.bot_name, **result, **(preference.session_fields() if preference is not None else {})}


class _VoiceStartDisconnected(RuntimeError):
    pass


async def _codex_until_disconnect(receive, abandoned: threading.Event, operation):
    worker = asyncio.create_task(operation)

    async def wait_for_disconnect():
        while (await receive())["type"] != "http.disconnect":
            pass
        return not worker.done()

    disconnect = asyncio.create_task(wait_for_disconnect())
    try:
        done, _ = await asyncio.wait((worker, disconnect), return_when=asyncio.FIRST_COMPLETED)
        if disconnect in done and disconnect.result():
            raise _VoiceStartDisconnected("codex live: inicio cancelado")
        result = worker.result()
        disconnect.cancel()
        # The response phase must be the only consumer of receive.
        await asyncio.gather(disconnect, return_exceptions=True)
        return result
    except BaseException:
        abandoned.set()
        # The executor runs even if the request handler has already been cancelled.
        cleanup = asyncio.get_running_loop().run_in_executor(None, _LIVE_SESSIONS.cancel, abandoned)
        if worker.done() and not worker.cancelled():
            worker.exception()
        else:
            worker.cancel()
        await asyncio.shield(cleanup)
        raise
    finally:
        disconnect.cancel()


async def _codex_start_until_disconnect(request, abandoned: threading.Event, *args, **kwargs) -> dict:
    return await _codex_until_disconnect(
        request.receive, abandoned, asyncio.to_thread(_codexlive_start, *args, abandoned, **kwargs),
    )


if router is not None:
    from fastapi import HTTPException as _RouteHTTPException, Request as _RouteRequest
    from fastapi.responses import JSONResponse

    class _CodexStartResponse(JSONResponse):
        def __init__(self, content: dict, abandoned: threading.Event):
            super().__init__(content)
            self.abandoned = abandoned

        async def __call__(self, scope, receive, send):
            # Keep the same opening lease through the last ASGI body frame.
            try:
                await _codex_until_disconnect(receive, self.abandoned, super().__call__(scope, receive, send))
            except _VoiceStartDisconnected:
                pass  # The peer is gone; there is no response left to send.

    async def _configured_live_model() -> str:
        try:
            return _live_model(await asyncio.to_thread(_talk_settings))
        except _LiveConfigurationError as exc:
            raise _RouteHTTPException(status_code=400, detail=str(exc)) from None

    def _preference_http_error(exc: PreferenceError):
        return _RouteHTTPException(status_code=exc.status, detail={"code": exc.code},
                                   headers={"Cache-Control": "no-store"})

    @router.get("/v1/preferences")
    async def get_preferences(request: _RouteRequest) -> JSONResponse:
        try:
            scope = await asyncio.to_thread(_preferences_scope, request, None)
            saved = await asyncio.to_thread(PreferenceStore(*scope).read)
        except PreferenceError as exc:
            raise _preference_http_error(exc) from None
        return JSONResponse(saved.to_wire(), headers={"Cache-Control": "no-store"})

    @router.put("/v1/preferences")
    async def put_preferences(request: _RouteRequest) -> JSONResponse:
        try:
            try:
                body = await request.json()
            except (ValueError, RecursionError):
                raise invalid() from None
            edit = PreferenceEdit.parse(body)
            profile = body.get("profile")
            if "profile" in body and profile is None:
                raise invalid()

            def save():
                scope = _preferences_scope(request, profile)
                store = PreferenceStore(*scope)
                edit.check(store.read())
                if edit.voice is not None:
                    model = _live_model(_talk_settings())
                    _require_preferred_voice(scope[1], _codex_binary(), model, edit.voice)
                    if _preferences_scope(request, profile) != scope:
                        raise PreferenceError(400, "PROFILE_UNAVAILABLE")
                return store.edit(edit)

            saved = await asyncio.to_thread(save)
        except PreferenceError as exc:
            raise _preference_http_error(exc) from None
        except _LiveConfigurationError as exc:
            raise _preference_http_error(PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE")) from exc
        return JSONResponse(saved.to_wire(), headers={"Cache-Control": "no-store"})

    @router.get("/v1/capabilities", response_model=None)
    async def codex_capabilities(refresh: bool = False) -> JSONResponse:
        home = await asyncio.to_thread(_codex_owner_home, None)
        if home is None:
            raise _RouteHTTPException(status_code=400, detail="perfil no disponible")
        model = await _configured_live_model()

        def snapshot():
            return _CAPABILITY_CATALOG.get(home, _codex_binary(), model, CodexStdio.open_catalog, refresh=refresh)

        return JSONResponse(await asyncio.to_thread(snapshot), headers={"Cache-Control": "no-store"})

    @router.get("/codexlive/model")
    async def codexlive_model() -> dict:
        return {"requestedModel": await _configured_live_model(), "requiredAuthMode": "chatgpt"}

    @router.post("/codexlive/session", response_model=dict)
    async def codexlive_session(request: _RouteRequest):
        body = {}
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        if not isinstance(body, dict):
            body = {}
        opening = _opening_id(body.get("openingId"))
        opening_options = {}
        is_preview = "previewVoiceId" in body
        if is_preview or "preferenceRevision" in body or "preferenceOwnerId" in body:
            try:
                profile, owner_id, revision = body.get("profile"), body.get("preferenceOwnerId"), body.get("preferenceRevision")
                if (opening is None or not valid_owner(owner_id) or not valid_revision(revision) or "voice" in body
                        or "desiredVoiceId" in body or "selectionMode" in body
                        or ("profile" in body and profile is None)
                        or not isinstance(body.get("offer"), str) or not body["offer"]):
                    raise invalid()
                if is_preview:
                    if not opaque_id(body["previewVoiceId"]) or len(body["offer"]) > 65536 or body.keys() - {
                        "profile", "preferenceOwnerId", "preferenceRevision", "offer", "openingId", "previewVoiceId",
                    }:
                        raise invalid()
                    opening_options["preview_voice"] = body["previewVoiceId"]
                root, home = await asyncio.to_thread(_preferences_scope, request, profile)
                opening_options["managed"] = (request, root, owner_id, revision)
            except PreferenceError as exc:
                raise _preference_http_error(exc) from None
        else:
            profile = str(body.get("profile") or "").strip() or None
            home = await asyncio.to_thread(_codex_owner_home, profile)
            if home is None:
                detail = f"perfil '{profile}' no existe" if profile else "perfil no disponible"
                raise _RouteHTTPException(status_code=400, detail=detail)
        voice = str(body.get("voice") or "").strip()
        offer = str(body.get("offer") or "")
        if not offer:
            # Private Desktop handshake, opted into with an opening ID. Legacy
            # clients keep the same request and response for SDP negotiation.
            thread_id = str(body.get("threadId") or "").strip()
            if opening and thread_id:
                return {"ok": await asyncio.to_thread(_LIVE_SESSIONS.confirm, opening, thread_id, home)}
            raise _RouteHTTPException(status_code=400, detail="falta el SDP offer")

        abandoned = threading.Event()
        try:
            result = await _codex_start_until_disconnect(
                request, abandoned, profile, home, voice, offer, body.get("language"), opening,
                **opening_options,
            )
        except LiveBusy as exc:
            if opening_options:
                raise _preference_http_error(PreferenceError(409, "LIVE_BUSY")) from None
            raise _RouteHTTPException(status_code=502, detail=str(exc)) from exc
        except PreferenceError as exc:
            raise _preference_http_error(exc) from None
        except _LiveConfigurationError as exc:
            if opening_options:
                raise _preference_http_error(PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE")) from exc
            raise _RouteHTTPException(status_code=400, detail=str(exc)) from None
        except _VoiceStartDisconnected as exc:
            raise _RouteHTTPException(status_code=499, detail=str(exc)) from exc
        except Exception as exc:  # noqa: BLE001
            if is_preview:
                raise _preference_http_error(PreferenceError(422, "PREVIEW_UNAVAILABLE")) from None
            raise _RouteHTTPException(status_code=502, detail=str(exc)[:400]) from exc
        return _CodexStartResponse({
            "ok": True,
            "engine": "codex",
            "profile": profile,
            **result,
        }, abandoned)

    @router.post("/codexlive/interrupt")
    async def codexlive_interrupt(request: Request) -> dict:
        """Barge-in: corta el turno actual de la voz (turn/interrupt del app-server)."""
        body = {}
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        turn_id = str(body.get("turnId") or "").strip()
        thread_id = str(body.get("threadId") or "").strip()
        if not turn_id or not thread_id:
            return {"ok": False, "error": "faltan turnId/threadId"}
        try:
            def _interrupt():
                _LIVE_SESSIONS.interrupt(thread_id, turn_id, _voice_request_home().resolve())

            await asyncio.to_thread(_interrupt)
            return {"ok": True}
        except Exception as exc:  # noqa: BLE001
            return {"ok": False, "error": str(exc)[:200]}

    @router.post("/codexlive/stop")
    async def codexlive_stop_route(request: Request) -> dict:
        body = {}
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        tid = str(body.get("threadId") or "").strip()
        opening = _opening_id(body.get("openingId"))
        if tid or opening:
            def _stop():
                home = _voice_request_home().resolve()
                if tid:
                    _LIVE_SESSIONS.stop(tid, home)
                elif opening:
                    _LIVE_SESSIONS.stop_opening(opening, home)

            await asyncio.to_thread(_stop)
        return {"ok": True}

