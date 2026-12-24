"""Profile-local Hermes writer. No credentials, voice settings or chat RPCs."""

from pathlib import Path
import re

from .persona import PersonaError
from .preferences import invalid


DEFAULT = ('openai-codex', 'gpt-6.3-astra-900k')
TASK = 'talk_desktop_persona'
_ID = re.compile(r'[\w][\w./:@+~-]{0,191}')


def resolve(home):
    """Use the current profile's live registration, not a module-global last context."""
    try:
        from hermes_cli.plugin_rpc import plugin_rpc_handler
        from hermes_constants import get_hermes_home
    except ImportError:
        return None  # Older hosts: preserve the manual/local workflow.
    if Path(get_hermes_home()).resolve(strict=True) != home:
        raise PersonaError('PERSONA_REFUSED')
    handler = plugin_rpc_handler('plugin.talk-desktop.writerStatus')
    if handler is None:
        return None
    if getattr(handler, 'home', None) != home or not callable(getattr(handler, 'complete', None)):
        raise PersonaError('PERSONA_REFUSED')
    return handler


def _identifier(s):
    return (isinstance(s, str) and _ID.fullmatch(s) and '://' not in s and '..' not in s
            and not s.lower().startswith(('sk-', 'ghp_', 'github_pat_', 'bearer:', 'eyj')))


def choices(rows):
    # Never forward a raw inventory row: it can contain endpoint and account details.
    out = {}
    for row in rows:
        if not isinstance(row, dict) or row.get('authenticated') is False:
            continue
        provider = row.get('slug')
        if not _identifier(provider) or provider in ('auto', 'moa'):
            continue
        models = row.get('models')
        if isinstance(models, list):
            values = [m for m in models if _identifier(m) and m.lower() != 'auto']
            if values:
                out[provider] = list(dict.fromkeys(out.get(provider, []) + values))
    return out


def catalog(home):
    from hermes_cli.config import load_config_readonly
    from hermes_cli.inventory import load_picker_context, build_models_payload
    from hermes_constants import get_hermes_home
    if Path(get_hermes_home()).resolve(strict=True) != home:
        raise PersonaError('PERSONA_REFUSED')
    context = load_picker_context(config=load_config_readonly())
    payload = build_models_payload(context, explicit_only=True, for_picker=True,
                                   probe_custom_providers=False, non_blocking_catalogs=True,
                                   strip_aggregator_overlaps=False)
    return choices(payload['providers'])


def settings(body, card, owner, authorize):
    if resolve(card.home) is None:
        raise PersonaError('PERSONA_UNAVAILABLE')
    rows = catalog(card.home)
    authorize()
    if body['action'] == 'setWriter':
        pair = body['provider'], body['model']
        if pair != DEFAULT and pair[1] not in rows.get(pair[0], ()):
            raise invalid()
        card.set_writer(owner, pair, authorize)
        return {'status': 'saved', 'provider': pair[0], 'model': pair[1]}
    selection = card.writer(owner) or DEFAULT
    # The built-in task stays selectable, even when Codex has to fall back.
    rows[DEFAULT[0]] = list(dict.fromkeys([DEFAULT[1], *rows.get(DEFAULT[0], [])]))
    return {'status': 'writers', 'provider': selection[0], 'model': selection[1],
            'providers': [{'id': p, 'models': ms} for p, ms in rows.items()]}


def generate(review, entry, fragments, authorize):
    from .persona_generation import compose_with_llm
    home = review.card.home
    selected = review.card.writer(review.owner) or DEFAULT
    options = {}
    if selected != DEFAULT:
        provider, model = selected
        if model not in catalog(home).get(provider, ()):
            raise PersonaError('PERSONA_WRITER_FAILED')
        options.update(provider=provider, model=model)

    def complete(messages):
        if resolve(home) is not entry or not authorize():
            raise PersonaError('PERSONA_CHANGED')
        try:
            result = entry.complete(messages=messages, task=TASK, purpose='voice.persona',
                                    timeout=60, **options)
            return result.text
        except Exception:
            raise PersonaError('PERSONA_WRITER_FAILED') from None

    return compose_with_llm(fragments, complete)
