# Source, tests and packaging

[Install the plugin](../README.md#install) · [Guide en français](fr.md) · [Contributing](../CONTRIBUTING.md)

The renderer is a JavaScript ES module. Desktop loads it directly. There is no bundler or Hermes rebuild. Python runs the backend. The only generated source block is the embedded interface catalogue.

## Source map

| Start here | Responsibility |
| --- | --- |
| [plugin.yaml](../plugin.yaml), [entry point](../__init__.py), [dashboard manifest](../dashboard/manifest.json) | Package ID, version, host requirements and API discovery. |
| [desktop/plugin.js](../desktop/plugin.js) | Composer controls, WebRTC media, interruption, transcript, history selection and chat requests. |
| [dashboard/plugin_api.py](../dashboard/plugin_api.py) | Routes under `/api/plugins/talk-desktop`, profile checks, identity, settings and usage. |
| [dashboard/live](../dashboard/live) | `contracts.py` and `catalog.py` describe capabilities. `preferences.py` and `migrations.py` handle saved choices. `sessions.py` owns calls. `codex_stdio.py` and `codex_adapter.py` talk to Codex. `preview.py` guards the separate preview. The `persona*.py` modules read authorized sources, create the voice profile and check approval. |
| [dashboard/talk_vendor](../dashboard/talk_vendor) | Bundled Hermes Talk support code. See [notices](../NOTICE.md). |
| [locales](../locales), [language_directive.txt](../language_directive.txt) | UI catalogues and a separate model instruction. See [language handling](model-context-language.md). |
| [tools](../tools), [distribution workflow](../.github/workflows/package.yml) | Catalogue generation, ZIP allowlist and automated checks. |

## A managed Codex call

1. Desktop captures the opening chat and gateway. It reads `/v1/preferences` for the authenticated profile. The voice list comes from `/v1/capabilities`, not a guarantee from the provider.
2. After a manual start, Desktop checks `/v1/persona` before microphone access. On supported calls it obtains a short-lived receipt for the exact profile text or uses a minimal identity. Desktop then posts a WebRTC offer and the preference revision to `/codexlive/session`. The backend checks ownership and reserves a slot. Codex runs on the backend machine over standard input and output. `thread/start` creates an ephemeral thread. `thread/realtime/start` requests the Live model over WebRTC V3.
3. Desktop applies the answer and confirms the opening. The connection and gateway acknowledgement must both succeed before client work starts. An abandoned opening expires.
4. In client mode, the renderer matches a new request to a completed voice turn and uses `prompt.submit` for the original chat. A matched final reply goes back to GPT-Live in ordered fragments of at most 500 UTF-8 bytes. Progress is not a final reply. Server delegation instead uses the Codex agent on the backend.
5. Hang-up releases the microphone and closes the peer. The plugin requests `/codexlive/stop` and reports eligible call durations separately. See [privacy and data flow](../README.md#privacy-and-data-flow).

## Run the distribution checks

Use a clean Git checkout, Git with `--no-lazy-fetch`, Python 3.12 and Node.js 26.1.0 to match the workflow. Run these commands in Bash or Git Bash at the repository root. The build scripts use the Python standard library. No provider sign-in is needed.

```sh
set -eu
revision=$(git rev-parse HEAD)
python -m compileall -q __init__.py dashboard
node --input-type=module --check < desktop/plugin.js
python tools/embed_desktop_locales.py --check
python tools/package_plugin.py --revision "$revision" --output first.zip
python tools/package_plugin.py --revision "$revision" --output second.zip
python -m zipfile -t first.zip
cmp first.zip second.zip
```

Start with unused output names. The packager refuses to overwrite a file. It reads the **committed** blobs at the full 40-character revision, not edits in your working tree. Each build prints the revision, SHA-256 and file count. `cmp` exits successfully without output for identical builds. Keep test ZIPs out of commits.

The distribution workflow runs these checks on Windows and Linux. They test compilation, syntax, catalogue consistency, ZIP integrity and reproducibility. They do not test a real call, account eligibility or the sound of a voice. For an installation check, use a disposable profile with no credentials, follow the [installation steps](../README.md#install) through plugin activation and check for the composer controls without starting audio. A successful plugin doctor check alone does not prove that Desktop loaded the UI.

For a translation change, edit `locales/*.json`, keep the message keys and placeholder counts identical across all eight languages, run `python tools/embed_desktop_locales.py --write` and review the generated changes in `desktop/plugin.js`. Repeat the checks above on the committed revision.

## Verify a download

For [0.3.2](https://github.com/xavsbl/hermes-gpt-live-voices/releases/tag/v0.3.2%2Blive.1.1), compare the output with **ZIP SHA-256** in the release notes. In PowerShell:

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'talk-desktop-v0.3.2+live.1.1.zip'
```

Or with Python from the download directory:

```sh
python -c "import hashlib, pathlib; print(hashlib.sha256(pathlib.Path('talk-desktop-v0.3.2+live.1.1.zip').read_bytes()).hexdigest())"
```

Stop if the digest differs. To reproduce a release, use its exact source revision from the notes, including that revision's packager. The installable ZIP has `plugin.yaml` at its root. It contains both plugin halves, the preview sample, language directive, example settings, license, notices and security policy. It excludes local settings, accounts and build tools. GitHub's automatic source archives have a different layout and digest.
