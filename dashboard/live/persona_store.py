"""One UTF-8 voice card per authenticated home, independent of the call lease."""

from __future__ import annotations

import os
import sqlite3
import tempfile
from contextlib import closing, contextmanager
from hashlib import sha256
from pathlib import Path

from .persona import PersonaError, _owner, home_identity, read_regular, validate_card
from .preferences import PreferenceError, _database, _dir_info, _private_file


_DIRECTORY = 'talk-desktop-private'
_CARD = _DIRECTORY + '/VOICE_PERSONA.md'
_LEDGER = 'voice-persona.sqlite3'
# No provenance for a manual file: require all of the original host allowances.
_UNATTRIBUTED = (True, True, True)


@contextmanager
def _safe_io():
    try:
        yield
    except PreferenceError:  # Controlled source, ownership or consent failure, not a disk error.
        raise
    except (OSError, sqlite3.Error, RuntimeError, UnicodeError):
        raise PersonaError('PERSONA_UNAVAILABLE') from None


class PersonaStore:
    def __init__(self, root: Path, home: Path, limits: tuple[int, ...]):
        self.root, self.home, self.limits = root, home, tuple(value > 0 for value in limits)
        self.path = home / _CARD
        if (home != root and home.parent != root / 'profiles') or len(limits) != 3:
            raise PersonaError('PERSONA_UNAVAILABLE')
        with _safe_io():
            self._owner = home_identity(root), home_identity(home)

    def _check(self):
        if (home_identity(self.root), home_identity(self.home)) != self._owner:
            raise PersonaError('PERSONA_UNAVAILABLE')

    @staticmethod
    def _fingerprint(owner_id, text):
        return sha256((owner_id + '\0' + text).encode('utf-8')).hexdigest()

    def approved(self, owner_id, text):
        with _safe_io():
            self._check()
            ledger = self.path.with_name(_LEDGER)
            if not ledger.exists():
                return False
            self._check_ledger(ledger)
            with closing(sqlite3.connect(ledger.as_uri() + '?mode=ro', uri=True, timeout=2)) as db:
                db.execute('PRAGMA trusted_schema = OFF')
                if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='card_approval' AND type='table'").fetchone():
                    return False
                row = db.execute('SELECT digest FROM card_approval WHERE id=1').fetchone()
                return row == (self._fingerprint(owner_id, text),)

    def approve(self, owner_id, text, *, authorize=lambda: True):
        # Never store the displayed Markdown a second time. An edit or profile
        # replacement invalidates the grant rather than modifying the document.
        with _safe_io():
            self._check()
            uri = self._ledger_uri()
            with closing(sqlite3.connect(uri, uri=True, isolation_level=None, timeout=2)) as db:
                db.execute('PRAGMA trusted_schema = OFF')
                db.execute('BEGIN IMMEDIATE')
                if self.read() != text or not authorize():
                    raise PersonaError('PERSONA_CHANGED')
                db.execute('CREATE TABLE IF NOT EXISTS card_approval (id INTEGER PRIMARY KEY, digest TEXT NOT NULL)')
                db.execute('INSERT OR REPLACE INTO card_approval VALUES (1, ?)', (self._fingerprint(owner_id, text),))
                self._check()
                db.commit()

    def _check_ledger(self, ledger):
        if home_identity(ledger.parent)[1] != self._owner[1][1]:
            raise PermissionError('Foreign private directory')
        for suffix in ('', '-journal', '-wal', '-shm'):
            path = ledger.with_name(_LEDGER + suffix)
            _private_file(path)
            try:
                if _owner(path) != self._owner[1][1]:
                    raise PermissionError('Foreign approval file')
            except FileNotFoundError:
                if not suffix:
                    raise

    def _ledger_uri(self):
        # Do not create a database inside a private directory with foreign grants.
        if self.path.parent.exists() and home_identity(self.path.parent)[1] != self._owner[1][1]:
            raise PermissionError('Foreign private directory')
        uri = _database(self.home, _LEDGER)
        self._check_ledger(self.path.with_name(_LEDGER))
        return uri

    def writer(self, owner_id):
        """Independent of the voice revision. A read never creates a database."""
        with _safe_io():
            self._check()
            ledger = self.path.with_name(_LEDGER)
            if not ledger.exists():
                return None
            self._check_ledger(ledger)
            with closing(sqlite3.connect(ledger.as_uri() + '?mode=ro', uri=True, timeout=2)) as db:
                db.execute('PRAGMA trusted_schema = OFF')
                if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='card_writer' AND type='table'").fetchone():
                    return None
                return db.execute('SELECT provider, model FROM card_writer WHERE owner=?', (owner_id,)).fetchone()

    def set_writer(self, owner_id, pair, authorize):
        with _safe_io():
            self._check()
            with closing(sqlite3.connect(self._ledger_uri(), uri=True, isolation_level=None, timeout=2)) as db:
                db.execute('PRAGMA trusted_schema = OFF')
                db.execute('BEGIN IMMEDIATE')
                db.execute('CREATE TABLE IF NOT EXISTS card_writer ('
                           'owner TEXT PRIMARY KEY, provider TEXT NOT NULL, model TEXT NOT NULL)')
                db.execute('INSERT OR REPLACE INTO card_writer VALUES (?, ?, ?)', (owner_id, *pair))
                self._check()
                if not authorize():
                    raise PersonaError('PERSONA_CHANGED')
                db.commit()

    def _source_policy(self):
        ledger = self.path.with_name(_LEDGER)
        try:
            ledger.lstat()
        except FileNotFoundError:
            return _UNATTRIBUTED, None
        self._check_ledger(ledger)
        with closing(sqlite3.connect(ledger.as_uri() + '?mode=ro', uri=True, timeout=2)) as db:
            db.execute('PRAGMA trusted_schema = OFF')
            if not db.execute("SELECT 1 FROM sqlite_schema WHERE name='card_policy' AND type='table'").fetchone():
                return _UNATTRIBUTED, None
            columns = {r[1] for r in db.execute('PRAGMA table_info(card_policy)')}
            digest = 'origin' if 'origin' in columns else 'NULL'
            row = db.execute('SELECT gateway, owner, persona, caller, notes, ' + digest +
                             ' FROM card_policy WHERE id=1').fetchone()
        if not row:
            return _UNATTRIBUTED, None
        if row[:2] != tuple(o[0] for o in self._owner) or not all(type(n) is int and n >= 0 for n in row[2:5]):
            raise PersonaError('PERSONA_REFUSED')
        # Older ledgers stored character counts. Preserve source permissions only.
        return tuple(value > 0 for value in row[2:5]), row[5]

    def locate(self) -> Path | None:
        """Reveal only a real local document, including a broken one the owner can fix."""
        with _safe_io():
            self._check()
            if not self.limits[0] or str(self.path).startswith(('\\\\', '//')):
                raise PersonaError('PERSONA_REFUSED')
            try:
                directory = home_identity(self.path.parent)
                before = self.path.lstat()
            except FileNotFoundError:
                return None
            _private_file(self.path)
            if (directory[1] != self._owner[1][1] or self.path.resolve(strict=True) != self.path or
                    _owner(self.path) != directory[1] or not os.path.samestat(before, self.path.lstat()) or
                    home_identity(self.path.parent) != directory):
                raise PersonaError('PERSONA_UNAVAILABLE')
            self._check()
            return self.path

    def read(self, *, recheck=None) -> str | None:
        """Never creates a directory or touches SOUL, written history or a model."""
        with _safe_io():
            self._check()
            if self.limits[0] <= 0:
                raise PersonaError('PERSONA_REFUSED')
            try:
                _dir_info(self.path.parent)
                self.path.lstat()
            except FileNotFoundError:
                self._check()
                return None
            required, origin = self._source_policy()
            if any(was_used and not allowed for allowed, was_used in zip(self.limits, required, strict=True)):
                raise PersonaError('PERSONA_REFUSED')
            text = read_regular(self.home, _CARD, private=True, recheck=recheck)
            self._check()
            if text is None:
                raise PersonaError('PERSONA_UNAVAILABLE')
            # A manual edit, even without headings, cannot inherit the reduced
            # allowances of the original extraction. Do not infer provenance.
            if origin != self._fingerprint(self._owner[1][0], text):
                if not all(self.limits):
                    raise PersonaError('PERSONA_REFUSED')
            return validate_card(text)

    def create_once(self, generate, *, cancelled=lambda: False, authorize=lambda: True, generated_owner=None) -> str:
        """Call only after consent. Serialize writers across processes on this profile alone."""
        def guard():
            if cancelled():
                raise PersonaError('PERSONA_CANCELLED')
            self._check()
            if not authorize():
                raise PersonaError('PERSONA_REFUSED')

        with _safe_io():
            guard()
            existing = self.read()
            if existing is not None:
                return existing
            uri = self._ledger_uri()
            directory = home_identity(self.path.parent)
            with closing(sqlite3.connect(uri, uri=True, isolation_level=None, timeout=30)) as db:
                db.execute('PRAGMA trusted_schema = OFF')
                db.execute('BEGIN IMMEDIATE')
                guard()
                existing = self.read()
                if existing is not None:
                    return existing
                text = validate_card(generate())
                guard()
                if home_identity(self.path.parent) != directory:
                    raise PersonaError('PERSONA_UNAVAILABLE')
                # Bind the original source permissions to these exact bytes without storing a second copy.
                db.execute('CREATE TABLE IF NOT EXISTS card_policy ('
                           'id INTEGER PRIMARY KEY, gateway TEXT, owner TEXT, persona INTEGER, caller INTEGER, notes INTEGER)')
                if 'origin' not in {r[1] for r in db.execute('PRAGMA table_info(card_policy)')}:
                    db.execute('ALTER TABLE card_policy ADD COLUMN origin TEXT')
                db.execute('INSERT OR REPLACE INTO card_policy '
                           '(id, gateway, owner, persona, caller, notes, origin) VALUES (1, ?, ?, ?, ?, ?, ?)',
                           (*[o[0] for o in self._owner], *self.limits, self._fingerprint(self._owner[1][0], text)))
                db.execute('CREATE TABLE IF NOT EXISTS card_approval (id INTEGER PRIMARY KEY, digest TEXT NOT NULL)')
                db.execute('DELETE FROM card_approval')
                # Only a successfully published, generated file gets this grant.
                # A concurrent manual file wins, rolling back both rows.
                if generated_owner is not None:
                    db.execute('INSERT INTO card_approval VALUES (1, ?)',
                               (self._fingerprint(generated_owner, text),))
                published = self._publish(text, guard, directory)
                if published:
                    db.commit()
            result = self.read()
            if result is None:
                raise PersonaError('PERSONA_UNAVAILABLE')
            return result

    def _publish(self, text, guard, directory):
        folder = self.path.parent
        fd, name = tempfile.mkstemp(suffix='.tmp', dir=folder)
        temporary = Path(name)
        original = os.fstat(fd)
        try:
            with os.fdopen(fd, 'wb') as stream:
                _private_file(temporary)
                if _owner(temporary) != self._owner[1][1] or not os.path.samestat(original, temporary.lstat()):
                    raise PermissionError('Unsafe temporary file')
                stream.write(text.encode('utf-8'))
                stream.flush()
                os.fsync(stream.fileno())
            guard()
            if home_identity(folder) != directory or not os.path.samestat(original, temporary.lstat()):
                raise PersonaError('PERSONA_UNAVAILABLE')
            _private_file(temporary)
            if _owner(temporary) != self._owner[1][1]:
                raise PermissionError('Foreign temporary file')
            try:
                if os.name == 'nt':
                    # On Windows rename fails if the destination already exists.
                    os.rename(temporary, self.path)
                else:
                    os.link(temporary, self.path, follow_symlinks=False)
            except FileExistsError:
                return False  # A human (or another application) won the race.
            return True
        finally:
            try:
                if home_identity(folder) == directory and os.path.samestat(original, temporary.lstat()):
                    temporary.unlink()
            except FileNotFoundError:
                pass
