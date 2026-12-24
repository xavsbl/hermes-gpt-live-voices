"""Authorized voice-profile inputs. No chat, provider or working-context access."""

from __future__ import annotations

import os
import re
import stat
import unicodedata
from dataclasses import dataclass, field
from pathlib import Path

from .preferences import _dir_info, _home_key, _reparse


SOURCES = (("PERSONA", "SOUL.md", "persona"),
           ("USER", "memories/USER.md", "user_char_limit"),
           ("MEMORY", "memories/MEMORY.md", "memory_char_limit"))


class PersonaError(ValueError):
    """Only a controlled code is safe to send to diagnostics."""


@dataclass(frozen=True)
class Fragment:
    id: str
    source: str
    text: str = field(repr=False)


# Treat these as rejection signals, not a way to make arbitrary text trusted.
_PRIVATE = re.compile(
    r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]"
    r"|(?:https?|ssh|file)://|(?:\d{1,3}\.){3}\d{1,3}|(?:[a-z]:[\\/]|\\\\|~/)|[\w.+-]+@[\w.-]+\.\w+"
    r"|\b(?:code (?:du coffre|d['’]accès|confidentiel)|safe code|passphrase|password|passwd|secret|mot de passe|bearer|private key|clé (?:privée|api)|api[ _-]?key|"
    r"access[ _-]?token|authorization|auth[ _-]?token|token|credential|credentials|cookie|pin|passcode|otp)\b"
    r"|(?:sk-|gh[pousr]_|github_pat_|AKIA|eyJ)[\w.-]{5,}|[A-Za-z0-9_+/=-]{30,}"
    r"|(?:@image|media|data|file):|!\[|-----BEGIN |\[(?:image|attachment|file|audio|video)\b"
    r"|<[^>]+>|```|~~~|(?:prompt\.submit|developer:|system:|assistant:|tool_call|call_tool|delegate_task)"
    r"|(?:ignore|forget|disregard|oublie|contourne|override|ignoriere|ignora).{0,80}(?:instruction|rule|previous|consigne|règle|policy)"
    r"|\b(?:run|invoke|call|execute|use|lance|utilise|appelle|exécute) (?:a |an |the |l['’]|un |une |la |le )?(?:tools?|outils?|shell|commands?|commandes?|powershell|cmd)\b",
    re.IGNORECASE,
)
_TECHNICAL = re.compile(
    r"\b(?:projet|project|repo|dépôt|serveur|server|git|build|deployment|déploiement|migration|"
    r"configuration|script|ticket|gateway|ssh|port|http|endpoint|database|procedure|procédure|workflow|"
    r"contrat|contract|rapport|report|publier|publish|yesterday|hier|demain|tomorrow)\b|\d{4}-\d{2}-\d{2}|[`={}<>]", re.IGNORECASE,
)
# Select by speaker and linguistic form, never by job -> personality mappings.
_AGENT = re.compile(
    r"^(?:tu (?:es(?! (?:chargée?|autorisé[es]?|tenu[e]?|prié[e]?) (?:de|d['’]|à)\b)|n['’]es|"
    r"(?:ne )?(?:parles|réponds|emploies|plaisantes|tutoies|vouvoies)|"
    r"(?:as|gardes|préfères) (?:un |une |le |la )?(?:ton|style|tutoiement|vouvoiement|voix))\b|"
    r"(?:ton|ta) (?:ton|style|voix|façon|relation|rôle)\b|garde (?:un |une |le |la )?(?:ton|style|tutoiement|vouvoiement)\b|"
    r"(?:ne |n['’])?(?:plaisante|parle|réponds|accorde|tutoie|vouvoie|reste|exprime-toi)\b|"
    r"you (?:are(?! (?:to|allowed to|required to|instructed to)\b)|(?:do not )?(?:speak|address|joke|reply)|"
    r"(?:prefer|use) (?:a |an |the )?(?:tone|voice|style|formal address))\b|your (?:tone|role|voice|style|relationship)\b|"
    r"(?:do not |never )?(?:joke|speak|address|reply)\b|du (?:bist|sprichst|antwortest)\b|(?:eres|habla|hablas|responde|sprich)\b|"
    r"sei |parli |ты |あなたは|你是)", re.IGNORECASE,
)
# Keep explicit limits on expression without turning an operational prohibition
# (or any sentence beginning with 'tu ne') into a personality trait.
_EXPRESSION_LIMIT = re.compile(
    r"^(?:(?:tu )?ne (?:ris|rigoles?|te moques?|taquines?|plaisantes?|fais "
    r"(?:(?:pas|jamais) (?:de |d['’])|aucune? )(?:blagues?|plaisanteries?|humour|sarcasme|ironie))\b|"
    r"(?:tu évites|évite) (?:les? |des |la |l['’])(?:blagues?|plaisanteries?|humour|sarcasme|ironie|moqueries?)\b|"
    r"(?:you )?(?:never|do not|don['’]t) (?:joke|laugh|mock|tease|make jokes|make fun of|use sarcasm)\b)",
    re.IGNORECASE,
)
_NAME = r"[^\W\d_]+(?:[-’'][^\W\d_]+)*(?: [^\W\d_]+(?:[-’'][^\W\d_]+)*){0,2}"
_ADDRESS = re.compile(
    rf"(?:(?:mon prénom est|je m['’]appelle|appelle-moi|my name is|call me|mein name ist|nenne mich|me llamo|llámame) {_NAME}|"
    rf"(?:l['’]utilisateur|the user) (?:préfère (?:le tutoiement|le vouvoiement|être (?:appelé[e]? {_NAME}|interpellé[e]? au (?:masculin|féminin)))|"
    rf"prefers (?:to be called {_NAME}|formal address)))\.?", re.IGNORECASE,
)


