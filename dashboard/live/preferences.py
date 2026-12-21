"""Private, revisioned Codex V3 preferences for Hermes-authenticated homes."""

from __future__ import annotations

import os
import sqlite3
import stat
from contextlib import closing, contextmanager
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from uuid import UUID, uuid4

from . import migrations
from .contracts import Capabilities, LIVE_PROTOCOL, opaque_id


_DEFAULT = "provider_default"
_EXPLICIT = "explicit"
_MAX_REVISION = 2**53 - 1  # Exact in both SQLite and the Desktop JS bridge.
_STORE_DIR = "talk-desktop-private"
_PROFILE_SCHEMA = """
CREATE TABLE IF NOT EXISTS profile.voice_preference (
    gateway_id TEXT NOT NULL,
    home_key TEXT NOT NULL,
    owner_id TEXT NOT NULL UNIQUE,
    revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
    desired_voice_id TEXT CHECK (revision > 0 OR desired_voice_id IS NULL),
    PRIMARY KEY (gateway_id, home_key)
)
"""
_GATEWAY_SCHEMA = """
CREATE TABLE IF NOT EXISTS gateway_identity (
    home_key TEXT PRIMARY KEY,
    gateway_id TEXT NOT NULL UNIQUE
)
"""


class PreferenceError(RuntimeError):
    def __init__(self, status: int, code: str):
        super().__init__(code)
        self.status = status
        self.code = code


def invalid() -> PreferenceError:
    return PreferenceError(400, "PREFERENCES_INVALID")


def unavailable() -> PreferenceError:
    return PreferenceError(503, "PREFERENCES_UNAVAILABLE")


def valid_revision(value) -> bool:
    return type(value) is int and 0 <= value <= _MAX_REVISION


def valid_owner(value) -> bool:
    if not isinstance(value, str) or len(value) != 36:
        return False
    try:
        parsed = UUID(value)
    except ValueError:
        return False
    return parsed.version == 4 and str(parsed) == value


@dataclass(frozen=True)
class PreferenceEdit:
    owner_id: str
    expected_revision: int
    voice: str | None
    migration_source: str | None

    @classmethod
    def parse(cls, body) -> PreferenceEdit:
        if not isinstance(body, dict) or set(body) - {
            "profile", "ownerId", "expectedRevision", "selectionMode", "desiredVoiceId", "migrationSource", "reset"
        }:
            raise invalid()
        owner, revision = body.get("ownerId"), body.get("expectedRevision")
        mode, voice = body.get("selectionMode"), body.get("desiredVoiceId")
        if not valid_owner(owner) or not valid_revision(revision) or "desiredVoiceId" not in body:
            raise invalid()
        if not ((mode == _DEFAULT and voice is None) or (mode == _EXPLICIT and opaque_id(voice))):
            raise invalid()
        if "reset" in body and (body["reset"] is not True or mode != _DEFAULT or "migrationSource" in body):
            raise invalid()
        source = body.get("migrationSource")
        if "migrationSource" in body and (source not in migrations.LEGACY_SOURCES or mode != _EXPLICIT):
            raise invalid()
        return cls(owner, revision, voice, source)

    def check(self, current: Preference) -> None:
        current.expect(self.owner_id, self.expected_revision)
        if self.migration_source is not None and not current.migration_available:
            raise PreferenceError(409, "MIGRATION_UNAVAILABLE")


@dataclass(frozen=True)
class Preference:
    owner_id: str
    revision: int
    voice: str | None
    migration_available: bool

    def expect(self, owner_id: str, revision: int) -> None:
        if owner_id != self.owner_id:
            raise PreferenceError(409, "PREFERENCE_OWNER_MISMATCH")
        if revision != self.revision:
            raise PreferenceError(409, "PREFERENCE_REVISION_CONFLICT")

    @property
    def mode(self) -> str:
        return _DEFAULT if self.voice is None else _EXPLICIT

    def to_wire(self) -> dict:
        return {"schemaVersion": 1, "engine": "codex", "protocol": LIVE_PROTOCOL, "ownerId": self.owner_id,
                "revision": self.revision, "selectionMode": self.mode, "desiredVoiceId": self.voice,
                "migrationAvailable": self.migration_available, "initialItemsVersion": 1}

    def session_fields(self) -> dict:
        return {"desiredVoiceId": self.voice, "selectionMode": self.mode, "requestedVoiceId": self.voice,
                "effectiveVoiceId": None, "evidence": "unconfirmed"}


