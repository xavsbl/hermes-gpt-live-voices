# Model context language

In Hermes GPT Live Voices, call context and interface translations are separate. The call context recognizes German (`de`, including `de-DE` and `de-AT`) and Spanish (`es`, including regional tags). The context defaults to English for other or missing locale tags. Changing the plugin's **Interface language** does not change call context, spoken language or voice.

The plugin normalizes the model-facing language to `en`, `es` or `de` when it builds persona guidance, delegation instructions and tool replies. It does not translate your requests, conversations, persona files or the output of tools and agents.

The packaged `language_directive.txt` contains the shipped Spanish, English and German defaults. An older shipped default, a blank file or a missing file still selects the current built-in directive for the resolved language. Other content is treated as a custom override and sent verbatim in every language mode. Preview always uses the same neutral English stimulus without an agent persona.
