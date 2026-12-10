# Contributing to Hermes GPT Live Voices

Share your experience, report bugs or suggest improvements in [GitHub Issues](https://github.com/xavsbl/hermes-gpt-live-voices/issues). Tell us what you tried, what you expected and what happened. For bugs, include the plugin, Hermes Desktop and Codex versions, plus your OS. Remove tokens, private transcripts and personal paths before sharing logs. Report security issues [privately](SECURITY.md).

Fork the [distribution repository](https://github.com/xavsbl/hermes-gpt-live-voices), make a focused change and open a [pull request](https://github.com/xavsbl/hermes-gpt-live-voices/pulls) against `main`. Describe how you checked it. Keep the `talk-desktop` ID and use the official Hermes and Codex runtimes. Calls must always start manually. Do not add background listening, wake words or automatic microphone activation.

Translations are welcome. Edit the appropriate `locales/*.json` file, keep placeholders such as `{request}` intact, then follow the [build guide](docs/build.md) to regenerate and check the Desktop translations. Check the affected controls in Desktop if possible.

Contributions use the project's [MIT license](LICENSE). We credit merged contributions and helpful reports in the pull request or release notes. Tell us which name or handle to use, or if you prefer no credit. See [contributors](CONTRIBUTORS.md).