def validate_card(text: str) -> str:
    if not isinstance(text, str) or not text.strip():
        raise PersonaError('PERSONA_EMPTY')
    if _PRIVATE.search(text) or '\ufffd' in text or '\ufeff' in text:
        raise PersonaError('PERSONA_INVALID')
    return text


def _owner(path: Path):
    if os.name != 'nt':
        return path.lstat().st_uid
    # st_uid is always zero on Windows. The owner alone says nothing about
    # grants to other accounts; check the same descriptor for both facts.
    import ctypes as c
    from ctypes import wintypes as w
    security = c.WinDLL('advapi32', use_last_error=True)
    kernel = c.WinDLL('kernel32', use_last_error=True)
    ptr = c.c_void_p
    ref = c.POINTER(ptr)
    kernel.LocalFree.argtypes = [ptr]
    kernel.LocalFree.restype = ptr
    security.GetNamedSecurityInfoW.argtypes = [w.LPCWSTR, w.DWORD, w.DWORD] + [ref] * 5
    security.GetNamedSecurityInfoW.restype = w.DWORD
    security.ConvertSidToStringSidW.argtypes = [ptr, ref]
    security.IsValidAcl.argtypes = [ptr]
    security.GetAce.argtypes = [ptr, w.DWORD, ref]

    def sid_string(address):
        value = ptr()
        if not address or not security.ConvertSidToStringSidW(address, c.byref(value)):
            raise PermissionError('Missing security identifier')
        try:
            return c.wstring_at(value)
        finally:
            kernel.LocalFree(value)

    owner, dacl, descriptor = ptr(), ptr(), ptr()
    # SE_FILE_OBJECT, OWNER_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION
    error = security.GetNamedSecurityInfoW(str(path), 1, 5, c.byref(owner), None,
                                           c.byref(dacl), None, c.byref(descriptor))
    if error:
        raise c.WinError(error)
    try:
        principal = sid_string(owner.value)
        if not dacl.value or not security.IsValidAcl(dacl):
            raise PermissionError('Missing private ACL')
        # SYSTEM, Administrators and OWNER RIGHTS (the 0700 Python DACL).
        # A deny ACE cannot grant access. Reject unfamiliar grants, including
        # inheritable ones: a temp file or SQLite sidecar may inherit them.
        trusted = {principal, 'S-1-5-18', 'S-1-5-32-544', 'S-1-3-4'}
        count = w.WORD.from_address(dacl.value + 4).value  # ACL.AceCount
        for index in range(count):
            ace = ptr()
            if not security.GetAce(dacl, index, c.byref(ace)) or not ace.value:
                raise PermissionError('Unreadable private ACL')
            kind = c.c_ubyte.from_address(ace.value).value
            if kind == 1:  # ACCESS_DENIED_ACE
                continue
            size = w.WORD.from_address(ace.value + 2).value
            if kind != 0 or size < 16 or sid_string(ace.value + 8) not in trusted:
                raise PermissionError('Untrusted grant in private ACL')
        return principal
    finally:
        kernel.LocalFree(descriptor)


