"""Build the runtime ZIP from an exact, locally reviewed Git commit."""

import argparse
import hashlib
from io import BytesIO
import json
import os
from pathlib import Path
import re
import subprocess
from zipfile import ZIP_STORED, ZipFile, ZipInfo


# Deliberately explicit: new runtime resources must be reviewed before shipping.
RUNTIME_FILES = (
    'LICENSE', 'NOTICE.md', 'SECURITY.md', '__init__.py', 'plugin.yaml',
    'dashboard/manifest.json', 'dashboard/plugin_api.py', 'desktop/plugin.js',
    'language_directive.txt', 'settings.example.json',
    'dashboard/live/__init__.py', 'dashboard/live/catalog.py',
    'dashboard/live/codex_adapter.py', 'dashboard/live/codex_stdio.py',
    'dashboard/live/contracts.py', 'dashboard/live/migrations.py',
    'dashboard/live/preferences.py', 'dashboard/live/preview.py', 'dashboard/live/sessions.py',
    'dashboard/live/persona.py', 'dashboard/live/persona_generation.py', 'dashboard/live/persona_store.py',
    'dashboard/live/persona_review.py', 'dashboard/live/persona_writer.py',
    'dashboard/live/preview-stimulus.mp3',
    'dashboard/talk_vendor/__init__.py', 'dashboard/talk_vendor/talk_auth.py',
    'dashboard/talk_vendor/talk_capabilities.py', 'dashboard/talk_vendor/talk_config.py',
    'dashboard/talk_vendor/talk_host.py', 'dashboard/talk_vendor/talk_identity.py',
    'dashboard/talk_vendor/talk_tools.py', 'dashboard/talk_vendor/talk_wire.py',
)


def _git(repo, *args):
    return subprocess.check_output(
        ['git', '-C', str(repo), '--no-replace-objects', '--no-lazy-fetch', *args],
        timeout=30,
        env={key: value for key, value in os.environ.items() if not key.upper().startswith('GIT_')},
    )


def build_package(repo: Path, revision: str, output: Path) -> dict:
    if not re.fullmatch(r'[0-9a-f]{40}', revision):
        raise ValueError('Specify a full Git commit SHA (40 lowercase hex digits).')
    if _git(repo, 'rev-parse', '--verify', f'{revision}^{{commit}}').strip().decode('ascii') != revision:
        raise ValueError('The supplied object is not the full Git commit SHA.')
    paths = sorted(RUNTIME_FILES)
    listing = _git(repo, 'ls-tree', '-r', '-z', revision, '--', *paths)
    objects = {}
    for entry in listing.split(b'\0'):
        if not entry:
            continue
        metadata, raw_path = entry.split(b'\t', 1)
        mode, kind, oid = metadata.split()
        path = raw_path.decode('utf-8')
        if path not in paths or mode != b'100644' or kind != b'blob':
            raise ValueError(f'Unexpected runtime entry: {path}')
        objects[path] = oid.decode('ascii')
    missing = sorted(set(paths) - objects.keys())
    if missing:
        raise ValueError(f'Missing runtime entries: {", ".join(missing)}')

    payload = BytesIO()
    with ZipFile(payload, 'w', compression=ZIP_STORED) as archive:
        for path in paths:
            info = ZipInfo(path)  # fixed ZIP epoch, never the build clock
            info.create_system = 3  # identical regular-file mode on Windows and POSIX
            info.external_attr = 0o100644 << 16
            archive.writestr(info, _git(repo, 'cat-file', 'blob', objects[path]))
    with ZipFile(payload) as archive:
        if archive.namelist() != paths or archive.testzip() is not None:
            raise ValueError('The generated archive did not pass verification.')
    with output.open('x+b') as handle:
        handle.write(payload.getbuffer())
        handle.seek(0)
        written = handle.read()
        if written != payload.getbuffer():
            raise OSError('The written archive differs from the verified ZIP.')
    return {'revision': revision, 'sha256': hashlib.sha256(written).hexdigest(), 'files': len(paths)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--revision', required=True, help='Full reviewed Git commit SHA')
    parser.add_argument('--output', type=Path, required=True, help='New ZIP file in an existing directory')
    args = parser.parse_args()
    try:
        receipt = build_package(Path(__file__).resolve().parents[1], args.revision, args.output)
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        parser.exit(1, f'{error}\n')
    print(json.dumps(receipt, sort_keys=True))


if __name__ == '__main__':
    main()

