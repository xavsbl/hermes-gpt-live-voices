"""Local review, not a model or a chat operation. Only owner-scoped receipts cross SDP."""

from __future__ import annotations

import hmac
import json
import os
import re
import secrets
import tempfile
import time
from pathlib import Path

from .codex_stdio import _codex_runtime_version
from .contracts import QUALIFIED_VOICE_VERSION
from .persona import PersonaError, validate_card
from .persona_generation import LIVE_INSTRUCTION_TOKENS, compose, fallback_name, speaker_name
from .persona_store import PersonaStore
from . import persona_writer as writer
from .preferences import PreferenceError, invalid


# Per plugin mount: a restart invalidates pending requests, not saved approvals.
_KEY = secrets.token_bytes(32)
_ACTIONS = ('inspect', 'create', 'review', 'approve', 'locate', 'writers', 'setWriter')


def qualified(binary):
    if not binary:
        raise PreferenceError(422, 'PERSONA_UNAVAILABLE')
    with tempfile.TemporaryDirectory(prefix='talk-voice-version-') as home:
        env = {k: os.environ[k] for k in ('PATH', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT') if k in os.environ}
        env.update(dict.fromkeys(('HOME', 'USERPROFILE', 'CODEX_HOME', 'APPDATA', 'LOCALAPPDATA',
                                  'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'TMP', 'TEMP', 'TMPDIR'), home))
        version = _codex_runtime_version(binary, env)
    if not version:
        raise PreferenceError(422, 'PERSONA_UNAVAILABLE')
    return version == QUALIFIED_VOICE_VERSION


def changed():
    return PreferenceError(409, 'PERSONA_CHANGED')


def validate_action(body):
    if not isinstance(body, dict) or body.get('action') not in _ACTIONS:
        raise invalid()
    allowed = {'action', 'openingId', 'ownerId', 'expectedRevision', 'profile'}
    if body['action'] == 'setWriter':
        allowed.update(('provider', 'model'))
        if not all(writer._identifier(body.get(key)) for key in ('provider', 'model')):
            raise invalid()
    if body['action'] == 'approve':
        allowed.add('proof')
        if not isinstance(body.get('proof'), str):
            raise invalid()
    if body.keys() - allowed or ('profile' in body and not isinstance(body['profile'], str)):
        raise invalid()


class Review:
    def __init__(self, root: Path, home: Path, limits, owner, revision, opening):
        self.card = PersonaStore(root, home, limits)
        self.owner = owner
        self.binding = (owner, revision, opening, limits)

    def _seal(self, stage, text, expiry):
        data = json.dumps([self.binding, stage, text, expiry], ensure_ascii=False).encode('utf-8')
        return f'{expiry}.' + hmac.digest(_KEY, data, 'sha256').hex()

    def _check(self, stage, text, token):
        if not isinstance(token, str) or not re.fullmatch(r'[0-9]{1,14}\.[a-f0-9]{64}', token):
            raise changed()
        expiry = int(token.partition('.')[0])
        if time.monotonic() > expiry or not hmac.compare_digest(token, self._seal(stage, text, expiry)):
            raise changed()

    def _read(self, *, recheck=None):
        text = self.card.read(recheck=recheck)
        if text is not None:
            speaker_name(text)
        return text

    def request(self, body, get_sources, authorize, cancelled):
        action = body['action']
        if action == 'locate':
            path = self.card.locate()
            return {'status': 'located', 'path': str(path)} if path else {'status': 'absent'}
        if action in ('writers', 'setWriter'):
            return writer.settings(body, self.card, self.owner, authorize)
        text = self._read()
        entry = writer.resolve(self.card.home) if text is None and action in ('inspect', 'create') else None
        if action == 'create' and text is None:
            def generate():
                if entry is None:
                    return compose(get_sources())  # Legacy host without plugin RPC support.
                return writer.generate(self, entry, get_sources(natural=True), authorize)
            text = self.card.create_once(generate, cancelled=cancelled, authorize=authorize,
                                         generated_owner=self.owner if entry is not None else None)
        if cancelled() or not authorize():
            raise changed()
        if text is None:
            if action == 'approve':
                raise changed()
            if entry is not None:
                return {'status': 'absent', 'writerVersion': 1, 'instructionsLimitTokens': LIVE_INSTRUCTION_TOKENS}
            return {'status': 'absent'}
        if action == 'approve':
            self._check('review', text, body['proof'])
            self.card.approve(self.owner, text, authorize=authorize)
        # Only the automatic first creation may skip the legacy review step.
        opening_action = action in ('inspect', 'approve') or (action == 'create' and entry is not None)
        if opening_action and self.card.approved(self.owner, text):
            return {'status': 'ready', 'ticket': self._seal('open', text, int(time.monotonic()) + 90)}
        if action == 'inspect':
            return {'status': 'unapproved'}
        return {'status': 'review', 'proof': self._seal('review', text, int(time.monotonic()) + 300),
                'text': validate_card(text)}

    def snapshot(self, ticket, *, recheck=None):
        text = self._read(recheck=recheck)
        if not text:
            raise changed()
        self._check('open', text, ticket)
        if not self.card.approved(self.owner, text):
            raise changed()
        return text