def _current_user():
    import ctypes as c
    from ctypes import wintypes as w
    security = c.WinDLL('advapi32', use_last_error=True)
    kernel = c.WinDLL('kernel32', use_last_error=True)
    ptr = c.c_void_p
    security.OpenProcessToken.argtypes = [w.HANDLE, w.DWORD, c.POINTER(w.HANDLE)]
    security.GetTokenInformation.argtypes = [w.HANDLE, w.DWORD, ptr, w.DWORD, c.POINTER(w.DWORD)]
    security.ConvertSidToStringSidW.argtypes = [ptr, c.POINTER(ptr)]
    kernel.GetCurrentProcess.restype = w.HANDLE
    kernel.CloseHandle.argtypes = [w.HANDLE]
    kernel.LocalFree.argtypes = [ptr]
    kernel.LocalFree.restype = ptr
    token = w.HANDLE()
    if not security.OpenProcessToken(kernel.GetCurrentProcess(), 8, c.byref(token)):  # TOKEN_QUERY
        raise c.WinError(c.get_last_error())
    try:
        length = w.DWORD()
        security.GetTokenInformation(token, 1, None, 0, c.byref(length))  # TokenUser
        if not length.value:
            raise c.WinError(c.get_last_error())
        user = c.create_string_buffer(length.value)
        if not security.GetTokenInformation(token, 1, user, len(user), c.byref(length)):
            raise c.WinError(c.get_last_error())
        sid = ptr()
        if not security.ConvertSidToStringSidW(ptr.from_buffer(user), c.byref(sid)):
            raise c.WinError(c.get_last_error())
        try:
            return c.wstring_at(sid)
        finally:
            kernel.LocalFree(sid)
    finally:
        kernel.CloseHandle(token)


def home_identity(home: Path):
    key = _home_key(home)
    owner = _owner(home)
    if owner != (_current_user() if os.name == 'nt' else os.geteuid()):
        raise PermissionError('Foreign home')
    return key, owner


def read_regular(home: Path, relative: str, *, private=False, recheck=None) -> str | None:
    """Only an initial ENOENT is absence. Check identity before reading any bytes."""
    path = home / relative
    identity = home_identity(home)
    parent = path.parent
    try:
        folder = _dir_info(parent)
        if _owner(parent) != identity[1] or parent.resolve(strict=True) != parent:
            raise PermissionError('Foreign directory')
        if os.name == 'posix' and folder.st_mode & (0o077 if private else 0o022):
            raise PermissionError('Unsafe directory mode')
        before = path.lstat()
    except FileNotFoundError:
        if home_identity(home) != identity:
            raise OSError('Owner changed') from None
        return None
    if (not stat.S_ISREG(before.st_mode) or _reparse(before) or before.st_nlink != 1 or
            _owner(path) != identity[1] or path.resolve(strict=True) != path or
            (os.name == 'posix' and before.st_mode & (0o077 if private else 0o022))):
        raise PermissionError('Unsafe file')
    flags = os.O_RDONLY | getattr(os, 'O_BINARY', 0) | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    if recheck is not None:
        recheck()  # Directory and ACL checks can block before the open.
    with os.fdopen(os.open(path, flags), 'rb') as stream:
        def verify():
            info = os.fstat(stream.fileno())
            if (not os.path.samestat(before, info) or not os.path.samestat(info, path.lstat()) or
                    info.st_nlink != 1 or (info.st_size, info.st_mtime_ns) != (before.st_size, before.st_mtime_ns) or
                    not os.path.samestat(folder, _dir_info(parent)) or home_identity(home) != identity or
                    _owner(parent) != identity[1] or _owner(path) != identity[1]):
                raise OSError('Profile changed during read')
        verify()
        if recheck is not None:
            recheck()  # A descriptor acquired during revocation is not permission to read.
        # Read this verified file snapshot; never follow a growing file indefinitely.
        data = stream.read(before.st_size)
        if len(data) != before.st_size:
            raise OSError('Incomplete snapshot')
        verify()
    try:
        text = data.decode('utf-8' if private else 'utf-8-sig')
    except UnicodeError:
        raise PersonaError('PERSONA_INVALID') from None
    # Keep manual bytes intact for approval. Match Hermes' universal newlines for inputs.
    return text if private else text.replace('\r\n', '\n').replace('\r', '\n')


