# Update, roll back or remove Hermes GPT Live Voices

## Update or roll back

Use the distribution releases, not the upstream catalogue updater. These steps assume an ordinary directory installation. For a linked or externally managed copy, first check which tool owns the files.

1. Download the named plugin ZIP from [GitHub Releases](https://github.com/xavsbl/hermes-gpt-live-voices/releases) and verify its SHA-256. To roll back, use the previous known-good ZIP or backup. Check that the older version can read your current saved preferences before using it.
2. Hang up and stop the backend and Desktop. Back up the entire `plugins/talk-desktop` backend folder and, if present, the matching `desktop-plugins/talk-desktop` renderer folder and its package marker. Keep these backups outside the plugin directories.
3. Extract the target ZIP into a staging folder. Copy your current `settings.json` and `data/voice-usage.json` from the backend folder to the same paths in staging if they exist. On rollback, use the current copies instead of restoring old settings and usage from the old ZIP's backup. If you have other local files alongside the plugin code, identify and preserve them before replacing anything.
4. Move the current code folders aside together and put the staged backend at `plugins/talk-desktop`. Do not unpack over existing files. Leave the `talk-desktop-private` preference data and all OAuth files untouched. Restart the backend and let Hermes generate the matching Desktop half. If you installed a renderer manually on a separate machine, replace it with `desktop/plugin.js` from the same ZIP.
5. Open Desktop, reload plugins if needed, and confirm the plugin is active in the intended profile and that your saved settings are present. Keep the backups until both halves are working again.

For 0.3.2, keep `talk-desktop-private/VOICE_PERSONA.md` and `talk-desktop-private/voice-persona.sqlite3` in their original profile. They contain the local voice profile and its ownership, writer choice and approval state. Do not copy them between agents or hosts. Keep any custom model permissions with the original profile. Before calling on 0.3.1a again, check the source permissions: that release can send raw identity and memory sections instead of the voice profile.

For version 0.3.1, leave `talk-desktop-private/voice-usage.sqlite3` in its original profile. The new meter starts empty because the old shared JSON has no authenticated owner. Keep the JSON for rollback. Neither version merges the other version’s calls. If you customized `language_directive.txt`, preserve the current override when switching versions. For an unchanged shipped file, let the target ZIP supply its own defaults.

## Remove

Hang up and disable **GPT Live Voice** in Desktop. Save any local files you want to keep from the package directory, including custom settings and directives. Run `hermes plugins remove talk-desktop` in each Hermes profile with an installed copy. Restart the serving backend and reload Desktop plugins or restart Desktop. Check that the composer controls are gone and that the backend no longer serves the plugin routes. If you manually copied the renderer to another machine, remove only that manually installed `desktop-plugins/talk-desktop` folder. The `talk-desktop-private` directories hold plugin data and are not part of the code package. Keep them if you want to retain saved preferences. Removal does not uninstall Hermes or Codex or sign you out.