def require_selectable(snapshot: Capabilities, voice: str) -> None:
    # A missing catalogue is not an authoritative empty voice list.
    if (snapshot.get("engine") != "codex" or snapshot.get("protocol") != LIVE_PROTOCOL
            or snapshot.get("stale") is not False):
        raise PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE")
    voices = snapshot["voices"]
    if snapshot["features"]["sessionVoice"]["status"] == "unsupported":
        raise PreferenceError(422, "VOICE_UNSUPPORTED")
    if voices["status"] not in ("available", "empty"):
        raise PreferenceError(422, "VOICE_CATALOG_UNAVAILABLE")
    if snapshot["features"]["sessionVoice"]["status"] != "supported":
        raise PreferenceError(422, "VOICE_UNSUPPORTED")
    if not any(item["id"] == voice and item["catalogued"] and item["sessionSelectable"] == "supported"
               for item in voices["items"]):
        raise PreferenceError(422, "VOICE_NOT_SELECTABLE")


def _reparse(info) -> bool:
    return bool(getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def _dir_info(path: Path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or _reparse(info):
        raise OSError("Preference directory is not a real directory")
    return info


def _home_key(home: Path) -> str:
    info = _dir_info(home)
    if home.resolve(strict=True) != home:
        raise OSError("Preference home moved after routing")
    # A cloned or replaced profile (or launch home) must not adopt a copied
    # identity. Both the resolved spelling and the directory object are server-side.
    if os.name == "posix" and info.st_mode & 0o022:
        raise PermissionError("Preference home is writable by other users")
    raw = os.fsencode(os.path.normcase(home)) + f"\0{info.st_dev}:{info.st_ino}".encode("ascii")
    return sha256(raw).hexdigest()


def _private_dir(home: Path) -> Path:
    directory = home / _STORE_DIR
    try:
        _dir_info(directory)
    except FileNotFoundError:
        pass
    if os.name == "nt":
        try:
            from hermes_dir_acl import make_user_dir
        except ImportError:
            directory.mkdir(mode=0o700, exist_ok=True)
        else:
            # This also grants the token's user access when the gateway ran elevated.
            # Older Windows Python inherits the ACL of the authenticated Hermes home.
            make_user_dir(directory, mode=0o700, exist_ok=True)
        _dir_info(directory)
    else:
        directory.mkdir(mode=0o700, exist_ok=True)
        fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            info = os.fstat(fd)
            if info.st_uid != os.geteuid():
                raise PermissionError("Preference directory owner mismatch")
            if stat.S_IMODE(info.st_mode) != 0o700:
                os.fchmod(fd, 0o700)
        finally:
            os.close(fd)
    return directory


def _private_file(path: Path, *, create=False) -> None:
    if create:
        try:
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            pass
        else:
            os.close(fd)
    try:
        info = path.lstat()
    except FileNotFoundError:
        if create:
            raise
        return
    if not stat.S_ISREG(info.st_mode) or _reparse(info) or info.st_nlink != 1:
        raise OSError("Invalid preference database or journal file")
    if os.name == "posix" and (info.st_uid != os.geteuid() or info.st_mode & 0o077):
        raise PermissionError("Preference database or journal is not private")


def _database(home: Path, filename: str) -> str:
    path = _private_dir(home) / filename
    _private_file(path, create=True)
    for suffix in ("-journal", "-wal", "-shm"):
        _private_file(path.with_name(path.name + suffix))
    # mode=rw prevents SQLite from recreating a moved database after validation.
    return path.as_uri() + "?mode=rw"


def acquire_voice_admission(gateway_home: Path) -> sqlite3.Connection:
    """Reserve one managed Codex call across the gateway's plugin processes."""
    db = None
    try:
        _home_key(gateway_home)
        # A dedicated DB keeps a call from blocking preference reads, saves or
        # migration. It has no rows. The OS releases the lock on process exit.
        db = sqlite3.connect(_database(gateway_home, "voice-admission.sqlite3"), uri=True,
                             isolation_level=None, timeout=0, check_same_thread=False)
        db.execute("BEGIN EXCLUSIVE")
        return db
    except (OSError, sqlite3.Error) as exc:
        if db is not None:
            db.close()
        if getattr(exc, "sqlite_errorcode", None) == sqlite3.SQLITE_BUSY:
            raise PreferenceError(409, "LIVE_BUSY") from None
        raise unavailable() from exc


class PreferenceStore:
    def __init__(self, gateway_home: Path, profile_home: Path):
        self._gateway = gateway_home
        self._profile = profile_home

    @contextmanager
    def _transaction(self):
        try:
            launch_key = _home_key(self._gateway)
            home_key = _home_key(self._profile)
            main = _database(self._gateway, "voice-gateway.sqlite3")
            profile = _database(self._profile, "voice-preferences.sqlite3")
            with closing(sqlite3.connect(main, uri=True, isolation_level=None, timeout=5)) as db:
                db.execute("ATTACH DATABASE ? AS profile", (profile,))
                db.execute("PRAGMA trusted_schema = OFF")
                # SQLite's super-journal gives this local-file transaction a single
                # commit point. WAL (even on just one store) would lose this property.
                for schema in ("main", "profile"):
                    if db.execute(f"PRAGMA {schema}.journal_mode").fetchone()[0] != "delete":
                        raise OSError("Voice databases require DELETE journaling")
                    db.execute(f"PRAGMA {schema}.synchronous = FULL")
                db.execute("BEGIN IMMEDIATE")
                with db:
                    db.execute(_GATEWAY_SCHEMA)
                    db.execute(_PROFILE_SCHEMA)
                    migrations.initialize(db)
                    gateway_row = db.execute("SELECT gateway_id FROM gateway_identity WHERE home_key = ?",
                                             (launch_key,)).fetchone()
                    if gateway_row is None:
                        gateway_id = str(uuid4())
                        db.execute("INSERT INTO gateway_identity VALUES (?, ?)", (launch_key, gateway_id))
                    else:
                        gateway_id = gateway_row[0]
                    key = (gateway_id, home_key)
                    row = db.execute("SELECT owner_id, revision, desired_voice_id FROM profile.voice_preference "
                                     "WHERE gateway_id = ? AND home_key = ?", key).fetchone()
                    if row is None:
                        owner_id, revision, voice = str(uuid4()), 0, None
                        db.execute("INSERT INTO profile.voice_preference (gateway_id, home_key, owner_id) VALUES (?, ?, ?)",
                                   (*key, owner_id))
                    else:
                        owner_id, revision, voice = row
                    current = Preference(owner_id, revision, voice, migrations.available(db, gateway_id, revision))
                    yield db, key, current
        except (OSError, sqlite3.Error) as exc:
            raise unavailable() from exc

    def read(self) -> Preference:
        with self._transaction() as (_, _, current):
            return current

    def edit(self, edit: PreferenceEdit) -> Preference:
        with self._transaction() as (db, key, current):
            edit.check(current)
            if current.revision == _MAX_REVISION:
                raise unavailable()
            if edit.migration_source is not None:
                migrations.record(db, key[0], current.owner_id, edit.migration_source)
            new_revision = current.revision + 1
            db.execute("UPDATE profile.voice_preference SET revision = ?, desired_voice_id = ? "
                       "WHERE gateway_id = ? AND home_key = ?", (new_revision, edit.voice, *key))
            return Preference(current.owner_id, new_revision, edit.voice, False)
