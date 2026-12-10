# Build the installable ZIP

Use a full Git commit SHA from a clean checkout of Hermes GPT Live Voices. The existing packager takes its inputs from Git, not from local edits:

```sh
python tools/package_plugin.py --revision <full-commit-sha> --output <new-path>.zip
```

The script requires a Git version that supports `--no-lazy-fetch`. It prints the source revision, SHA-256 and file count. The ZIP includes the backend, Desktop renderer, runtime resources and notices. It contains neither Hermes nor Codex. The plugin entry point is `plugin.yaml` at the archive root and the ID remains `talk-desktop`.

The Desktop renderer embeds the interface translations. After editing a file under `locales/`, run `python tools/embed_desktop_locales.py --write`. Use `--check` to verify that the generated block matches the catalogues. Keep the same message keys and interpolation parameters across languages.
