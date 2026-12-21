# Voice setup and compatibility

This guide applies to Hermes GPT Live Voices. The technical plugin ID and installation directory remain `talk-desktop`.

## Codex version

For per-profile voice selection and preview, use the official [Codex CLI `0.173.0`](https://github.com/openai/codex/releases/tag/rust-v0.173.0) executable. To keep your existing Codex CLI on `PATH`, put this version in the serving Hermes data root at `tools/codex-live/0.173.0/codex.exe` on Windows or `tools/codex-live/0.173.0/codex` on Linux or macOS. Make it executable on Unix and check `--version` on that exact file. The plugin checks this location before falling back to the normal CLI search. No Codex binary is shipped here.

The default request is `gpt-live-1.1-codex` over WebRTC v3. Codex `0.174.0` no longer exposes the explicit session voice selector. Unsupported combinations refuse to use a saved explicit choice rather than silently switching to the provider default or to a different engine. You can explicitly select **ChatGPT default** to omit the voice override. The voice catalogue lists what the installed runtime reports. It does not guarantee that the provider will accept a voice for your account or confirm what timbre it actually used.

If Codex rejects an expired or revoked login, sign in again on the backend machine and start a new call. A new call opens its own app-server process. Do not copy or delete credential files to recover a call.

## Save a voice

In **Configure GPT Live Voice**, keep **ChatGPT default** on a new profile without saving, or select a different compatible voice and click **Save**. The button stays disabled for an unchanged selection. Preferences belong to the authenticated Hermes profile, not to the shared ChatGPT account. Gateways using the same Hermes data root and profile share that preference; different roots stay separate. If another window saved a choice first, reload the current choice before trying again. An explicit import may be offered for one older unassigned Codex choice. It does not apply the old setting to all profiles.

Arrullo appears under **Español (México)** with Tinta when Codex lists it. This label describes regional emphasis, not which languages a voice can speak.

## Preview

Select an explicit voice and press **Listen** before or after saving. Preview opens a short GPT-Live session and sends a fixed spoken sentence. You hear the selected engine, not the input recording. It does not open your microphone, record the output or change your saved choice. It can count toward your ChatGPT voice quota. Use **Stop preview** to end it early.

Preview uses a separate, unlinked Codex home at `<Hermes data root>/talk-desktop-private/codex-preview`. In a separate shell, create that directory, point `CODEX_HOME` at its absolute path and sign in with the official `codex -c 'cli_auth_credentials_store="file"' login`. On PowerShell set `$env:CODEX_HOME`; on POSIX set and export `CODEX_HOME`. Close that shell after signing in. Do not copy or link your normal login, add custom Codex configuration, or launch Hermes with this `CODEX_HOME`.

A running call prevents preview from starting. If the required runtime or preview safeguards cannot be verified, preview is unavailable without changing your preference or substituting another voice.

## Local settings

No settings file is required. For overrides, create `settings.json` next to `plugin.yaml` in the backend installation. Use a UTF-8 JSON object, for example `{"delegation": "client"}`. The [example file](../settings.example.json) also sets a reasoning model. Omit that field unless the model is available to your account. Never put credentials here.

| Setting | Meaning |
| --- | --- |
| `liveModel` | Requested Codex Live model ID. Defaults to `gpt-live-1.1-codex`; an override is not proof of availability. |
| `codexAgentModel` | Optional Codex `thread/start` model in either delegation mode. `TALK_CODEX_AGENT_MODEL` takes precedence when set to a nonempty model ID. Neither changes the Live model or the Hermes chat's model. |
| `delegation` | `client` delegates to the focused Hermes chat and is the default. `server` opts into task execution through the Codex agent on the backend. |

Wait for the connection and the gateway acknowledgement before making a request. In client mode, the plugin matches each new task to one completed voice turn, even without history. A new utterance cancels an unconfirmed request. A progress question checks status without repeating work. If the voice rephrases your request, review your original words before approving them.

In the default Codex mode, follow-up tasks queue in order for the chat attached when you started the call. Requests expire after ten minutes in the queue, are refused if **Work in the chat** is off when their turn comes, and are discarded if you hang up. Long results are sent to GPT-Live in ordered fragments without a length cutoff. The chat still holds the original, including any code blocks omitted from spoken responses.

**Interface language** follows Desktop by default or uses the override you select. It changes labels and status messages, not the selected voice or model-facing language. [Model context language](model-context-language.md) explains how the plugin uses the browser locale for call instructions.

Select **Refresh usage** to see a local estimate for the selected profile. The plugin records calls connected for more than four seconds. It uses the reported audio duration, falling back to connected time for each call with missing or zero audio telemetry. It does not need Codex account metadata for this estimate. Older shared JSON counts remain separate for rollback. The Codex plan panel reads the Hermes provider account's usage; it can refer to a different account from the Codex CLI sign-in and is not a voice-only meter.

On Windows, simultaneous writes can occasionally fail to save a usage report. If Desktop reports a save failure, refresh the meter after the call. A missing entry can make the local total too low. Refreshing reads saved reports. It does not recreate a missing one.