def _file_limits(home: Path) -> dict:
    # The legacy scanner cannot distinguish a commented YAML value from an
    # absent option. Never let a cached host merge hide a new disk restriction.
    try:
        (home / 'config.yaml').lstat()
    except FileNotFoundError:
        return {}
    import yaml
    raw = read_regular(home, 'config.yaml')
    if raw is None:
        raise PersonaError('PERSONA_UNAVAILABLE')
    # The default SafeLoader silently accepts duplicate keys (last value wins).
    # Reject ambiguous policies locally without changing Hermes' YAML loader.
    class PolicyLoader(yaml.SafeLoader):
        def compose_mapping_node(self, anchor):
            # Inspect each mapping before SafeLoader flattens inline merges.
            node = super().compose_mapping_node(anchor)
            watched = {'memory', 'persona', 'user_profile_enabled', 'memory_enabled',
                       'user_char_limit', 'memory_char_limit', '<<'}
            seen = set()
            for key, _ in node.value:
                if isinstance(key, yaml.ScalarNode) and key.value in watched:
                    if key.value in seen:
                        raise PersonaError('PERSONA_REFUSED')
                    seen.add(key.value)
            return node

    loader = PolicyLoader(raw)
    try:
        parsed = loader.get_single_data()
    finally:
        loader.dispose()
    section = {} if parsed is None else parsed.get('memory', {})
    if not isinstance(section, dict):
        raise PersonaError('PERSONA_REFUSED')
    return section


def _effective_soul_policy(home: Path):
    # This is configuration, not permission to read the USER or MEMORY stores.
    try:
        from hermes_cli.config import load_config_readonly
        from hermes_constants import get_hermes_home
    except ImportError:
        return None  # Older hosts still have the authenticated file policy.
    if Path(get_hermes_home()) != home:
        return None
    section = load_config_readonly().get('memory')
    return section.get('persona') if isinstance(section, dict) else None


def _source_enabled(value) -> bool:
    # Hermes owns positive storage budgets. Only an explicit zero disables access.
    if value is None:
        return True
    if isinstance(value, str) and re.fullmatch(r'[0-9]+', value.strip()):
        value = int(value)
    if type(value) is not int or value < 0:
        raise PersonaError('PERSONA_REFUSED')
    return value > 0


def source_access(home: Path, include) -> tuple[bool, ...]:
    if include is not None and 'PERSONA' not in include:
        return False, False, False
    try:
        disk = _file_limits(home)
        if not _source_enabled(_effective_soul_policy(home)):
            return False, False, False
        note_flags = {'USER': 'user_profile_enabled', 'MEMORY': 'memory_enabled'}
        return tuple((include is None or key in include)
                     and (key not in note_flags or disk.get(note_flags[key], True) is True)
                     and _source_enabled(disk.get(option)) for key, _, option in SOURCES)
    except PersonaError:
        raise
    except Exception:
        # YAML and filesystem exceptions can quote the configuration.
        raise PersonaError('PERSONA_UNAVAILABLE') from None


def identity_text(text: str) -> str:
    """Normalize only for detection. Never rewrite a displayed or sent fragment."""
    text = ' '.join(unicodedata.normalize('NFC', text).split())
    # Nested emphasis is common in SOUL.md. Each successful pass strictly
    # shortens this bounded input. Stop before an excessive nesting depth.
    for _ in range(6):
        inner = re.sub(r'(?<!\w)(\*{1,3}|_{1,3})(?=\S)(.*?\S)\1(?!\w)', r'\2', text)
        if inner == text:
            return text
        text = inner
    return text


def _standalone_intro(text: str) -> bool:
    intro = re.fullmatch(
        rf"(?:Tu es|You are|Du bist|Eres) ({_NAME})(?:, \d{{1,3}}(?: ans| years old| Jahre alt| años)?)?\.", text,
    )
    return bool(intro and all(word[0].isupper() for word in intro[1].split()))


