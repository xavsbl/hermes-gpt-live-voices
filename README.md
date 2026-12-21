# GPT Live Voice for Hermes Desktop

A full-duplex voice plugin for [Hermes Desktop](https://github.com/NousResearch/hermes-agent). Talk to your agent over WebRTC, interrupt a reply, follow the live transcript, and delegate work to your focused Hermes chat. The main engine, GPT-Live 1.1 (`gpt-live-1.1-codex`), runs through the official Codex app-server with a ChatGPT subscription. It does not need a paid OpenAI API key.

[Guide en français](docs/fr.md) · [Voice setup and compatibility](docs/voices.md) · [Update and rollback](docs/update-and-rollback.md) · [Build from source](docs/build.md)

## Requirements

- Official Hermes Agent 1.0.0 or later and [Hermes Desktop](https://hermesagent.com/#downloads). Use their normal update channel.
- The Hermes profile that serves the plugin must have the `openai-codex` provider signed in. For the GPT-Live voice lane, also sign in to the official Codex CLI with `codex login` on the machine that runs the backend. These sign-ins are separate.
- An official Codex `0.173.0` executable is required for explicit voice selection and preview. Use [the dedicated executable path](docs/voices.md#codex-version) to keep your normal Codex installation intact. Other compatible runtimes can use the provider's default voice.

## Install

1. In [GitHub Releases](https://github.com/xavsbl/hermes-gpt-live-voices/releases), download the named `talk-desktop-*.zip` asset, not GitHub's automatic source archives. Compare its SHA-256 with the release notes.
2. Extract into a fresh `<HERMES_HOME>/plugins/talk-desktop` folder. `plugin.yaml` must be at that folder's root. The plugin still uses the technical ID `talk-desktop`. Do not install it over Synero's upstream plugin, which uses the same ID.
3. Run `hermes plugins doctor talk-desktop --ci`, then `hermes plugins enable talk-desktop` in the serving profile. For an additional agent, enable the plugin in that agent's Hermes profile too. Restart the backend that serves Desktop so it mounts the plugin routes, and use a gateway that publishes the profile you want to call.
4. In Desktop, open **Hermes Market > Plugins** and enable **GPT Live Voice**. If it is not listed yet, run **Reload desktop plugins**. Look for the microphone button in the chat composer.

If Desktop and its backend run on different machines, install and enable the package on the backend, then put its `desktop/plugin.js` at `<HERMES_HOME>/desktop-plugins/talk-desktop/plugin.js` on the Desktop machine. Reload Desktop plugins there.

## Use the plugin

- Start a call by clicking the microphone button. There is no background listening, wake word or automatic microphone activation.
- Open the composer settings to choose the agent, microphone, output device and voice. You can save a Codex voice per Hermes profile or explicitly select the provider default.
- **Listen** plays a short GPT-Live preview without opening the microphone or saving a preference. It needs a [separate Codex sign-in](docs/voices.md#preview) and can use ChatGPT voice quota.
- By default, tasks run in the focused Hermes chat with its own tools and model. All settings for the voice engine stay independent of the chat's model settings. An opt-in Codex server-agent mode is also available.
- If Desktop reports that the route is missing, verify `plugins.enabled` in the serving profile and restart the backend, not just Desktop. A catalogue entry is not a guarantee of account access to that voice.

## Continue a chat by voice

By default, the mic does not read chat history. The selected [agent profile](docs/model-context-language.md#agent-identity) can still supply instructions. Open the speech bubble beside the mic when the chat is idle:

- **Choose exchanges** lets you review and share selected pairs with OpenAI for one call.
- **Auto-resume this chat** sends up to three recent exchanges as text to OpenAI on each mic click in this window. Long messages can be shortened. Completed, non-delegated voice exchanges stay in memory for up to 15 minutes. Switch it off to clear that cache. The filter cannot catch every secret.
- **Independent call** bypasses history once. To cancel a slow connection, press **Hang up**.

Resume requires client-managed delegation, a gateway that verifies the chat and supports `session.transcript`, Codex `0.173.0` and `gpt-live-1.1-codex`. Shared excerpts cannot authorize work. When a new request is reworded, **Review request** lets you check the original transcript before sending it to the chat. The [local usage meter](docs/voices.md#local-settings) starts fresh for each profile in 0.3.1.

## Contribute

Tell us how the plugin works for you, report bugs or suggest changes in [GitHub Issues](https://github.com/xavsbl/hermes-gpt-live-voices/issues). Code, documentation and translation pull requests are welcome. See the [contribution guide](CONTRIBUTING.md).

## Credits and license

Hermes GPT Live Voices is an independent continuation of [Synero's Hermes Live Voice](https://github.com/Synero/hermes-live-voice), based on [revision `8bcddd5`](https://github.com/Synero/hermes-live-voice/tree/8bcddd53748dee83f54d45eceb791e8f325b32af). See the [original demo](https://github.com/Synero/hermes-live-voice#readme) for an example of upstream Live Voice, not a recording of this release.

The bundled fallback derives from [TheSmokeDev/hermes-talk](https://github.com/TheSmokeDev/hermes-talk). See [Contributors](CONTRIBUTORS.md) for the people behind the original projects, upstream fixes and reports, and [NOTICE.md](NOTICE.md) for the third-party license and preview audio credit.

[MIT License](LICENSE). This plugin is not affiliated with Synero, Nous Research or OpenAI. Hermes and Codex are not included in the ZIP.
