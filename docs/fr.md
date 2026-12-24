# GPT Live Voice pour Hermes Desktop

[English](../README.md) · [Télécharger la version 0.3.2](https://github.com/xavsbl/hermes-gpt-live-voices/releases/tag/v0.3.2%2Blive.1.1) · [Réglages](#premier-appel) · [Confidentialité](#confidentialité) · [Code et tests](#code-et-tests)

Parle à ton agent Hermes en duplex, interromps sa réponse et suis la transcription. Tu peux aussi lui confier une tâche dans la discussion où tu as lancé l’appel. Elle conserve son modèle, ses outils et ses autorisations.

Ce plugin indépendant de [xavsbl](https://github.com/xavsbl/hermes-gpt-live-voices) ne modifie pas Hermes Desktop. Par défaut, il demande GPT-Live 1.1 via Codex avec un abonnement ChatGPT, sans clé API OpenAI payante. Les appels et les préécoutes peuvent consommer du quota.

## Installer

1. Utilise [Hermes Agent](https://github.com/NousResearch/hermes-agent) et [Hermes Desktop](https://hermesagent.com/#downloads) officiels. Le minimum déclaré est Hermes Agent 1.0.0. Une version plus récente ne garantit pas la compatibilité de chaque fonction. Autorise le micro dans Desktop et vérifie ta sortie audio.
2. Connecte le profil Hermes qui héberge le plugin au fournisseur `openai-codex`. Sur la machine qui exécute le backend, lance aussi `codex login` avec ChatGPT sous le compte qui lancera Codex. Ces deux connexions sont distinctes. Ton abonnement doit donner accès à GPT-Live.
3. Télécharge `talk-desktop-v0.3.2+live.1.1.zip` sur la [page de la version](https://github.com/xavsbl/hermes-gpt-live-voices/releases/tag/v0.3.2%2Blive.1.1), pas **Source code**. Compare son [SHA-256](build.md#verify-a-download) aux notes de version. En cas de différence, arrête-toi. Le ZIP ne contient ni Hermes ni Codex.
4. Extrais le ZIP dans un nouveau dossier `<HERMES_HOME>/plugins/talk-desktop` du profil concerné. Vérifie que `plugin.yaml` s’y trouve directement. Si le dossier existe, ne superpose pas les fichiers. Le plugin de Synero utilise aussi l’identifiant `talk-desktop`.
5. Dans ce profil, lance `hermes plugins doctor talk-desktop --ci`. Si le contrôle réussit, lance `hermes plugins enable talk-desktop`. Active aussi le plugin dans les autres profils concernés. Redémarre la passerelle qui sert Desktop et vérifie qu’elle publie le profil à appeler. Une connexion au tableau de bord seul ne suffit pas.
6. Dans **Hermes Market > Plugins**, active **GPT Live Voice**. Si besoin, lance **Reload desktop plugins**. Le micro apparaît dans la zone de saisie. Si une route manque, vérifie le profil actif sur le serveur et redémarre la passerelle, pas seulement Desktop.

Sur deux machines, installe le backend sur le serveur. Côté Desktop, copie `desktop/plugin.js` du même ZIP dans `<HERMES_HOME>/desktop-plugins/talk-desktop/plugin.js`, puis recharge les plugins. Ne transfère aucun identifiant de connexion.

## Personnalité vocale

Avec GPT-Live 1.1, la délégation côté client et Codex 0.173.0, chaque agent a désormais sa fiche. Elle décrit son caractère et sa façon de te parler. Elle ne modifie pas le timbre de sa voix. Mets à jour les deux parties du plugin.

> [!IMPORTANT]
> **Avant le premier appel :** si `VOICE_PERSONA.md` manque, le clic sur le micro demande automatiquement à Hermes de créer la fiche **avant d’ouvrir le micro**, sans confirmation supplémentaire. Le modèle reçoit des passages filtrés de `SOUL.md` et, si les réglages l’autorisent, des indications sur la manière de t’appeler tirées de `memories/USER.md` et `memories/MEMORY.md`. Le plugin transmet la fiche à OpenAI pour l’appel, même sans historique.
>
> Hermes peut utiliser ses modèles de secours, dont son modèle principal. Un autre fournisseur, éventuellement distant, peut recevoir ces passages même si tu as choisi un modèle local. La rédaction peut consommer du quota ou entraîner des frais.

- **Choisir le rédacteur :** dans **Configurer GPT Live Voice**, choisis **Fournisseur de la fiche** et **Modèle de rédaction**, puis clique sur **Enregistrer le modèle**. Par défaut, le plugin demande GPT‑6.3 Astra via OpenAI Codex. Ce réglage ne change ni le modèle de la discussion, ni une fiche existante.
- **Retoucher la fiche :** sur la machine locale, **Personnalité vocale → Afficher** sélectionne le fichier si le plugin peut vérifier son emplacement. Pour un agent distant, ouvre `talk-desktop-private/VOICE_PERSONA.md` dans le dossier Hermes de cet agent sur son hôte. Garde ce fichier privé, en Markdown UTF‑8 sans BOM, sans secret ni commande.
- **À chaque appel :** le plugin relit la fiche. Si tu l’as modifiée, tu peux la vérifier avant de la partager. Modifier `SOUL.md` ne la remplace pas. Pour en créer une autre, sauvegarde la fiche actuelle et déplace-la hors de son emplacement avant le prochain appel.
- **En cas d’échec :** choisis **Appeler sans fiche** pour utiliser une identité minimale ou **Annuler**. Ces choix ne désactivent ni la reprise de l’historique ni le travail dans la discussion.

Pour autoriser un autre fournisseur ou modèle, l’administrateur du profil peut accorder ces deux permissions au plugin si nécessaire :

```sh
hermes config set plugins.entries.talk-desktop.llm.allow_provider_override true
hermes config set plugins.entries.talk-desktop.llm.allow_model_override true
```

Le plugin envoie les passages admissibles en une seule demande, sans les découper ni imposer de plafond en caractères. Le contexte du rédacteur reste limité par le fournisseur. Les [16 384 jetons indiqués par OpenAI](https://developers.openai.com/api/docs/guides/live-conversations#configuration-fields) concernent toutes les instructions de démarrage de GPT-Live, fiche comprise. Ce n’est pas une limite sur les fichiers source.

## Premier appel

1. Ouvre une discussion. Clique sur la roue dentée **Configurer GPT Live Voice** près du micro. Choisis l’entrée et la sortie audio. Pour les tâches, utilise **Auto (fenêtre active)** ou le profil de la discussion. Sur un nouveau profil, garde **Voix par défaut de ChatGPT** sans enregistrer. Pour changer de voix, choisis une voix Codex compatible puis clique sur **Enregistrer**. Ce choix appartient au profil Hermes, pas au compte ChatGPT partagé.
2. **Travailler dans la discussion** autorise les tâches dans le chat en mode client. Désactive cette option pour discuter sans lui confier de travail. Elle ne commande pas le partage de l’historique.
3. Clique sur le micro, attends la connexion et parle. Tu peux interrompre une réponse en reprenant la parole. Pendant l’appel, clique sur **Transcription en direct** entre le bouton de coupure du micro et la roue dentée. Le texte s’ouvre au-dessus du bouton, pas dans la discussion.
4. Pour une tâche, vérifie le résultat dans la discussion de départ. Si la demande est reformulée, clique sur **Vérifier la demande**, relis tes mots et choisis **Envoyer à la discussion** ou **Annuler**. Le bouton expire après 30 secondes ou dès que tu reprends la parole. **Raccrocher** annule aussi une connexion en cours.

## Pendant un appel

Avec GPT-Live, reprends la parole pour interrompre une réponse. Le micro doit être ouvert. Couper la parole à l’agent n’annule pas une tâche déjà envoyée à Hermes. En mode client, les demandes GPT-Live en attente partent dans l’ordre vers la discussion de départ, même si tu changes de discussion. Elles expirent au bout de dix minutes. Raccrocher vide la file d’attente.

Si la lecture est bloquée, clique sur **Réactiver le son** près des commandes de l’appel. Tu n’as pas besoin de rappeler. Si Desktop ne peut pas sélectionner ta sortie audio, rebranche-la ou choisis une autre sortie avant de rappeler. Le plugin ne réessaie pas sur le haut-parleur par défaut.

S’il manque un agent, ouvre le **?** à côté d’**Agent**. Vérifie que la passerelle propose son profil avec `talk-desktop` activé. Si la connexion Codex a été révoquée, reconnecte-toi sur la machine qui exécute Codex. Une erreur 404 de ChatGPT sur Live Voice invite à vérifier l’accès du compte, sans prouver qu’il faut changer d’abonnement.

Pour le moteur facultatif Hermes Realtime, Desktop mémorise la voix dès que tu la sélectionnes, séparément pour chaque connexion et chaque profil. Ce choix ne modifie pas ta voix Codex.

## Voix et configuration

Le choix explicite, la préécoute et la reprise exigent [Codex officiel 0.173.0](https://github.com/openai/codex/releases/tag/rust-v0.173.0) avec `gpt-live-1.1-codex`. Dans la racine de données Hermes du serveur, place le binaire dans `tools/codex-live/0.173.0/` sous le nom `codex.exe` sur Windows ou `codex` sur Linux et macOS. Sur Unix, rends-le exécutable. Vérifie `--version` sur ce fichier. Tu peux garder ton Codex habituel. La version 0.174.0 a retiré le choix de voix par session. Une voix proposée ne garantit ni son accès ni le timbre réellement entendu.

**Écouter** nécessite une voix explicite, pas le choix par défaut. Tu peux l’essayer avant de l’enregistrer. La préécoute utilise une phrase synthétique fixe sans ouvrir le micro. Un seul appel géré ou une seule préécoute à la fois par racine de données Hermes. Pour la [connexion de préécoute](voices.md#preview), ouvre un terminal séparé, crée `talk-desktop-private/codex-preview` sous cette racine et pointe `CODEX_HOME` vers son chemin absolu dans ce terminal uniquement. Lance `codex -c 'cli_auth_credentials_store="file"' login`, puis ferme le terminal. Ne copie pas ta connexion habituelle et ne lance pas Hermes avec ce `CODEX_HOME`.

Aucun fichier de réglages n’est obligatoire. Pour personnaliser le backend, place un objet JSON UTF-8 dans `settings.json` à côté de `plugin.yaml`, sans secret. Par défaut, `{"delegation":"client"}` confie les tâches à la discussion Hermes. `server` les confie à l’agent Codex sur le serveur. `liveModel` désigne le modèle vocal demandé. `codexAgentModel` règle le modèle du fil Codex, pas celui du chat Hermes. Laisse ce champ absent si tu n’as pas besoin de le préciser. Le moteur Hermes Realtime est une option séparée, jamais un remplacement automatique. Voir les [paramètres détaillés](voices.md#local-settings).

**Langue de l’interface** change les libellés, pas la voix. Les consignes d’appel suivent la langue du navigateur en français, allemand, espagnol ou anglais, avec l’anglais par défaut. Le texte personnalisé de `language_directive.txt` est transmis tel quel.

## Reprendre une discussion

Le micro démarre sans historique par défaut. Dans une discussion Codex au repos, ouvre la bulle près du micro.

- **Choisir les échanges** affiche les paires disponibles. Vérifie la sélection puis clique sur **Partager avec GPT-Live et appeler** pour un seul appel.
- **Reprise automatique** affiche un point vert. Chaque clic sur le micro dans cette discussion et cette fenêtre envoie à OpenAI jusqu’à trois échanges récents sous forme de texte, parfois abrégé, sans nouvel aperçu. Désactiver l’option vide le cache de reprise de cette discussion, pas la transcription en direct.
- **Appel sans historique** lance immédiatement un appel sans partager les échanges précédents. Inutile de recliquer sur le micro.

La reprise exige la délégation côté client et une passerelle capable de vérifier la discussion et de lire `session.transcript`. Les extraits ne donnent aucune autorisation d’agir. Le filtre ne détecte pas tous les secrets.

## Confidentialité

Le plugin n’écoute pas en arrière-plan et ne détecte pas de mot-clé. Même sans historique, OpenAI reçoit l’audio et les consignes de session. Sur les appels compatibles, la fiche remplace les sections brutes du profil. D’autres moteurs, la délégation serveur et les versions antérieures peuvent transmettre directement des informations sur l’utilisateur, des souvenirs et du contexte de travail. La transcription peut signaler l’envoi de la fiche. Elle ne détaille pas tout le contexte transmis et ne confirme pas ce que le modèle a retenu.

Seul le cache de reprise automatique limite à 15 minutes la conservation du texte des échanges vocaux terminés sans délégation. La transcription en direct est distincte. Après avoir raccroché, elle peut rester en mémoire dans Desktop jusqu’au démarrage du prochain appel ou au déchargement du plugin. Vider le cache n’efface ni la discussion ni les données traitées par les fournisseurs.

Une tâche peut transmettre ta demande et du contexte oral au modèle et aux outils de la discussion. Le plugin renvoie la réponse destinée à la lecture à GPT-Live. Les demandes locales en attente expirent après dix minutes. Raccrocher les écarte, mais n’annule pas le travail déjà accepté par Hermes.

Desktop garde les choix locaux, dont les périphériques et la langue. Le backend conserve les préférences vocales et le relevé d’usage sous `talk-desktop-private`. Ce relevé contient des identifiants et des durées, pas l’audio ni la transcription. **Actualiser l’utilisation** affiche une estimation par profil pour les appels connectés plus de quatre secondes. Si la durée audio manque ou vaut zéro, le compteur utilise la durée de connexion. La version 0.3.2 conserve le compteur par profil introduit en 0.3.1. Le quota du fournisseur Hermes peut concerner un autre compte que le CLI Codex.

Sous Windows, des écritures simultanées peuvent parfois empêcher l’enregistrement d’un relevé. Si Desktop signale un échec, actualise le compteur après l’appel. Le total local peut être sous-estimé. L’actualisation relit les relevés enregistrés sans recréer un relevé manquant.

## Mettre à jour ou désinstaller

Télécharge et vérifie le ZIP de la version cible. N’utilise pas la mise à jour du catalogue d’origine. Pour une installation standard, raccroche, arrête Desktop et son backend, puis sauvegarde les deux dossiers du plugin hors des répertoires actifs, y compris le marqueur de la copie Desktop. Prépare le nouveau code à part. Conserve les éventuels `settings.json`, `data/voice-usage.json`, les consignes personnalisées et les autres données locales. Laisse `talk-desktop-private` et les connexions en place.

Remplace les deux parties ensemble, sans les superposer. Laisse Hermes recréer la copie Desktop ou actualise ta copie manuelle depuis le même ZIP. Redémarre et vérifie les réglages et la connexion au backend avant d’écarter les sauvegardes. Pour revenir en arrière, vérifie la compatibilité des données et garde les réglages actuels. L’ancien compteur JSON et le nouveau compteur SQLite restent séparés. Voir la [procédure détaillée](update-and-rollback.md).

Conserve `VOICE_PERSONA.md` et `voice-persona.sqlite3` dans le dossier `talk-desktop-private` de leur profil. Ne les copie pas d’un agent à un autre. Avant un retour à la version 0.3.1a, vérifie les autorisations du profil : cette version n’utilise pas la fiche et peut transmettre les sections brutes à OpenAI.

Pour désinstaller, raccroche, désactive le plugin dans Desktop et sauvegarde les fichiers personnalisés. Lance `hermes plugins remove talk-desktop` dans chaque profil qui contient le plugin. Redémarre le backend et recharge les plugins Desktop. Supprime uniquement la copie Desktop que tu aurais installée à la main. Le retrait du code ne désinstalle ni Hermes ni Codex et ne supprime pas les préférences externes.

## Code et tests

[desktop/plugin.js](../desktop/plugin.js) gère les commandes, le son WebRTC et les tâches. [dashboard/plugin_api.py](../dashboard/plugin_api.py) contrôle le profil et l’ouverture de session. [dashboard/live](../dashboard/live) dialogue avec `codex app-server`, qui lance le fil puis la session vocale. Le client attend la connexion et la confirmation de la passerelle avant de transmettre une tâche à la discussion d’origine avec `prompt.submit`.

Desktop charge le JavaScript sans compilation préalable. Sur une copie Git propre, utilise Python 3.12, Node.js 26.1.0 et Git compatible avec `--no-lazy-fetch`. Exécute les [commandes de vérification](build.md#run-the-distribution-checks) sous Bash ou Git Bash. Elles compilent le Python, vérifient le JavaScript et les huit catalogues, puis construisent et comparent deux ZIP. Elles ne testent aucun appel réel. Pour un ZIP seul, depuis la racine du dépôt, choisis un nom de sortie libre :

```sh
python tools/package_plugin.py --revision "$(git rev-parse HEAD)" --output plugin.zip
```

Le script lit les fichiers du commit, pas les modifications locales. Pour modifier la traduction, édite `locales/fr.json` sans changer les paramètres, puis lance `python tools/embed_desktop_locales.py --write` et `python tools/embed_desktop_locales.py --check`.

## Licence et contributions

Ce projet indépendant reprend [Hermes Live Voice de Synero](https://github.com/Synero/hermes-live-voice) sous [licence MIT](../LICENSE) et inclut du code de [TheSmokeDev/hermes-talk](https://github.com/TheSmokeDev/hermes-talk). Voir les [crédits](../CONTRIBUTORS.md) et les [mentions légales](../NOTICE.md). Il n’est affilié ni à Synero, ni à Nous Research, ni à OpenAI.

Pour proposer une correction, une traduction ou signaler un problème, suis le [guide de contribution](../CONTRIBUTING.md). Retire les données personnelles et ne publie pas de journaux privés. [Signale les failles en privé](../SECURITY.md).