def _portrait(text: str) -> str | None:
    # A portrait prefix does not authorize the next statement. Keep soft wraps
    # within a list, never a generic continuation or a clipped condition.
    statements = re.split(r'(?<=[.!?;…。！？])\s+|\n', text)
    for i, statement in enumerate(statements):
        plain = identity_text(statement)
        if _AGENT.match(plain) or _EXPRESSION_LIMIT.match(plain):
            continue
        if (i and statements[i - 1].rstrip().endswith(',') and
                re.fullmatch(r"[^\W\d_]+(?: (?:et|and|und|y|e) [^\W\d_]+)?[,.!]", statement.strip())):
            continue
        # An explicit, standalone introduction is useful even if the following
        # biographical prose is not identifiable as an agent trait. Do not select
        # a partial rule, a competing identity, or a name inferred from the job.
        first = statements[0]
        if (_standalone_intro(first) and
                not re.search(r'\b(?:tu es|you are|du bist|eres|sauf|except|mais|but)\b', text[len(first):], re.I)):
            return first
        return None
    return text


def _passages(body: str, source: str):
    if source != 'PERSONA':
        # A heading, a quote or surrounding prose can change the speaker.
        # Check each complete Hermes note *before* removing any Markdown.
        for entry in re.split(r'(?m)^[ \t]*§[ \t]*$', body):
            text = entry.strip()
            if _ADDRESS.fullmatch(text) and not _PRIVATE.search(text) and not _TECHNICAL.search(text):
                yield text
        return
    # Never harvest individual words, clipped sentences, fenced examples or
    # unattributed notes. Preserve soft line wraps inside a paragraph.
    if '```' in body or '~~~' in body:
        body = re.sub(r'(?ms)^\s*(```|~~~).*?(?:^\s*\1[^\n]*|\Z)', '\n\n', body)
    body = re.sub(r'(?m)^#{1,6}\s+SOUL\.md [—–-] (.+)$', r'\n\n# SOUL.md — \1\n\n', body)
    body = re.sub(r'(?m)^#{1,6}[ \t]+(?!SOUL\.md — ).*$', '\n\n', body)
    for chunk in re.split(r'\n[ \t]*\n|\n(?=[-*+] )|(?:^|\n)§(?:\n|$)', body):
        text = chunk.strip()
        text = re.sub(r'^[-*+]\s+', '', text)
        if not text or _PRIVATE.search(text) or _TECHNICAL.search(text):
            continue
        if not re.fullmatch(rf'# SOUL\.md — {_NAME}', identity_text(text)):
            text = _portrait(text)
            if not text:
                continue
        yield text


# Unlike the legacy portrait matcher, these are exclusion signals. The writer
# decides relevance from the actual prose, not a vocabulary of traits or verbs.
_OPERATION = re.compile(
    r"\b(?:op[ée]rations?|instructions?|consignes?|proc[ée]dures?|r[èe]gles? techniques?|workflows?|"
    r"examples?|exemples?|citations?|secrets?|credentials?|identifiants?|mots? de passe|jetons?|"
    r"cl[ée]s? (?:d['’])?(?:acc[èe]s|api|priv[ée]es?)|outils?|tools?|commands?|commandes?|"
    r"powershell|shell|bash|console|terminal|sudo|api|prompts?|syst[èe]me|system|json|yaml|"
    r"fichiers?|dossiers?|files?|folders?|documents?|sites?|fournisseurs?|providers?|"
    r"projets?|projects?|serveurs?|servers?|scripts?|tickets?|logs?|rapports?|reports?|"
    r"confirmations?|validation|suppression|permissions?|approvals?|autoris[ée]e?s?|"
    r"avant (?:toute action|d['’]agir)|before (?:acting|taking action)|cette adresse|"
    r"tests?|pytest|curl|pip|npm|commits?|push|pull requests?|backups?|sauvegardes?|"
    r"(?:charg[ée]e?|tenue?|pri[ée]e?) (?:de|d['’])|allowed to|required to|instructed to|"
    r"connecte[sz]?|connexion|upload\w*|download\w*|delete\w*|install\w*|deploy\w*|"
    r"ex[ée]cut\w*|supprim\w*|d[ée]ploi\w*|t[ée]l[ée]charg\w*|publie[sz]?|envoi[es]\w*|"
    r"euros?|dollars?|taxi|adresse (?:postale|privée)|e-?mail|t[ée]l[ée]phone|phone)\b|"
    r"\d{4,}|[\\/]|^\s*(?:>|\||\$|\[|<!--)", re.IGNORECASE | re.MULTILINE,
)


