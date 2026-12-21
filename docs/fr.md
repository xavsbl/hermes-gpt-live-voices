# GPT Live Voice : démarrage rapide

Discuter en duplex avec un agent dans Hermes Desktop, interrompre sa réponse et suivre la transcription. Par défaut, les tâches demandées à la voix sont confiées au chat Hermes actif, qui conserve son modèle et ses outils. GPT-Live 1.1 passe par le Codex officiel et un abonnement ChatGPT, sans clé API OpenAI payante.

## Installer

1. Utilise Hermes Agent officiel 1.0.0 ou ultérieur et [Hermes Desktop](https://hermesagent.com/#downloads). Connecte le profil Hermes au fournisseur `openai-codex`. Sur la machine qui héberge le backend, connecte aussi le CLI Codex avec `codex login` : ce sont deux connexions distinctes.
2. Dans [GitHub Releases](https://github.com/xavsbl/hermes-gpt-live-voices/releases), télécharge le fichier `talk-desktop-*.zip`, pas l'archive de sources générée par GitHub. Compare son SHA-256 à celui indiqué dans la release.
3. Extrais le ZIP dans un nouveau dossier `<HERMES_HOME>/plugins/talk-desktop`. Le fichier `plugin.yaml` doit se trouver à la racine du dossier. L'identifiant `talk-desktop` est conservé. N'installe pas ce ZIP par-dessus le plugin de Synero, qui utilise le même identifiant.
4. Lance `hermes plugins doctor talk-desktop --ci`, puis `hermes plugins enable talk-desktop` dans le profil qui servira le plugin. Active aussi le plugin dans les profils supplémentaires qui en ont besoin. Redémarre le backend qui sert Desktop et utilise une passerelle qui publie le profil à appeler.
5. Dans **Hermes Market > Plugins**, active **GPT Live Voice**. Si le plugin n'apparaît pas encore, lance **Reload desktop plugins**. Le bouton micro s'affiche dans la zone de saisie du chat.

Si Desktop tourne sur une autre machine, installe le ZIP côté serveur et copie son fichier `desktop/plugin.js` côté Desktop, dans `<HERMES_HOME>/desktop-plugins/talk-desktop/plugin.js`. Recharge ensuite les plugins de Desktop.

Clique sur le bouton micro pour appeler. Le plugin n'écoute pas en arrière-plan, ne détecte pas de mot-clé et n'active pas le micro automatiquement.

## Reprendre une discussion

Le micro démarre sans lire l’historique. La fiche de l’agent reste distincte des extraits de conversation. La [transcription](model-context-language.md) indique si le plugin a transmis cette fiche, pas si le modèle a suivi ses consignes.

Ouvre la bulle près du micro quand la discussion est au repos. **Choisir les échanges** permet de vérifier les messages cochés avant de les partager avec OpenAI pour un seul appel. **Reprise automatique** envoie jusqu’à trois échanges récents, parfois abrégés, à chaque clic sur le micro dans cette discussion et cette fenêtre. Elle est désactivée par défaut. Le texte des échanges vocaux terminés sans délégation peut rester en mémoire jusqu’à 15 minutes. Désactive la reprise pour l’effacer. **Appel sans historique** ignore la reprise pour un appel. Le filtre ne détecte pas tous les secrets.

La reprise nécessite Codex `0.173.0`, `gpt-live-1.1-codex`, la délégation côté client et une passerelle qui peut vérifier la discussion et lire `session.transcript`. Elle n’autorise pas l’exécution des anciennes demandes. Si la voix reformule une nouvelle demande, **Vérifier la demande** te laisse relire et confirmer la transcription avant de l’envoyer. **Raccrocher** annule aussi un appel en cours de connexion.

Dans **Utilisation**, clique sur **Actualiser l’utilisation**. Le compteur estime le temps de chaque appel à partir de la durée audio ou, si elle manque ou vaut zéro, de la durée de connexion. Il repart à zéro par profil en 0.3.1. L’ancien relevé reste sur disque pour un retour arrière. Le quota du compte Codex est distinct.

## Choisir une voix

Ouvre les réglages Live Voice pour choisir le profil, le micro, la sortie audio et la voix. Le choix explicite d'une voix et la préécoute exigent le **Codex officiel `0.173.0`**. Place-le dans [l'emplacement dédié](voices.md#codex-version) si tu veux conserver ton Codex habituel. Le choix par défaut n'envoie pas de voix explicite au fournisseur.

**Listen** préécoute la voix sélectionnée sans ouvrir le micro et sans enregistrer le choix. La préécoute requiert [une connexion Codex séparée](voices.md#preview) et peut être décomptée du quota vocal ChatGPT. La langue de l'interface ne change pas la voix ni la langue de la conversation.

Pour revenir en arrière ou désinstaller le plugin, suis le [guide de mise à jour et de retour arrière](update-and-rollback.md). Hermes GPT Live Voices reprend le projet [Hermes Live Voice de Synero](https://github.com/Synero/hermes-live-voice), sous [licence MIT](../LICENSE).

Les retours d'expérience, rapports de bugs, suggestions et corrections de traduction sont les bienvenus. Le [guide de contribution](../CONTRIBUTING.md) explique comment ouvrir une issue ou proposer une modification.
