# Model context language

The renderer reads `navigator.language` for the language of call instructions, delegation notices and tool replies. It supports English, French, German and Spanish. Regional tags use their base language. Other or missing tags use English. Changing **Interface language** changes labels, not the voice or the spoken language. The plugin does not translate profile files, chat messages or tool output.

An older shipped `language_directive.txt`, a blank file or a missing file selects the current built-in directive. Custom text is sent verbatim in every language mode. Preview uses the same neutral English stimulus without an agent persona.

## Agent identity

On managed GPT-Live 1.1 calls with Codex `0.173.0` and client handoffs, the [voice profile](../README.md#voice-profile) replaces raw identity sections. The short developer message contains the resolved name, not the free-form profile or chat history. Approved history is separate. The transcript can indicate profile submission, not whether the model followed it. Other engines, older versions and server delegation can still send raw identity, caller, memory and working context.

The first successful creation uses the new file without a review step. Editing the file triggers a review. Disabling a source can prevent reuse. Manual files may require access to all sources because the plugin cannot verify their provenance. The file stays in place. If the file is private or unavailable, check ownership and permissions rather than opening access to other accounts.

## Profile writer

The plugin makes one Hermes `ctx.llm` request with all eligible passages. It does not impose a character limit or send partial requests. It checks the speaker and the selected source references, and keeps caller details separate. It does not search external memory or submit a chat turn. If the writer cannot accept the input, no partial profile is saved. [OpenAI’s 16,384-token limit](https://developers.openai.com/api/docs/guides/live-conversations#configuration-fields) covers the full GPT-Live startup instructions. The writer receives that constraint; only GPT-Live can confirm acceptance. A refusal does not overwrite your file.

Hermes handles authentication and may use a fallback provider. The plugin requests GPT‑6.3 Astra by default. To allow selection of another provider or model, a profile administrator can grant the following permissions to this plugin if needed:

```sh
hermes config set plugins.entries.talk-desktop.llm.allow_provider_override true
hermes config set plugins.entries.talk-desktop.llm.allow_model_override true
```

A listing does not guarantee model access. On older Hermes hosts without the writer interface, the plugin can offer local extraction and review instead.
