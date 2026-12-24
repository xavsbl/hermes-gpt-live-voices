# GPT Live Voice for Hermes Desktop

Talk to your Hermes agent, interrupt a spoken reply and follow the live transcript. Ask the agent to do something, and the request can go to the chat where you started the call. That chat keeps its own model, tools and permissions.

[**Download 0.3.2**](https://github.com/xavsbl/hermes-gpt-live-voices/releases/tag/v0.3.2%2Blive.1.1) · [Guide en français](docs/fr.md) · [Voice setup](docs/voices.md) · [Update or remove](docs/update-and-rollback.md) · [Source and tests](docs/build.md)

This independent plugin by [xavsbl](https://github.com/xavsbl/hermes-gpt-live-voices) uses the official Hermes Desktop app without modifying it. The default engine requests GPT-Live 1.1 through Codex with a ChatGPT subscription. It needs no paid OpenAI API key. Calls and previews can use your quota.

## Requirements

| Component | What you need |
| --- | --- |
| Host | Official [Hermes Agent](https://github.com/NousResearch/hermes-agent) and [Hermes Desktop](https://hermesagent.com/#downloads). The manifest requires Agent 1.0.0 or later. A newer version alone does not guarantee support for every feature. |
| Account | Sign in to `openai-codex` in the serving Hermes profile. Separately, run `codex login` with ChatGPT on the backend machine as the user running Codex. Your account needs access to GPT-Live. |
| Voice | Use [official Codex 0.173.0](docs/voices.md#codex-version) with `gpt-live-1.1-codex` for explicit voices, preview and chat resume. Codex 0.174.0 removed the session voice selector. A listed voice does not guarantee account access or confirm what you heard. |
| Devices | Allow Desktop to use the microphone and choose a working audio output. A managed call and a preview share one slot per Hermes data root. |

## Install

1. Download `talk-desktop-v0.3.2+live.1.1.zip` from the [release](https://github.com/xavsbl/hermes-gpt-live-voices/releases/tag/v0.3.2%2Blive.1.1), not **Source code**. Compare its [SHA-256](docs/build.md#verify-a-download) with the release notes before extracting it. Hermes and Codex are not bundled.
2. In the serving profile's Hermes home, extract into a new `plugins/talk-desktop` directory. Check for `plugins/talk-desktop/plugin.yaml` with no extra wrapper folder. If the directory exists, stop and [check the existing installation](docs/update-and-rollback.md). Synero's original plugin uses the same ID. Do not mix the two.
3. Run these commands in the serving profile. Continue only if the check passes.

   ```sh
   hermes plugins doctor talk-desktop --ci
   hermes plugins enable talk-desktop
   ```

4. Enable the plugin in each additional profile that needs it. Restart the gateway serving Desktop and make sure it publishes the intended profile. Signing in to a standalone dashboard is not enough.
5. In **Hermes Market > Plugins**, enable **GPT Live Voice**. Use **Reload desktop plugins** if needed. Look for the microphone in the chat composer. If the controls appear but a route is missing, check the backend profile and restart its gateway, not just Desktop.

On separate machines, install the backend as above. Put `desktop/plugin.js` from the same ZIP at `<HERMES_HOME>/desktop-plugins/talk-desktop/plugin.js` on the Desktop machine and reload plugins. Never copy credentials between machines.

## Voice profile

On GPT-Live 1.1 calls with client handoffs and Codex 0.173.0, your agent now has a voice profile of its own. Update both halves of the plugin. The profile shapes how the agent speaks, not which voice you hear.

> [!IMPORTANT]
> **Before your first call:** if `VOICE_PERSONA.md` is missing, clicking the mic automatically asks Hermes to create it **before microphone access**. The writer receives filtered passages from `SOUL.md` and, if allowed, forms of address from `memories/USER.md` and `memories/MEMORY.md`. The new profile goes to OpenAI for the call, even without chat history. There is no separate confirmation on first creation.
>
> Hermes may use its configured fallbacks, including the main model. Another provider, potentially in the cloud, can receive those passages even if you selected a local model. Generation may use quota or incur charges.

- **Choose a writer:** in **Configure GPT Live Voice**, select **Profile provider** and **Profile model**, then click **Save profile model**. The default is GPT‑6.3 Astra via OpenAI Codex. Changing the writer does not change your chat model or rewrite an existing file. [Custom model permissions](docs/model-context-language.md#profile-writer).
- **Edit the file:** use **Voice profile → Show file** on a verified local host. For a remote agent, open `talk-desktop-private/VOICE_PERSONA.md` in that agent’s Hermes home on the backend. Use private UTF-8 Markdown without a byte order mark. Keep secrets and commands out of it.
- **Next call:** the plugin reads the file again. Review any manual edits before sharing them. A change to `SOUL.md` does not replace the file. If you want a fresh profile, back up the existing file and move it out of the way before calling.
- **If creation fails:** choose **Call without profile** for a minimal identity or cancel. History sharing and chat tasks have their own controls. [Other engines and older versions](docs/model-context-language.md#agent-identity) can send different context.

## First call

1. Open a chat. Click the gear **Configure GPT Live Voice** beside the mic. Choose the microphone and output. For chat tasks, use **Auto (current window)** or the profile that owns the chat. On a new profile, keep **ChatGPT default** without saving. To change it, select a compatible Codex voice and click **Save**. This choice belongs to the Hermes profile, not the shared ChatGPT account. **Listen** requires an explicit voice and a [separate preview login](docs/voices.md#preview).
2. Leave **Work in the chat** on to delegate tasks to that chat, or turn it off for conversation only in client mode. This switch does not enable history sharing.
3. Click the mic and wait for the connection. Ask a question. You can interrupt a reply by speaking. Once connected, click **Live transcript** between mute and the gear. It opens above the button, not in the chat history.
4. Try a task with chat work enabled. Check the original chat for the result. If the proposed wording differs, use **Review request** and **Send to chat** to approve your original words. The review expires after 30 seconds or when you speak again. **Hang up** also cancels a connection in progress.

## During a call

With GPT-Live, speak over the reply to interrupt it. A muted mic cannot interrupt. This stops the spoken reply, not work already sent to Hermes. In client mode, queued GPT-Live requests go to the opening chat in order, even after you switch chats. They expire after ten minutes. Hanging up discards requests still waiting.

If playback is blocked, click **Enable audio** beside the call controls. This retries playback without redialing. If Desktop cannot select your output, reconnect it or choose another output before calling again. The plugin does not retry on the default speaker.

Open **?** beside **Agent** if an agent is missing. Check that the gateway serves the profile with `talk-desktop` enabled. If Codex reports a revoked login, sign in again on the machine running Codex. A ChatGPT 404 on Live Voice is a reason to check account access, not proof that you need another plan.

The optional Hermes Realtime engine remembers your voice selection on this Desktop for each connection and profile. Selecting a voice saves it immediately and leaves the Codex preference alone.

## Continue a chat by voice

The mic starts without chat history by default. In an idle Codex chat, open the bubble beside it:

- **Choose exchanges** shows eligible pairs. Check the selection, then click **Share with GPT-Live and call** to share once with OpenAI.
- **Auto-resume this chat** adds a green dot. Each mic click in this chat and window sends up to three recent exchanges as text to OpenAI without another preview. Long messages can be shortened. Switching it off clears the resume cache for this chat, not the live transcript.
- **Independent call** starts immediately without chat history for that call. No second click is needed.

Resume requires client delegation and a gateway that verifies the chat owner and supports `session.transcript`. Shared excerpts cannot authorize tasks. [Voice settings and limits](docs/voices.md) cover the queue, account usage and optional server delegation.

## Privacy and data flow

There is no wake word or background listening. **Without history does not mean without context.** Review the [agent identity and instructions](docs/model-context-language.md#agent-identity) before calling.

| Action | Data and destination |
| --- | --- |
| Start a Codex call | Desktop negotiates WebRTC through the Hermes backend and Codex app-server. OpenAI receives audio, session instructions and available profile context. On supported client calls the voice profile replaces raw identity sections. Other modes can include caller details, memories and working context. |
| Resume | The plugin reads eligible chat text through Hermes. The filter cannot catch every secret. The resume cache holds completed, non-delegated voice pairs from automatic calls as text for up to 15 minutes. |
| Delegate | In client mode the opening chat receives the request and may receive spoken context. Its model and tools can process that data. The plugin sends the speakable result back to GPT-Live. Hanging up drops waiting requests, not work Hermes has already accepted. |
| Preview | OpenAI receives a fixed synthetic sample instead of microphone input. Listening does not save the selected voice. |
| Save settings | Desktop stores local choices such as device IDs and language. The backend keeps voice preferences and usage under `talk-desktop-private`. The usage database stores timing and identifiers, not audio or transcripts. The local estimate is not a provider quota. |

The 15-minute limit applies only to the resume cache. The separate live transcript can remain in Desktop memory after hang-up until the next call starts or the plugin unloads. Clearing the cache does not delete chat records or data processed by providers. Keep secrets out of voice requests, profile instructions and shared excerpts.

## How it works

The [Desktop renderer](desktop/plugin.js) handles audio, the transcript and chat requests. The [Python backend](dashboard/plugin_api.py) checks the profile and manages sessions through [the Codex adapter](dashboard/live/codex_adapter.py). The optional Hermes Realtime engine is a separate choice, never an automatic fallback. See the [source map, call sequence and build checks](docs/build.md).

## Contribute

Tell us how the plugin works for you, report bugs or suggest changes in [GitHub Issues](https://github.com/xavsbl/hermes-gpt-live-voices/issues). Code, documentation and translation pull requests are welcome. See the [contribution guide](CONTRIBUTING.md).

## Credits and license

Hermes GPT Live Voices is an independent continuation of [Synero's Hermes Live Voice](https://github.com/Synero/hermes-live-voice), based on [revision `8bcddd5`](https://github.com/Synero/hermes-live-voice/tree/8bcddd53748dee83f54d45eceb791e8f325b32af). See the [original demo](https://github.com/Synero/hermes-live-voice#readme) for an example of upstream Live Voice, not a recording of this release.

The bundled fallback derives from [TheSmokeDev/hermes-talk](https://github.com/TheSmokeDev/hermes-talk). See [Contributors](CONTRIBUTORS.md) for the people behind the original projects, upstream fixes and reports, and [NOTICE.md](NOTICE.md) for the third-party license and preview audio credit.

[MIT License](LICENSE). This plugin is not affiliated with Synero, Nous Research or OpenAI. Hermes and Codex are not included in the ZIP.
