# Model context language

The renderer reads `navigator.language` for the language of call instructions, delegation notices and tool replies. It supports English, French, German and Spanish. Regional tags use their base language. Other or missing tags use English. Changing **Interface language** changes labels, not the voice or the spoken language. The plugin does not translate profile files, chat messages or tool output.

An older shipped `language_directive.txt`, a blank file or a missing file selects the current built-in directive. Custom text is sent verbatim in every language mode. Preview uses the same neutral English stimulus without an agent persona.

## Agent identity

Even without chat history, the plugin can send the selected profile's persona and instructions to OpenAI. The host can also supply caller information, memories and working context when no profile is explicitly selected. Section filters and length limits apply. Project instructions are not the voice profile.

On managed client calls with Codex `0.173.0` and `gpt-live-1.1-codex`, the backend also sends a short developer message when the filtered persona is available. It uses the resolved name, not free-form profile text or chat history. Approved excerpts are separate. The live transcript can indicate whether the plugin sent the persona. It does not list every piece of context sent or confirm which instructions the model followed.
