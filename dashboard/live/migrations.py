"""One explicit legacy import per gateway, regardless of the Desktop key used."""

LEGACY_SOURCES = ("voice.v3", "voices.v1")

_SCHEMA = """
CREATE TABLE IF NOT EXISTS legacy_import (
    gateway_id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('voice.v3', 'voices.v1'))
)
"""


def initialize(db):
    db.execute(_SCHEMA)


def available(db, gateway_id: str, revision: int) -> bool:
    return revision == 0 and db.execute(
        "SELECT 1 FROM legacy_import WHERE gateway_id = ?", (gateway_id,)
    ).fetchone() is None


def record(db, gateway_id: str, owner_id: str, source: str) -> None:
    # The caller already holds both writers' locks and commits this together
    # with the preference. Never delete this receipt on reset.
    db.execute("INSERT INTO legacy_import VALUES (?, ?, ?)", (gateway_id, owner_id, source))