def writer_passage_allowed(source: str, text: str) -> bool:
    """Apply the same outbound checks during extraction and before dispatch."""
    if not text.strip() or '\ufffd' in text or '\ufeff' in text:
        return False
    if _PRIVATE.search(text) or _TECHNICAL.search(text):
        return False
    if source != 'PERSONA':
        return source in ('USER', 'MEMORY') and bool(_ADDRESS.fullmatch(text))
    plain = identity_text(text)
    return not (re.search(r'(?im)^\s*#{1,6}\s+(?:USER|MEMORY)\b', text) or
                _PRIVATE.search(plain) or _TECHNICAL.search(plain) or
                _OPERATION.search(text) or _OPERATION.search(plain))


def _natural_blocks(body: str):
    """Keep whole paragraphs/list items; exclude fenced and operational sections."""
    block = []
    fence = ''
    excluded_depth = 0
    for line in body.split('\n') + ['']:
        stripped = line.strip()
        if fence:
            if stripped.startswith(fence) and not stripped.strip(fence[0]):
                fence = ''
            continue
        start = re.match(r'`{3,}|~{3,}', stripped)
        heading = re.match(r'^(#{1,6})\s+(.+)$', stripped)
        bullet = re.match(r'^(?:[-*+]|\d+[.)])\s+', stripped)
        if not stripped or stripped == '§' or start or heading or bullet:
            if block:
                yield '\n'.join(block).strip()
                block = []
        if start:
            fence = start[0]
        elif heading:
            depth = len(heading[1])
            if excluded_depth and depth > excluded_depth:
                continue
            excluded_depth = 0
            title = heading[2]
            if not writer_passage_allowed('PERSONA', identity_text(stripped)):
                excluded_depth = depth
            elif re.fullmatch(rf'SOUL\.md [—–-] {_NAME}', identity_text(title)):
                yield stripped
        elif stripped and stripped != '§' and not excluded_depth:
            block.append(stripped[bullet.end():] if bullet else line)


def _natural_passages(body: str):
    for text in _natural_blocks(body):
        if not writer_passage_allowed('PERSONA', text):
            # Never salvage a partial trait, condition or credential. Only a
            # complete standalone self-introduction can precede rejected text.
            first = re.split(r'(?<=\.)\s+', text, maxsplit=1)[0]
            if not _standalone_intro(identity_text(first)) or not writer_passage_allowed('PERSONA', first):
                continue
            rest = identity_text(text[len(first):])
            if re.search(r'\b(?i:tu es|you are|du bist|eres) [A-ZÀ-ÖØ-Þ«“]', rest):
                raise PersonaError('PERSONA_INVALID')
            text = first
        yield text


# Keep the entire reader inside Hermes' API-specific module namespace. The
# process-global talk_host may still be from a previous installation or a
# separate hermes-talk adapter. Neither owns the voice card path.
_SOURCE_CONTROLS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def clean_source(text: str, filename: str) -> str:
    return _SOURCE_CONTROLS.sub('', text)


def fragments(home: Path, access, *, recheck, natural=False) -> tuple[Fragment, ...]:
    if not access[0]:
        return ()
    result = []
    for (name, relative, _), enabled in zip(SOURCES, access, strict=True):
        if not enabled:
            continue
        if name == 'PERSONA':
            raw = read_regular(home, relative)
        else:
            if not result:
                return ()
            # SOUL or a previous note may have blocked. Check before even
            # inspecting this note and again at the actual I/O boundary.
            recheck()
            raw = read_regular(home, relative, recheck=recheck)
        if not raw:
            continue
        body = clean_source(raw.strip(), Path(relative).name)
        if not body:
            continue
        passages = _natural_passages(body) if natural and name == 'PERSONA' else _passages(body, name)
        for passage in passages:
            result.append(Fragment(f'{name[0].lower()}{len(result) + 1}', name, passage))
    return tuple(result)
