// talk-desktop — Live Voice v21. Motor por defecto: GPT-Live (Codex con suscripción) con
// fallback/alternativa Hermes (gpt-realtime-2.1). Sin ventana flotante: botón + popover del botón.
// v21: follow-window del bot, delegación endurecida, test de micrófono, transcripción en burbujas iMessage.
// Config: gear junto al mic → Popover NATIVO del desktop (portal propio, sin clipping) con Selects nativos.
// Onda: barras reactivas al espectro WebAudio real + fallback a levels de WebRTC getStats — nunca random.
// En vivo: círculo navy, aro azul suave; hover → rojo (colgar). Cargando: anillo azul girando.
// Transcript en vivo (canal oai-events), tools de voz (relay /tool), uso Codex en la config.
// Sonidos chime al conectar/colgar. Widget flotante + pane con el mismo formulario.
// IMPORTS PERMITIDOS: 'react', 'react/jsx-runtime', '@hermes/plugin-sdk' (nada más).
import { jsx, jsxs } from 'react/jsx-runtime'
import { useState, useEffect, useRef } from 'react'
import * as sdk from '@hermes/plugin-sdk'

const {
  Popover, PopoverContent, PopoverTrigger,
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  host, Switch, Button
} = sdk

const KEY_VOICE = 'voice.v3'
const KEY_VOICES = 'voices.v1'
const KEY_VOICE_MIGRATED = 'codexVoiceMigrated.v1'
const KEY_PROFILE = 'lastProfile.v3'
const KEY_MIC = 'mic.v3'
const KEY_OUT = 'out.v3'
const KEY_CHAT = 'chatwork.v1'
const KEY_ENGINE = 'engine.v1'
const KEY_UI_LOCALE = 'uiLocale.v1'
const UI_LOCALE_NAMES = {
  en: 'English', fr: 'Français', de: 'Deutsch', it: 'Italiano', es: 'Español',
  'zh-Hans': '简体中文', ja: '日本語', ru: 'Русский',
}
const useHostUiLocale = typeof sdk.useI18n === 'function' ? sdk.useI18n : () => null
const VOICES = ['marin', 'cedar', 'alloy', 'echo', 'shimmer', 'verse', 'sage', 'ballad']
// Decorative labels only. The gateway determines which Codex IDs are offered.
const V3_MULTILINGUAL_LABELS = new Set(['cove', 'juniper', 'maple', 'spruce', 'ember', 'vale', 'breeze', 'arbor', 'sol'])
const V3_REGIONAL_LABELS = new Map(Object.entries({
  arrullo: ['Arrullo', 'Español (México)'], aube: ['Aube', 'Français'], bubbie: ['Bubbie', 'English'],
  haetsal: ['Haetsal', '한국어'], hanul: ['Hanul', '한국어'], himari: ['Himari', '日本語'],
  leher: ['Leher', 'हिन्दी'], miko: ['Miko', 'Deutsch'], neer: ['Neer', 'हिन्दी'],
  rindo: ['Rindo', '日本語'], rio: ['Rio', 'Português (Brasil)'],
  rivage: ['Rivage', 'Français'], sonna: ['Sonna', 'Deutsch'],
  tinta: ['Tinta', 'Español (México)'], viola: ['Viola', 'Português (Brasil)']
}))
const voiceOptionLabel = voice => {
  const details = V3_REGIONAL_LABELS.get(voice)
  if (details) return details[0]
  return VOICES.includes(voice) || V3_MULTILINGUAL_LABELS.has(voice) ? voice.charAt(0).toUpperCase() + voice.slice(1) : voice
}
const voiceGroupsFor = (engine, items = [], locale = LANGUAGE) => {
  if (engine !== 'codex') return [{ label: 'Hermes', voices: VOICES.map(id => ({ id, label: voiceOptionLabel(id) })).sort((a, b) => a.label.localeCompare(b.label, 'en')) }]
  const groups = new Map()
  const seen = new Set()
  for (const item of items) {
    const id = item?.id
    if (typeof id !== 'string' || !id || seen.has(id)) continue
    seen.add(id)
    const language = V3_REGIONAL_LABELS.get(id)?.[1] ?? (V3_MULTILINGUAL_LABELS.has(id) ? 'Standard voices (multilingual)' : null)
    if (!groups.has(language)) groups.set(language, [])
    groups.get(language).push({ id, label: language ? voiceOptionLabel(id) : id, sessionSelectable: item.sessionSelectable })
  }
  const activeLanguage = ({ de: 'Deutsch', es: 'Español (México)', en: 'English' })[LANGUAGE]
  const labels = [...groups.keys()].sort((a, b) => {
    if (a === activeLanguage) return -1
    if (b === activeLanguage) return 1
    if (a === null) return 1
    if (b === null) return -1
    return a.localeCompare(b, 'en')
  })
  return labels.map(label => ({
    label: label === 'Standard voices (multilingual)' ? uiMessage(locale, 'catalog.multilingual') : label,
    voices: groups.get(label).sort((a, b) => a.label.localeCompare(b.label, 'en'))
  }))
}
const voiceLanguageHint = (locale = LANGUAGE) => uiMessage(locale, 'catalog.regionalHint')
const effVoiceFor = (engine, stored) => {
  const v = String(stored || '')
  if (engine === 'codex') return v
  return VOICES.indexOf(v) >= 0 ? v : 'marin'
}
const SENTINEL_DEFAULT = '__default'
const SENTINEL_HOST = '__host'

// BEGIN GENERATED UI LOCALES
const UI_LOCALES = {
  "de": {
    "audio.devicesHelp": "Gerätenamen erscheinen, sobald du den Mikrofonzugriff erlaubst.",
    "audio.microphone": "Mikrofon",
    "audio.microphoneNumber": "Mikrofon {number}",
    "audio.notFound": "Das ausgewählte Mikrofon ist nicht verfügbar.",
    "audio.output": "Audioausgabe",
    "audio.outputNumber": "Ausgabe {number}",
    "audio.outputUnavailable": "Die gewählte Audioausgabe ist nicht verfügbar. Der Standardlautsprecher wurde nicht verwendet.",
    "audio.permissionDenied": "Der Mikrofonzugriff wurde verweigert.",
    "audio.playbackFailed": "Der Anrufton konnte nicht wiedergegeben werden.",
    "audio.speak": "Sprich und beobachte den Pegel. Bleibt er unverändert, erkennt das Mikrofon keinen Ton.",
    "audio.stop": "Stoppen",
    "audio.systemDefault": "Systemstandard",
    "audio.test": "Testen",
    "audio.unavailable": "Das Mikrofon konnte nicht geöffnet werden.",
    "audio.waiting": "Warte auf Mikrofonzugriff …",
    "call.agentUnavailable": "Der gewählte Agent unterstützt keine Sprachanrufe.",
    "call.backendMissing": "Das Live-Voice-Backend fehlt. Aktiviere talk-desktop in Hermes und starte das Gateway neu.",
    "call.closed": "Anruf beendet",
    "call.configure": "Live Voice konfigurieren",
    "call.connected": "Verbunden",
    "call.connecting": "Verbindung wird hergestellt …",
    "call.conversation": "Gespräch",
    "call.disconnected": "Verbindung getrennt",
    "call.effectiveUnknown": "Tatsächlich verwendete Stimme: unbekannt",
    "call.error": "Fehler",
    "call.expired": "Das Zeitlimit für den Anrufaufbau ist abgelaufen.",
    "call.failed": "Anruf fehlgeschlagen",
    "call.gatewayLost": "Das ursprüngliche Sprach-Gateway ist nicht verfügbar.",
    "call.hangUp": "Auflegen",
    "call.hide": "Ausblenden ▴",
    "call.interrupted": "Unterbrochen. Ich höre zu.",
    "call.listening": "Hört zu",
    "call.live": "Live",
    "call.micFallback": "Das gewählte Mikrofon konnte nicht geöffnet werden. Das Standardmikrofon wird verwendet.",
    "call.micMuted": "Mikrofon stummgeschaltet",
    "call.micOn": "Mikrofon eingeschaltet",
    "call.mute": "Mikrofon stummschalten",
    "call.newMessages": "↓ Neue Nachrichten",
    "call.noAnswer": "Codex hat keine WebRTC-Antwort gesendet.",
    "call.noHandoff": "Diese Codex-Version kann keine Aufgaben an deinen Chat delegieren.",
    "call.noOpeningAck": "Das Gateway hat den Anrufaufbau nicht bestätigt.",
    "call.noTranscript": "Das Transkript erscheint, sobald jemand spricht.",
    "call.noVoiceAck": "Das Gateway hat die angeforderte Stimmen-ID nicht bestätigt.",
    "call.open": "Ein Sprachanruf läuft bereits.",
    "call.quota": "ChatGPT-Sprachlimit erreicht. Der Sprachdienst wurde nicht gewechselt.",
    "call.reportedModel": "Vom Dienst gemeldetes Modell: {model}",
    "call.requestedModel": "Angefordertes Modell: {model}",
    "call.requestedVoice": "Angeforderte Stimmen-ID: {voice}",
    "call.showAll": "Alles anzeigen ▾",
    "call.speaking": "Spricht",
    "call.start": "Live Voice starten",
    "call.transcript": "Live-Transkript",
    "call.unmute": "Mikrofon einschalten",
    "call.you": "Du",
    "catalog.denied": "Der Katalogabruf wurde abgelehnt (401). Prüfe die Verbindung.",
    "catalog.empty": "Es wurden keine Stimmen zurückgegeben.",
    "catalog.expired": "Der Cache für Sprachfunktionen ist abgelaufen.",
    "catalog.expiresAt": "Läuft ab am:",
    "catalog.loadFailed": "Sprachfunktionen konnten nicht geladen werden.",
    "catalog.loading": "Sprachfunktionen werden geladen …",
    "catalog.missingRoute": "Dieses Gateway stellt keinen Endpunkt für Sprachfunktionen bereit.",
    "catalog.modelNotExposed": "Modelldaten werden nicht bereitgestellt.",
    "catalog.multilingual": "Standardstimmen (mehrsprachig)",
    "catalog.notExposed": "Stimmdaten werden nicht bereitgestellt.",
    "catalog.observedAt": "Erfasst am:",
    "catalog.paginationIncomplete": "Die Modellliste wurde nicht vollständig abgerufen.",
    "catalog.paginationUnknown": "Der Status der seitenweisen Modellabfrage ist unbekannt.",
    "catalog.paginationUnsupported": "Die Modellliste unterstützt keine seitenweise Abfrage.",
    "catalog.regionalHint": "Die Sprachangabe beschreibt die regionale Ausrichtung der Stimme, nicht ihre einzige unterstützte Sprache.",
    "catalog.requestedModel": "Konfiguriertes Modell: {model} · nicht vom Anbieter bestätigt",
    "catalog.unavailable": "Der Stimmenkatalog ist nicht verfügbar.",
    "catalog.unsupported": "Diese Laufzeit unterstützt die Stimmensuche nicht.",
    "catalog.voiceUnknown": "{voice} · Unterstützung für einzelne Anrufe unbekannt",
    "catalog.voiceUnsupported": "{voice} · für einzelne Anrufe nicht auswählbar",
    "handoff.codeOmitted": "(Codeblock ausgelassen)",
    "handoff.disabled": "Aufgaben sind deaktiviert. Aktiviere „Im Chat arbeiten“.",
    "handoff.failed": "Die Aufgabe konnte im Chat nicht abgeschlossen werden.",
    "handoff.noChat": "Öffne den Chat des Agenten und starte den Anruf neu, um Aufgaben zu delegieren.",
    "handoff.noText": "Der Agent hat ohne sichtbare Antwort abgeschlossen.",
    "handoff.queued": "In Warteschlange: {request}",
    "handoff.request": "Auftrag: {request}",
    "handoff.result": "Ergebnis: {result}",
    "handoff.resuming": "Aufgabe wird fortgesetzt: {request}",
    "handoff.sendFailed": "Die Anfrage konnte nicht an den Chat gesendet werden.",
    "handoff.server": "Der Server-Agent bearbeitet die Aufgabe.",
    "handoff.smallTalk": "Keine Aufgabe. Die Stimme antwortet direkt.",
    "handoff.stale": "Die Aufgabe in der Warteschlange ist abgelaufen und wurde nicht ausgeführt.",
    "handoff.streaming": "Die Antwort des Agenten wird an die Stimme übertragen.",
    "handoff.toolFailed": "Das Tool {tool} ist fehlgeschlagen.",
    "handoff.unverified": "Die Anfrage wurde gesendet, das Ergebnis konnte nicht bestätigt werden.",
    "handoff.working": "Aufgabe wird im Chat bearbeitet …",
    "help.about": "Infos zu: {topic}",
    "preferences.busy": "Auf diesem Gateway läuft bereits ein Codex-Live-Anruf.",
    "preferences.cancel": "Abbrechen",
    "preferences.confirmImport": "Import bestätigen",
    "preferences.conflict": "Die Stimmeneinstellung wurde in einem anderen Fenster geändert. Der Vorgang wurde nicht wiederholt.",
    "preferences.default": "ChatGPT-Standardstimme",
    "preferences.denied": "Das Gateway hat den Zugriff auf die Stimmeneinstellungen verweigert.",
    "preferences.import": "Frühere Stimme importieren …",
    "preferences.importPending": "Der vorherige Import konnte nicht bestätigt werden. Prüfe den ursprünglichen Agenten oder speichere eine Stimme manuell.",
    "preferences.importTarget": "Nur für diesen Agenten importieren: {agent} — {voice} ({source})",
    "preferences.importUnavailable": "Diese frühere Stimme kann für diesen Agenten nicht mehr importiert werden.",
    "preferences.legacyUnavailable": "Die frühere Stimme ist in diesem Katalog nicht auswählbar.",
    "preferences.loading": "Stimmeneinstellung wird geladen …",
    "preferences.missingRoute": "Dieses Gateway stellt keinen Endpunkt für Stimmeneinstellungen bereit.",
    "preferences.noLegacy": "Keine frühere Codex-Stimme zum Importieren.",
    "preferences.notCatalogued": "{voice} · nicht im aktuellen Katalog",
    "preferences.notLoaded": "Stimmeneinstellung nicht geladen",
    "preferences.ownerChanged": "Die Identität des Gateways oder des Agenten hat sich geändert. Der Vorgang wurde nicht wiederholt.",
    "preferences.readFailed": "Die Stimmeneinstellungen konnten nicht gelesen werden.",
    "preferences.refresh": "Sprachfunktionen neu abrufen",
    "preferences.reload": "Stimmeneinstellung neu laden",
    "preferences.reset": "Stimmeneinstellung für diesen Agenten zurücksetzen",
    "preferences.runtimeUnsupported": "Diese Laufzeit unterstützt keine Stimmauswahl pro Anruf.",
    "preferences.save": "Speichern",
    "preferences.stored": "Gespeicherte Stimme: {voice}",
    "preferences.temporary": "Die Stimmwahl für Hermes gilt nur vorübergehend und wird nicht gespeichert.",
    "preferences.unavailable": "Stimmeneinstellungen sind auf diesem Gateway nicht verfügbar.",
    "preferences.unsupported": "Dieses Gateway unterstützt den Agenten oder die gewählte Stimme nicht.",
    "preferences.writeFailed": "Die Änderung der Stimmeneinstellung konnte nicht bestätigt werden.",
    "preview.listen": "Anhören",
    "preview.quota": "Startet eine kurze ChatGPT-Sprachsitzung, die auf dein Sprachlimit angerechnet werden kann.",
    "preview.quotaShort": "Kann Sprachlimit belasten",
    "preview.stop": "Hörprobe stoppen",
    "preview.unavailable": "Für diese Stimme ist keine Hörprobe verfügbar.",
    "session.active": "Aktiv",
    "session.apiKey": "API-Schlüssel",
    "session.codexMissing": "Codex CLI wurde auf dem Gateway nicht gefunden.",
    "session.copy": "Kopieren",
    "session.copyCode": "Code kopieren",
    "session.copyLink": "Link kopieren",
    "session.enterCode": "2. Code eingeben",
    "session.failed": "Anmeldung fehlgeschlagen.",
    "session.help": "Live Voice verwendet ChatGPT über Codex OAuth. Melde dich über den angezeigten Link mit dem Gerätecode an. Zum Abmelden nutze die Anbietereinstellungen in Hermes Desktop oder führe {command} aus.",
    "session.info": "Infos zur Anmeldung",
    "session.none": "Nicht angemeldet",
    "session.openLink": "1. Link öffnen",
    "session.pending": "Bestätigung steht aus …",
    "session.renew": "Codex erneuert die Sitzung",
    "session.restart": "Anmeldung neu starten",
    "session.signIn": "Anmelden",
    "session.signOut": "Abmelden",
    "session.signedIn": "Angemeldet",
    "session.timeout": "Der Anmeldecode ist vor der Bestätigung abgelaufen.",
    "session.title": "Sitzung",
    "settings.activeAgent": "Folgt dem aktiven Fenster: {agent}",
    "settings.agent": "Agent",
    "settings.audio": "Audio",
    "settings.autoAgent": "Automatisch (aktuelles Fenster)",
    "settings.codexEngine": "Verwendet dein ChatGPT-Abo über Codex.",
    "settings.engine": "Sprachmodul",
    "settings.fixedAgent": "Fester Agent: {agent}",
    "settings.hostAgent": "Hauptagent",
    "settings.legacyEngine": "Vorheriger Sprachdienst.",
    "settings.noHost": "Kein Gateway",
    "settings.pinnedUnavailable": "Der angeheftete Agent wird nicht für Sprachanrufe angeboten.",
    "settings.uiLocale": "Anzeigesprache",
    "settings.uiLocaleAuto": "Wie in Desktop",
    "settings.uiLocaleHelp": "Gilt für übersetzte Live-Voice-Bedienelemente und Wiedergabemeldungen. Gesprochene Sprache und Stimme bleiben unverändert.",
    "settings.unverifiedAgent": "Der Agent des aktiven Fensters konnte nicht bestätigt werden.",
    "settings.voice": "Stimme",
    "settings.workHelp": "Aufgaben verwenden die Werkzeuge und das Modell des geöffneten Chats. Die Stimme führt selbst keine Aufgaben aus.",
    "settings.workInChat": "Im Chat arbeiten",
    "usage.day": "24 Std.: {minutes} Min.",
    "usage.measured": "Die Nutzung wird am Ende jedes Anrufs erfasst.",
    "usage.nearLimit": "Limit fast erreicht",
    "usage.refresh": "Nutzung aktualisieren",
    "usage.reset": "Zurücksetzung: {time}",
    "usage.rolling": "Live Voice (letzte 5 Stunden)",
    "usage.title": "Nutzung",
    "usage.used": "Verbraucht: {percent}",
    "usage.week": "7 Tage: {minutes} Min. · Anrufe: {calls}",
    "usage.weekly": "Wöchentlich"
  },
  "en": {
    "audio.devicesHelp": "Device names appear after you allow microphone access.",
    "audio.microphone": "Microphone",
    "audio.microphoneNumber": "Microphone {number}",
    "audio.notFound": "The selected microphone is not available.",
    "audio.output": "Audio output",
    "audio.outputNumber": "Output {number}",
    "audio.outputUnavailable": "The selected audio output is unavailable. The default speaker was not used.",
    "audio.permissionDenied": "Microphone access was denied.",
    "audio.playbackFailed": "Could not play call audio.",
    "audio.speak": "Speak and watch the meter. If it stays flat, the microphone is not detecting sound.",
    "audio.stop": "Stop",
    "audio.systemDefault": "System default",
    "audio.test": "Test",
    "audio.unavailable": "Could not open the microphone.",
    "audio.waiting": "Waiting for microphone access…",
    "call.agentUnavailable": "The selected agent is not eligible for voice.",
    "call.backendMissing": "The Live Voice backend is missing. Enable talk-desktop in Hermes and restart the gateway.",
    "call.closed": "Call ended",
    "call.configure": "Configure Live Voice",
    "call.connected": "Connected",
    "call.connecting": "Connecting…",
    "call.conversation": "Conversation",
    "call.disconnected": "Disconnected",
    "call.effectiveUnknown": "Effective voice: unknown",
    "call.error": "Error",
    "call.expired": "The voice opening expired.",
    "call.failed": "Call failed",
    "call.gatewayLost": "The original voice gateway is unavailable.",
    "call.hangUp": "Hang up",
    "call.hide": "Hide ▴",
    "call.interrupted": "Interrupted. Listening now.",
    "call.listening": "Listening",
    "call.live": "Live",
    "call.micFallback": "The selected microphone could not be opened. Using the system default.",
    "call.micMuted": "Microphone muted",
    "call.micOn": "Microphone on",
    "call.mute": "Mute microphone",
    "call.newMessages": "↓ New messages",
    "call.noAnswer": "Codex did not send a WebRTC answer.",
    "call.noHandoff": "This version of Codex does not support handing tasks off to your chat.",
    "call.noOpeningAck": "The gateway did not confirm the voice opening.",
    "call.noTranscript": "The transcript appears when someone speaks.",
    "call.noVoiceAck": "The gateway did not confirm the requested voice ID.",
    "call.open": "A voice call is already open.",
    "call.quota": "ChatGPT voice limit reached. No engine was switched.",
    "call.reportedModel": "Model reported by the service: {model}",
    "call.requestedModel": "Requested model: {model}",
    "call.requestedVoice": "Requested voice ID: {voice}",
    "call.showAll": "Show all ▾",
    "call.speaking": "Speaking",
    "call.start": "Start Live Voice",
    "call.transcript": "Live transcript",
    "call.unmute": "Unmute microphone",
    "call.you": "You",
    "catalog.denied": "The catalogue probe was refused (401). Check the connection.",
    "catalog.empty": "No voices were returned.",
    "catalog.expired": "Capabilities cache expired.",
    "catalog.expiresAt": "Expires at:",
    "catalog.loadFailed": "Could not load voice capabilities.",
    "catalog.loading": "Loading voice capabilities…",
    "catalog.missingRoute": "Capabilities endpoint is not available on this gateway.",
    "catalog.modelNotExposed": "Model metadata is not exposed.",
    "catalog.multilingual": "Standard voices (multilingual)",
    "catalog.notExposed": "Voice metadata is not exposed.",
    "catalog.observedAt": "Observed at:",
    "catalog.paginationIncomplete": "Model pagination is incomplete.",
    "catalog.paginationUnknown": "Model pagination is unknown.",
    "catalog.paginationUnsupported": "Model pagination is not supported.",
    "catalog.regionalHint": "The language label describes the voice’s regional focus, not its only supported language.",
    "catalog.requestedModel": "Configured model: {model} · not confirmed by the provider",
    "catalog.unavailable": "Voice catalogue is unavailable.",
    "catalog.unsupported": "Voice discovery method is not supported.",
    "catalog.voiceUnknown": "{voice} · session support unknown",
    "catalog.voiceUnsupported": "{voice} · not selectable for a session",
    "handoff.codeOmitted": "(code block omitted)",
    "handoff.disabled": "Tasks are off. Enable “Work in the chat”.",
    "handoff.failed": "The task could not be completed in the chat.",
    "handoff.noChat": "Open the agent’s chat and restart the call to delegate tasks.",
    "handoff.noText": "The agent finished without a visible response.",
    "handoff.queued": "Queued: {request}",
    "handoff.request": "Delegation: {request}",
    "handoff.result": "Result: {result}",
    "handoff.resuming": "Resuming queued task: {request}",
    "handoff.sendFailed": "Could not send the request to the chat.",
    "handoff.server": "The server agent is working on the task.",
    "handoff.smallTalk": "No task to run. The voice will reply.",
    "handoff.stale": "The queued task expired and was not run.",
    "handoff.streaming": "The agent’s response is being sent to the voice.",
    "handoff.toolFailed": "The tool {tool} failed.",
    "handoff.unverified": "The request was sent, but the result could not be verified.",
    "handoff.working": "Working in the chat…",
    "help.about": "About {topic}",
    "preferences.busy": "This gateway already has an active Codex Live call.",
    "preferences.cancel": "Cancel",
    "preferences.confirmImport": "Confirm import",
    "preferences.conflict": "Voice preference changed in another window. The operation was not retried.",
    "preferences.default": "ChatGPT default",
    "preferences.denied": "The gateway refused access to voice preferences.",
    "preferences.import": "Import legacy voice…",
    "preferences.importPending": "Previous import could not be confirmed. Check the original agent or save a voice manually.",
    "preferences.importTarget": "Import only for this agent: {agent} — {voice} ({source})",
    "preferences.importUnavailable": "This legacy voice can no longer be imported for this agent.",
    "preferences.legacyUnavailable": "The legacy voice is not selectable in this catalogue.",
    "preferences.loading": "Loading voice preference…",
    "preferences.missingRoute": "Preferences endpoint is not available on this gateway.",
    "preferences.noLegacy": "No legacy Codex voice to import.",
    "preferences.notCatalogued": "{voice} · not in the current catalogue",
    "preferences.notLoaded": "Preference not loaded",
    "preferences.ownerChanged": "The gateway or agent identity changed. The operation was not retried.",
    "preferences.readFailed": "Could not read voice preferences.",
    "preferences.refresh": "Refresh voice capabilities",
    "preferences.reload": "Reload preference",
    "preferences.reset": "Reset voice for this agent",
    "preferences.runtimeUnsupported": "This runtime does not support selecting a voice per call.",
    "preferences.save": "Save",
    "preferences.stored": "Stored voice choice: {voice}",
    "preferences.temporary": "Temporary Hermes voice choice; not saved.",
    "preferences.unavailable": "Voice preferences are unavailable on this gateway.",
    "preferences.unsupported": "The agent or voice selection is not supported on this gateway.",
    "preferences.writeFailed": "Could not confirm the voice preference change.",
    "preview.listen": "Listen",
    "preview.quota": "Uses a short ChatGPT voice session. It may count toward your voice quota.",
    "preview.quotaShort": "May use voice quota",
    "preview.stop": "Stop preview",
    "preview.unavailable": "Preview is unavailable for this voice.",
    "session.active": "Active",
    "session.apiKey": "API key",
    "session.codexMissing": "Codex CLI was not found on the gateway.",
    "session.copy": "Copy",
    "session.copyCode": "Copy code",
    "session.copyLink": "Copy link",
    "session.enterCode": "2. Enter the code",
    "session.failed": "Sign-in failed.",
    "session.help": "Live Voice uses ChatGPT via Codex OAuth. Sign in with the link and device code shown here. To sign out, use Hermes Desktop’s Providers settings or run {command}.",
    "session.info": "About sign-in",
    "session.none": "Not signed in",
    "session.openLink": "1. Open the link",
    "session.pending": "Waiting for approval…",
    "session.renew": "Codex will renew the session",
    "session.restart": "Restart sign-in",
    "session.signIn": "Sign in",
    "session.signOut": "Sign out",
    "session.signedIn": "Signed in",
    "session.timeout": "The sign-in code expired before approval.",
    "session.title": "Session",
    "settings.activeAgent": "Follows the active window: {agent}",
    "settings.agent": "Agent",
    "settings.audio": "Audio",
    "settings.autoAgent": "Auto (current window)",
    "settings.codexEngine": "Uses your ChatGPT subscription via Codex.",
    "settings.engine": "Voice engine",
    "settings.fixedAgent": "Fixed agent: {agent}",
    "settings.hostAgent": "Main agent",
    "settings.legacyEngine": "Previous voice engine.",
    "settings.noHost": "No gateway",
    "settings.pinnedUnavailable": "The pinned agent is not listed for voice calls.",
    "settings.uiLocale": "Interface language",
    "settings.uiLocaleAuto": "Follow Desktop",
    "settings.uiLocaleHelp": "Applies to translated Live Voice controls and playback messages. Does not change the spoken language or voice.",
    "settings.unverifiedAgent": "Could not verify the current window’s agent.",
    "settings.voice": "Voice",
    "settings.workHelp": "Tasks use the open chat’s tools and model. The voice does not run tasks itself.",
    "settings.workInChat": "Work in the chat",
    "usage.day": "24 hours: {minutes} min",
    "usage.measured": "Usage recorded when each call ends.",
    "usage.nearLimit": "Near the limit",
    "usage.refresh": "Refresh usage",
    "usage.reset": "Resets: {time}",
    "usage.rolling": "Live Voice (last 5 hours)",
    "usage.title": "Usage",
    "usage.used": "Used: {percent}",
    "usage.week": "7 days: {minutes} min · Calls: {calls}",
    "usage.weekly": "Weekly"
  },
  "es": {
    "audio.devicesHelp": "Los nombres de los dispositivos aparecen al permitir el acceso al micrófono.",
    "audio.microphone": "Micrófono",
    "audio.microphoneNumber": "Micrófono {number}",
    "audio.notFound": "El micrófono seleccionado no está disponible.",
    "audio.output": "Salida de audio",
    "audio.outputNumber": "Salida {number}",
    "audio.outputUnavailable": "La salida de audio seleccionada no está disponible. No se usó el altavoz predeterminado.",
    "audio.permissionDenied": "Se denegó el acceso al micrófono.",
    "audio.playbackFailed": "No se pudo reproducir el audio de la llamada.",
    "audio.speak": "Habla y observa el nivel. Si no cambia, el micrófono no detecta sonido.",
    "audio.stop": "Detener",
    "audio.systemDefault": "Predeterminado del sistema",
    "audio.test": "Probar",
    "audio.unavailable": "No se pudo abrir el micrófono.",
    "audio.waiting": "Esperando permiso para usar el micrófono…",
    "call.agentUnavailable": "El agente seleccionado no está disponible para llamadas.",
    "call.backendMissing": "Falta el backend de Live Voice. Activa talk-desktop en Hermes y reinicia la pasarela.",
    "call.closed": "Llamada finalizada",
    "call.configure": "Configurar Live Voice",
    "call.connected": "Conectado",
    "call.connecting": "Conectando…",
    "call.conversation": "Conversación",
    "call.disconnected": "Desconectado",
    "call.effectiveUnknown": "Voz efectiva: desconocida",
    "call.error": "Error",
    "call.expired": "Venció el plazo para iniciar la llamada.",
    "call.failed": "Falló la llamada",
    "call.gatewayLost": "La pasarela de voz original no está disponible.",
    "call.hangUp": "Colgar",
    "call.hide": "Ocultar ▴",
    "call.interrupted": "Interrumpido. Te escucho.",
    "call.listening": "Escuchando",
    "call.live": "En directo",
    "call.micFallback": "No se pudo abrir el micrófono seleccionado. Se usa el predeterminado.",
    "call.micMuted": "Micrófono silenciado",
    "call.micOn": "Micrófono activado",
    "call.mute": "Silenciar micrófono",
    "call.newMessages": "↓ Mensajes nuevos",
    "call.noAnswer": "Codex no envió una respuesta WebRTC.",
    "call.noHandoff": "Esta versión de Codex no puede delegar tareas a tu chat.",
    "call.noOpeningAck": "La pasarela no confirmó el inicio de la llamada.",
    "call.noTranscript": "La transcripción aparece cuando alguien habla.",
    "call.noVoiceAck": "La pasarela no confirmó el ID de voz solicitado.",
    "call.open": "Ya hay una llamada de voz en curso.",
    "call.quota": "Se alcanzó el límite de voz de ChatGPT. No se cambió de motor.",
    "call.reportedModel": "Modelo indicado por el servicio: {model}",
    "call.requestedModel": "Modelo solicitado: {model}",
    "call.requestedVoice": "ID de voz solicitado: {voice}",
    "call.showAll": "Mostrar todo ▾",
    "call.speaking": "Hablando",
    "call.start": "Iniciar Live Voice",
    "call.transcript": "Transcripción en directo",
    "call.unmute": "Activar micrófono",
    "call.you": "Tú",
    "catalog.denied": "Se rechazó la consulta del catálogo (401). Comprueba la conexión.",
    "catalog.empty": "El catálogo no devolvió ninguna voz.",
    "catalog.expired": "La caché de capacidades ha caducado.",
    "catalog.expiresAt": "Caduca el:",
    "catalog.loadFailed": "No se pudieron cargar las capacidades de voz.",
    "catalog.loading": "Cargando capacidades de voz…",
    "catalog.missingRoute": "Esta puerta de enlace no ofrece la ruta de capacidades.",
    "catalog.modelNotExposed": "Los metadatos de los modelos no están expuestos.",
    "catalog.multilingual": "Voces estándar (multilingües)",
    "catalog.notExposed": "Los metadatos de las voces no están expuestos.",
    "catalog.observedAt": "Consultado el:",
    "catalog.paginationIncomplete": "La paginación de los modelos está incompleta.",
    "catalog.paginationUnknown": "Se desconoce el estado de la paginación de los modelos.",
    "catalog.paginationUnsupported": "No se admite la paginación de los modelos.",
    "catalog.regionalHint": "La etiqueta indica la variante regional de la voz, no el único idioma que admite.",
    "catalog.requestedModel": "Modelo configurado: {model} · sin confirmar por el proveedor",
    "catalog.unavailable": "El catálogo de voces no está disponible.",
    "catalog.unsupported": "No se admite la consulta de voces.",
    "catalog.voiceUnknown": "{voice} · se desconoce la compatibilidad por llamada",
    "catalog.voiceUnsupported": "{voice} · no se puede seleccionar por llamada",
    "handoff.codeOmitted": "(bloque de código omitido)",
    "handoff.disabled": "Las tareas están desactivadas. Activa «Trabajar en el chat».",
    "handoff.failed": "No se pudo completar la tarea en el chat.",
    "handoff.noChat": "Abre el chat del agente y reinicia la llamada para delegar tareas.",
    "handoff.noText": "El agente terminó sin respuesta visible.",
    "handoff.queued": "En espera: {request}",
    "handoff.request": "Delegación: {request}",
    "handoff.result": "Resultado: {result}",
    "handoff.resuming": "Se retoma la tarea en espera: {request}",
    "handoff.sendFailed": "No se pudo enviar la solicitud al chat.",
    "handoff.server": "El agente del servidor está resolviendo la tarea.",
    "handoff.smallTalk": "No hay tarea. La voz responderá directamente.",
    "handoff.stale": "La tarea en espera venció y no se ejecutó.",
    "handoff.streaming": "La respuesta del agente se está enviando a la voz.",
    "handoff.toolFailed": "La herramienta {tool} falló.",
    "handoff.unverified": "Se envió la solicitud, pero no se pudo verificar el resultado.",
    "handoff.working": "Trabajando en el chat…",
    "help.about": "Información sobre: {topic}",
    "preferences.busy": "Ya hay una llamada Codex Live activa en esta puerta de enlace.",
    "preferences.cancel": "Cancelar",
    "preferences.confirmImport": "Confirmar importación",
    "preferences.conflict": "La preferencia de voz cambió en otra ventana. No se repitió la operación.",
    "preferences.default": "Predeterminada de ChatGPT",
    "preferences.denied": "La puerta de enlace rechazó el acceso a las preferencias de voz.",
    "preferences.import": "Importar voz anterior…",
    "preferences.importPending": "No se pudo confirmar la importación anterior. Comprueba el agente original o guarda una voz manualmente.",
    "preferences.importTarget": "Importar solo para este agente: {agent} — {voice} ({source})",
    "preferences.importUnavailable": "Esta voz anterior ya no se puede importar para este agente.",
    "preferences.legacyUnavailable": "La voz anterior no se puede seleccionar en este catálogo.",
    "preferences.loading": "Cargando la preferencia de voz…",
    "preferences.missingRoute": "Esta puerta de enlace no ofrece la ruta de preferencias de voz.",
    "preferences.noLegacy": "No hay una voz anterior de Codex para importar.",
    "preferences.notCatalogued": "{voice} · no está en el catálogo actual",
    "preferences.notLoaded": "Preferencia no cargada",
    "preferences.ownerChanged": "Cambió la identidad de la puerta de enlace o del agente. No se repitió la operación.",
    "preferences.readFailed": "No se pudieron leer las preferencias de voz.",
    "preferences.refresh": "Actualizar las capacidades de voz",
    "preferences.reload": "Volver a cargar la preferencia de voz",
    "preferences.reset": "Restablecer la voz de este agente",
    "preferences.runtimeUnsupported": "Este entorno no permite elegir una voz por llamada.",
    "preferences.save": "Guardar",
    "preferences.stored": "Voz guardada: {voice}",
    "preferences.temporary": "La selección de voz para Hermes es temporal y no se guarda.",
    "preferences.unavailable": "Las preferencias de voz no están disponibles en esta puerta de enlace.",
    "preferences.unsupported": "El agente o la voz seleccionada no es compatible con esta puerta de enlace.",
    "preferences.writeFailed": "No se pudo confirmar el cambio de la preferencia de voz.",
    "preview.listen": "Escuchar",
    "preview.quota": "Abre una sesión de voz breve de ChatGPT que puede contar para tu límite de voz.",
    "preview.quotaShort": "Puede consumir cuota de voz",
    "preview.stop": "Detener la muestra",
    "preview.unavailable": "No hay una muestra disponible para esta voz.",
    "session.active": "Activa",
    "session.apiKey": "Clave API",
    "session.codexMissing": "No se encontró Codex CLI en la pasarela.",
    "session.copy": "Copiar",
    "session.copyCode": "Copiar código",
    "session.copyLink": "Copiar enlace",
    "session.enterCode": "2. Introduce el código",
    "session.failed": "No se pudo iniciar sesión.",
    "session.help": "Live Voice usa ChatGPT mediante Codex OAuth. Inicia sesión con el enlace y el código de dispositivo que aparecen aquí. Para cerrar sesión, usa la configuración de proveedores de Hermes Desktop o ejecuta {command}.",
    "session.info": "Acerca del inicio de sesión",
    "session.none": "Sin sesión",
    "session.openLink": "1. Abre el enlace",
    "session.pending": "Esperando confirmación…",
    "session.renew": "Codex renovará la sesión",
    "session.restart": "Reiniciar inicio de sesión",
    "session.signIn": "Iniciar sesión",
    "session.signOut": "Cerrar sesión",
    "session.signedIn": "Sesión iniciada",
    "session.timeout": "El código caducó antes de confirmarse.",
    "session.title": "Sesión",
    "settings.activeAgent": "Sigue la ventana activa: {agent}",
    "settings.agent": "Agente",
    "settings.audio": "Audio",
    "settings.autoAgent": "Automático (ventana actual)",
    "settings.codexEngine": "Usa tu suscripción de ChatGPT a través de Codex.",
    "settings.engine": "Motor de voz",
    "settings.fixedAgent": "Agente fijo: {agent}",
    "settings.hostAgent": "Agente principal",
    "settings.legacyEngine": "Motor de voz anterior.",
    "settings.noHost": "Sin pasarela",
    "settings.pinnedUnavailable": "El agente fijado no figura para las llamadas de voz.",
    "settings.uiLocale": "Idioma de la interfaz",
    "settings.uiLocaleAuto": "Seguir a Desktop",
    "settings.uiLocaleHelp": "Se aplica a los controles traducidos de Live Voice y a los mensajes de reproducción. No cambia el idioma hablado ni la voz.",
    "settings.unverifiedAgent": "No se pudo verificar el agente de la ventana activa.",
    "settings.voice": "Voz",
    "settings.workHelp": "Las tareas usan las herramientas y el modelo del chat abierto. La voz no ejecuta tareas por su cuenta.",
    "settings.workInChat": "Trabajar en el chat",
    "usage.day": "24 h: {minutes} min",
    "usage.measured": "El uso se registra al final de cada llamada.",
    "usage.nearLimit": "Cerca del límite",
    "usage.refresh": "Actualizar uso",
    "usage.reset": "Se restablece: {time}",
    "usage.rolling": "Live Voice (últimas 5 horas)",
    "usage.title": "Uso",
    "usage.used": "Usado: {percent}",
    "usage.week": "7 días: {minutes} min · Llamadas: {calls}",
    "usage.weekly": "Semanal"
  },
  "fr": {
    "audio.devicesHelp": "Les noms des appareils s’affichent après avoir autorisé l’accès au microphone.",
    "audio.microphone": "Microphone",
    "audio.microphoneNumber": "Microphone {number}",
    "audio.notFound": "Le microphone sélectionné est indisponible.",
    "audio.output": "Sortie audio",
    "audio.outputNumber": "Sortie {number}",
    "audio.outputUnavailable": "La sortie audio sélectionnée est indisponible. Le haut-parleur par défaut n’a pas été utilisé.",
    "audio.permissionDenied": "L’accès au microphone a été refusé.",
    "audio.playbackFailed": "Impossible de lire l’audio de l’appel.",
    "audio.speak": "Parlez et regardez le niveau. S’il ne bouge pas, le microphone ne détecte pas de son.",
    "audio.stop": "Arrêter",
    "audio.systemDefault": "Réglage système par défaut",
    "audio.test": "Tester",
    "audio.unavailable": "Impossible d’ouvrir le microphone.",
    "audio.waiting": "En attente de l’accès au microphone…",
    "call.agentUnavailable": "L’agent sélectionné n’est pas disponible pour les appels.",
    "call.backendMissing": "Le backend Live Voice est absent. Active talk-desktop dans Hermes, puis redémarre la passerelle.",
    "call.closed": "Appel terminé",
    "call.configure": "Configurer Live Voice",
    "call.connected": "Connecté",
    "call.connecting": "Connexion en cours…",
    "call.conversation": "Conversation",
    "call.disconnected": "Déconnecté",
    "call.effectiveUnknown": "Voix effectivement utilisée : inconnue",
    "call.error": "Erreur",
    "call.expired": "Le délai d’ouverture de l’appel a expiré.",
    "call.failed": "Échec de l’appel",
    "call.gatewayLost": "La passerelle vocale de départ est indisponible.",
    "call.hangUp": "Raccrocher",
    "call.hide": "Masquer ▴",
    "call.interrupted": "Interrompu. Je t’écoute.",
    "call.listening": "À l’écoute",
    "call.live": "En direct",
    "call.micFallback": "Impossible d’utiliser le microphone choisi. Le microphone par défaut est utilisé.",
    "call.micMuted": "Microphone coupé",
    "call.micOn": "Microphone actif",
    "call.mute": "Couper le microphone",
    "call.newMessages": "↓ Nouveaux messages",
    "call.noAnswer": "Codex n’a pas envoyé de réponse WebRTC.",
    "call.noHandoff": "Cette version de Codex ne peut pas déléguer des tâches à ta discussion.",
    "call.noOpeningAck": "La passerelle n’a pas confirmé l’ouverture de l’appel.",
    "call.noTranscript": "La transcription s’affiche dès que quelqu’un parle.",
    "call.noVoiceAck": "La passerelle n’a pas confirmé l’identifiant vocal demandé.",
    "call.open": "Un appel vocal est déjà en cours.",
    "call.quota": "Limite vocale ChatGPT atteinte. Le moteur n’a pas changé.",
    "call.reportedModel": "Modèle annoncé par le service : {model}",
    "call.requestedModel": "Modèle demandé : {model}",
    "call.requestedVoice": "Identifiant vocal demandé : {voice}",
    "call.showAll": "Tout afficher ▾",
    "call.speaking": "En train de parler",
    "call.start": "Démarrer Live Voice",
    "call.transcript": "Transcription en direct",
    "call.unmute": "Réactiver le microphone",
    "call.you": "Toi",
    "catalog.denied": "La consultation du catalogue a été refusée (401). Vérifiez la connexion.",
    "catalog.empty": "Le catalogue n’a renvoyé aucune voix.",
    "catalog.expired": "Le cache des capacités a expiré.",
    "catalog.expiresAt": "Expiration :",
    "catalog.loadFailed": "Impossible de charger les capacités vocales.",
    "catalog.loading": "Chargement des capacités vocales…",
    "catalog.missingRoute": "Cette passerelle ne propose pas de route pour les capacités.",
    "catalog.modelNotExposed": "Les métadonnées des modèles ne sont pas exposées.",
    "catalog.multilingual": "Voix standard (multilingues)",
    "catalog.notExposed": "Les métadonnées des voix ne sont pas exposées.",
    "catalog.observedAt": "Relevé le :",
    "catalog.paginationIncomplete": "La pagination des modèles est incomplète.",
    "catalog.paginationUnknown": "La pagination des modèles est inconnue.",
    "catalog.paginationUnsupported": "La pagination des modèles n’est pas prise en charge.",
    "catalog.regionalHint": "La langue indiquée décrit l’accent ou la région de la voix. Elle ne limite pas les langues parlées.",
    "catalog.requestedModel": "Modèle configuré : {model} · non confirmé par le fournisseur",
    "catalog.unavailable": "Le catalogue des voix est indisponible.",
    "catalog.unsupported": "La découverte des voix n’est pas prise en charge.",
    "catalog.voiceUnknown": "{voice} · compatibilité par appel inconnue",
    "catalog.voiceUnsupported": "{voice} · non sélectionnable pour un appel",
    "handoff.codeOmitted": "(bloc de code omis)",
    "handoff.disabled": "Tâches désactivées. Active « Travailler dans la discussion ».",
    "handoff.failed": "La tâche n’a pas pu aboutir dans la discussion.",
    "handoff.noChat": "Ouvre la discussion de l’agent et relance l’appel pour lui déléguer des tâches.",
    "handoff.noText": "L’agent a terminé sans réponse visible.",
    "handoff.queued": "En attente : {request}",
    "handoff.request": "Délégation : {request}",
    "handoff.result": "Résultat : {result}",
    "handoff.resuming": "Reprise de la tâche : {request}",
    "handoff.sendFailed": "Impossible d’envoyer la demande dans la discussion.",
    "handoff.server": "L’agent du serveur traite la tâche.",
    "handoff.smallTalk": "Pas de tâche à lancer. La voix répond directement.",
    "handoff.stale": "La tâche en attente a expiré sans être exécutée.",
    "handoff.streaming": "La réponse de l’agent est transmise à la voix.",
    "handoff.toolFailed": "L’outil {tool} a échoué.",
    "handoff.unverified": "Demande envoyée, mais résultat invérifiable.",
    "handoff.working": "Tâche en cours dans la discussion…",
    "help.about": "À propos de : {topic}",
    "preferences.busy": "Un appel Codex Live est déjà en cours sur cette passerelle.",
    "preferences.cancel": "Annuler",
    "preferences.confirmImport": "Confirmer l’importation",
    "preferences.conflict": "La préférence vocale a changé dans une autre fenêtre. L’opération n’a pas été relancée.",
    "preferences.default": "Voix par défaut de ChatGPT",
    "preferences.denied": "La passerelle a refusé l’accès aux préférences vocales.",
    "preferences.import": "Importer une ancienne voix…",
    "preferences.importPending": "Impossible de confirmer l’importation précédente. Vérifiez l’agent d’origine ou enregistrez une voix manuellement.",
    "preferences.importTarget": "Importer uniquement pour cet agent : {agent} — {voice} ({source})",
    "preferences.importUnavailable": "Cette ancienne voix ne peut plus être importée pour cet agent.",
    "preferences.legacyUnavailable": "Cette ancienne voix ne peut pas être sélectionnée dans ce catalogue.",
    "preferences.loading": "Chargement de la préférence vocale…",
    "preferences.missingRoute": "Cette passerelle ne propose pas de route pour les préférences vocales.",
    "preferences.noLegacy": "Aucune ancienne voix Codex à importer.",
    "preferences.notCatalogued": "{voice} · absente du catalogue actuel",
    "preferences.notLoaded": "Préférence non chargée",
    "preferences.ownerChanged": "L’identité de la passerelle ou de l’agent a changé. L’opération n’a pas été relancée.",
    "preferences.readFailed": "Impossible de lire les préférences vocales.",
    "preferences.refresh": "Actualiser les capacités vocales",
    "preferences.reload": "Recharger la préférence vocale",
    "preferences.reset": "Réinitialiser la voix de cet agent",
    "preferences.runtimeUnsupported": "Ce moteur ne permet pas de choisir une voix par appel.",
    "preferences.save": "Enregistrer",
    "preferences.stored": "Voix enregistrée : {voice}",
    "preferences.temporary": "Le choix de voix pour Hermes est temporaire et n’est pas enregistré.",
    "preferences.unavailable": "Les préférences vocales sont indisponibles sur cette passerelle.",
    "preferences.unsupported": "Cette passerelle ne prend pas en charge cet agent ou cette voix.",
    "preferences.writeFailed": "Impossible de confirmer la modification de la préférence vocale.",
    "preview.listen": "Écouter",
    "preview.quota": "Lance une courte session vocale ChatGPT qui peut compter dans ton quota voix.",
    "preview.quotaShort": "Peut compter dans le quota voix",
    "preview.stop": "Arrêter la préécoute",
    "preview.unavailable": "Préécoute indisponible pour cette voix.",
    "session.active": "Active",
    "session.apiKey": "Clé API",
    "session.codexMissing": "Codex CLI est introuvable sur la passerelle.",
    "session.copy": "Copier",
    "session.copyCode": "Copier le code",
    "session.copyLink": "Copier le lien",
    "session.enterCode": "2. Saisis le code",
    "session.failed": "Échec de la connexion.",
    "session.help": "Live Voice utilise ChatGPT via Codex OAuth. Connecte-toi avec le lien et le code affichés ici. Pour te déconnecter, passe par les paramètres de fournisseurs de Hermes Desktop ou exécute {command}.",
    "session.info": "À propos de la connexion",
    "session.none": "Non connecté",
    "session.openLink": "1. Ouvre le lien",
    "session.pending": "En attente de confirmation…",
    "session.renew": "Codex renouvellera la session",
    "session.restart": "Recommencer la connexion",
    "session.signIn": "Se connecter",
    "session.signOut": "Se déconnecter",
    "session.signedIn": "Connecté",
    "session.timeout": "Le code a expiré avant la confirmation.",
    "session.title": "Session",
    "settings.activeAgent": "Suit la fenêtre active : {agent}",
    "settings.agent": "Agent",
    "settings.audio": "Audio",
    "settings.autoAgent": "Auto (fenêtre active)",
    "settings.codexEngine": "Utilise ton abonnement ChatGPT via Codex.",
    "settings.engine": "Moteur vocal",
    "settings.fixedAgent": "Agent fixe : {agent}",
    "settings.hostAgent": "Agent principal",
    "settings.legacyEngine": "Ancien moteur vocal.",
    "settings.noHost": "Pas de passerelle",
    "settings.pinnedUnavailable": "L’agent épinglé ne figure pas parmi les agents vocaux disponibles.",
    "settings.uiLocale": "Langue de l’interface",
    "settings.uiLocaleAuto": "Suivre Desktop",
    "settings.uiLocaleHelp": "S’applique aux commandes traduites de Live Voice et aux messages de lecture audio. Ne change ni la langue parlée ni la voix.",
    "settings.unverifiedAgent": "Impossible de confirmer l’agent de la fenêtre active.",
    "settings.voice": "Voix",
    "settings.workHelp": "Les tâches utilisent les outils et le modèle de la discussion ouverte. La voix n’exécute pas de tâche elle-même.",
    "settings.workInChat": "Travailler dans la discussion",
    "usage.day": "24 h : {minutes} min",
    "usage.measured": "L’utilisation est enregistrée à la fin de chaque appel.",
    "usage.nearLimit": "Proche de la limite",
    "usage.refresh": "Actualiser l’utilisation",
    "usage.reset": "Renouvellement : {time}",
    "usage.rolling": "Live Voice (5 dernières heures)",
    "usage.title": "Utilisation",
    "usage.used": "Utilisé : {percent}",
    "usage.week": "7 j : {minutes} min · Appels : {calls}",
    "usage.weekly": "Hebdomadaire"
  },
  "it": {
    "audio.devicesHelp": "I nomi dei dispositivi compaiono dopo aver consentito l’accesso al microfono.",
    "audio.microphone": "Microfono",
    "audio.microphoneNumber": "Microfono {number}",
    "audio.notFound": "Il microfono selezionato non è disponibile.",
    "audio.output": "Uscita audio",
    "audio.outputNumber": "Uscita {number}",
    "audio.outputUnavailable": "L’uscita audio selezionata non è disponibile. L’altoparlante predefinito non è stato utilizzato.",
    "audio.permissionDenied": "L’accesso al microfono è stato negato.",
    "audio.playbackFailed": "Impossibile riprodurre l’audio della chiamata.",
    "audio.speak": "Parla e osserva il livello. Se non cambia, il microfono non rileva suoni.",
    "audio.stop": "Interrompi",
    "audio.systemDefault": "Predefinito di sistema",
    "audio.test": "Prova",
    "audio.unavailable": "Impossibile aprire il microfono.",
    "audio.waiting": "In attesa dell’accesso al microfono…",
    "call.agentUnavailable": "L’agente selezionato non è disponibile per le chiamate.",
    "call.backendMissing": "Manca il backend di Live Voice. Abilita talk-desktop in Hermes e riavvia il gateway.",
    "call.closed": "Chiamata terminata",
    "call.configure": "Configura Live Voice",
    "call.connected": "Connesso",
    "call.connecting": "Connessione in corso…",
    "call.conversation": "Conversazione",
    "call.disconnected": "Disconnesso",
    "call.effectiveUnknown": "Voce effettiva: sconosciuta",
    "call.error": "Errore",
    "call.expired": "Il tempo per avviare la chiamata è scaduto.",
    "call.failed": "Chiamata non riuscita",
    "call.gatewayLost": "Il gateway vocale iniziale non è disponibile.",
    "call.hangUp": "Riaggancia",
    "call.hide": "Nascondi ▴",
    "call.interrupted": "Interrotto. Ora ascolto.",
    "call.listening": "In ascolto",
    "call.live": "In diretta",
    "call.micFallback": "Impossibile aprire il microfono selezionato. È in uso quello predefinito.",
    "call.micMuted": "Microfono disattivato",
    "call.micOn": "Microfono attivo",
    "call.mute": "Disattiva il microfono",
    "call.newMessages": "↓ Nuovi messaggi",
    "call.noAnswer": "Codex non ha inviato una risposta WebRTC.",
    "call.noHandoff": "Questa versione di Codex non può delegare attività alla tua chat.",
    "call.noOpeningAck": "Il gateway non ha confermato l’avvio della chiamata.",
    "call.noTranscript": "La trascrizione appare quando qualcuno parla.",
    "call.noVoiceAck": "Il gateway non ha confermato l’ID della voce richiesta.",
    "call.open": "È già in corso una chiamata vocale.",
    "call.quota": "Limite vocale di ChatGPT raggiunto. Il motore non è cambiato.",
    "call.reportedModel": "Modello dichiarato dal servizio: {model}",
    "call.requestedModel": "Modello richiesto: {model}",
    "call.requestedVoice": "ID voce richiesta: {voice}",
    "call.showAll": "Mostra tutto ▾",
    "call.speaking": "Sta parlando",
    "call.start": "Avvia Live Voice",
    "call.transcript": "Trascrizione in diretta",
    "call.unmute": "Riattiva il microfono",
    "call.you": "Tu",
    "catalog.denied": "La richiesta al catalogo è stata rifiutata (401). Controlla la connessione.",
    "catalog.empty": "Il catalogo non ha restituito voci.",
    "catalog.expired": "La cache delle funzionalità è scaduta.",
    "catalog.expiresAt": "Scadenza:",
    "catalog.loadFailed": "Impossibile caricare le funzionalità vocali.",
    "catalog.loading": "Caricamento delle funzionalità vocali…",
    "catalog.missingRoute": "Questo gateway non espone l’endpoint delle funzionalità.",
    "catalog.modelNotExposed": "I metadati dei modelli non sono esposti.",
    "catalog.multilingual": "Voci standard (multilingue)",
    "catalog.notExposed": "I metadati delle voci non sono esposti.",
    "catalog.observedAt": "Rilevato il:",
    "catalog.paginationIncomplete": "La paginazione dei modelli è incompleta.",
    "catalog.paginationUnknown": "Lo stato della paginazione dei modelli è sconosciuto.",
    "catalog.paginationUnsupported": "La paginazione dei modelli non è supportata.",
    "catalog.regionalHint": "L’etichetta indica la caratterizzazione regionale della voce, non l’unica lingua supportata.",
    "catalog.requestedModel": "Modello configurato: {model} · non confermato dal fornitore",
    "catalog.unavailable": "Il catalogo delle voci non è disponibile.",
    "catalog.unsupported": "La ricerca delle voci non è supportata.",
    "catalog.voiceUnknown": "{voice} · compatibilità per singola chiamata sconosciuta",
    "catalog.voiceUnsupported": "{voice} · non selezionabile per singola chiamata",
    "handoff.codeOmitted": "(blocco di codice omesso)",
    "handoff.disabled": "Le attività sono disattivate. Abilita «Lavora nella chat».",
    "handoff.failed": "Impossibile completare l’attività nella chat.",
    "handoff.noChat": "Apri la chat dell’agente e riavvia la chiamata per delegare attività.",
    "handoff.noText": "L’agente ha terminato senza una risposta visibile.",
    "handoff.queued": "In coda: {request}",
    "handoff.request": "Delega: {request}",
    "handoff.result": "Risultato: {result}",
    "handoff.resuming": "Ripresa dell’attività: {request}",
    "handoff.sendFailed": "Impossibile inviare la richiesta alla chat.",
    "handoff.server": "L’agente sul server sta svolgendo l’attività.",
    "handoff.smallTalk": "Nessuna attività da avviare. Risponde la voce.",
    "handoff.stale": "L’attività in coda è scaduta e non è stata eseguita.",
    "handoff.streaming": "La risposta dell’agente viene inviata alla voce.",
    "handoff.toolFailed": "Lo strumento {tool} non è riuscito.",
    "handoff.unverified": "Richiesta inviata, ma non è stato possibile verificare l’esito.",
    "handoff.working": "Attività in corso nella chat…",
    "help.about": "Informazioni su: {topic}",
    "preferences.busy": "Su questo gateway è già in corso una chiamata Codex Live.",
    "preferences.cancel": "Annulla",
    "preferences.confirmImport": "Conferma importazione",
    "preferences.conflict": "La preferenza vocale è cambiata in un’altra finestra. L’operazione non è stata ripetuta.",
    "preferences.default": "Voce predefinita di ChatGPT",
    "preferences.denied": "Il gateway ha negato l’accesso alle preferenze vocali.",
    "preferences.import": "Importa una voce precedente…",
    "preferences.importPending": "Impossibile confermare l’importazione precedente. Controlla l’agente originale o salva una voce manualmente.",
    "preferences.importTarget": "Importa solo per questo agente: {agent} — {voice} ({source})",
    "preferences.importUnavailable": "La voce precedente non può più essere importata per questo agente.",
    "preferences.legacyUnavailable": "La voce precedente non è selezionabile in questo catalogo.",
    "preferences.loading": "Caricamento della preferenza vocale…",
    "preferences.missingRoute": "Questo gateway non espone l’endpoint delle preferenze vocali.",
    "preferences.noLegacy": "Nessuna voce Codex precedente da importare.",
    "preferences.notCatalogued": "{voice} · non presente nel catalogo attuale",
    "preferences.notLoaded": "Preferenza non caricata",
    "preferences.ownerChanged": "L’identità del gateway o dell’agente è cambiata. L’operazione non è stata ripetuta.",
    "preferences.readFailed": "Impossibile leggere le preferenze vocali.",
    "preferences.refresh": "Rileva di nuovo le funzionalità vocali",
    "preferences.reload": "Ricarica la preferenza vocale",
    "preferences.reset": "Ripristina la voce per questo agente",
    "preferences.runtimeUnsupported": "Questo ambiente non consente di scegliere una voce per singola chiamata.",
    "preferences.save": "Salva",
    "preferences.stored": "Voce salvata: {voice}",
    "preferences.temporary": "La scelta della voce per Hermes è temporanea e non viene salvata.",
    "preferences.unavailable": "Le preferenze vocali non sono disponibili su questo gateway.",
    "preferences.unsupported": "Questo gateway non supporta l’agente o la voce selezionata.",
    "preferences.writeFailed": "Impossibile confermare la modifica della preferenza vocale.",
    "preview.listen": "Ascolta",
    "preview.quota": "Avvia una breve sessione vocale ChatGPT che può incidere sul tuo limite vocale.",
    "preview.quotaShort": "Può consumare quota vocale",
    "preview.stop": "Interrompi anteprima",
    "preview.unavailable": "L’anteprima non è disponibile per questa voce.",
    "session.active": "Attiva",
    "session.apiKey": "Chiave API",
    "session.codexMissing": "Codex CLI non è stata trovata sul gateway.",
    "session.copy": "Copia",
    "session.copyCode": "Copia codice",
    "session.copyLink": "Copia link",
    "session.enterCode": "2. Inserisci il codice",
    "session.failed": "Accesso non riuscito.",
    "session.help": "Live Voice usa ChatGPT tramite Codex OAuth. Accedi con il link e il codice dispositivo qui indicati. Per uscire, usa le impostazioni dei fornitori di Hermes Desktop o esegui {command}.",
    "session.info": "Informazioni sull’accesso",
    "session.none": "Accesso non effettuato",
    "session.openLink": "1. Apri il link",
    "session.pending": "In attesa di conferma…",
    "session.renew": "Codex rinnoverà la sessione",
    "session.restart": "Riavvia l’accesso",
    "session.signIn": "Accedi",
    "session.signOut": "Esci",
    "session.signedIn": "Accesso effettuato",
    "session.timeout": "Il codice è scaduto prima della conferma.",
    "session.title": "Sessione",
    "settings.activeAgent": "Segue la finestra attiva: {agent}",
    "settings.agent": "Agente",
    "settings.audio": "Audio",
    "settings.autoAgent": "Automatico (finestra attiva)",
    "settings.codexEngine": "Usa il tuo abbonamento ChatGPT tramite Codex.",
    "settings.engine": "Motore vocale",
    "settings.fixedAgent": "Agente fisso: {agent}",
    "settings.hostAgent": "Agente principale",
    "settings.legacyEngine": "Motore vocale precedente.",
    "settings.noHost": "Nessun gateway",
    "settings.pinnedUnavailable": "L’agente fissato non è nell’elenco per le chiamate vocali.",
    "settings.uiLocale": "Lingua dell’interfaccia",
    "settings.uiLocaleAuto": "Segui Desktop",
    "settings.uiLocaleHelp": "Si applica ai comandi tradotti di Live Voice e ai messaggi di riproduzione. Non cambia la lingua parlata né la voce.",
    "settings.unverifiedAgent": "Impossibile verificare l’agente della finestra attiva.",
    "settings.voice": "Voce",
    "settings.workHelp": "Le attività usano gli strumenti e il modello della chat aperta. La voce non svolge attività da sola.",
    "settings.workInChat": "Lavora nella chat",
    "usage.day": "24 ore: {minutes} min",
    "usage.measured": "L’utilizzo viene registrato al termine di ogni chiamata.",
    "usage.nearLimit": "Vicino al limite",
    "usage.refresh": "Aggiorna l’utilizzo",
    "usage.reset": "Ripristino: {time}",
    "usage.rolling": "Live Voice (ultime 5 ore)",
    "usage.title": "Utilizzo",
    "usage.used": "Utilizzato: {percent}",
    "usage.week": "7 giorni: {minutes} min · Chiamate: {calls}",
    "usage.weekly": "Settimanale"
  },
  "ja": {
    "audio.devicesHelp": "マイクへのアクセスを許可すると、機器名が表示されます。",
    "audio.microphone": "マイク",
    "audio.microphoneNumber": "マイク {number}",
    "audio.notFound": "選択したマイクは利用できません。",
    "audio.output": "音声出力",
    "audio.outputNumber": "出力 {number}",
    "audio.outputUnavailable": "選択した音声出力先は使用できません。既定のスピーカーには切り替えていません。",
    "audio.permissionDenied": "マイクへのアクセスが拒否されました。",
    "audio.playbackFailed": "通話音声を再生できませんでした。",
    "audio.speak": "話しながらメーターを確認してください。動かなければ、マイクは音を検出していません。",
    "audio.stop": "停止",
    "audio.systemDefault": "システムの既定",
    "audio.test": "テスト",
    "audio.unavailable": "マイクを開けませんでした。",
    "audio.waiting": "マイクへのアクセス許可を待っています…",
    "call.agentUnavailable": "選択したエージェントは通話に対応していません。",
    "call.backendMissing": "Live Voice のバックエンドがありません。Hermes で talk-desktop を有効にし、ゲートウェイを再起動してください。",
    "call.closed": "通話が終了しました",
    "call.configure": "Live Voice を設定",
    "call.connected": "接続済み",
    "call.connecting": "接続中…",
    "call.conversation": "会話",
    "call.disconnected": "接続が切れました",
    "call.effectiveUnknown": "実際に使われた音声：不明",
    "call.error": "エラー",
    "call.expired": "通話開始の待ち時間を超えました。",
    "call.failed": "通話に失敗しました",
    "call.gatewayLost": "通話開始時の音声ゲートウェイを利用できません。",
    "call.hangUp": "通話を終了",
    "call.hide": "非表示 ▴",
    "call.interrupted": "発話を中断しました。お話しください。",
    "call.listening": "聞き取り中",
    "call.live": "通話中",
    "call.micFallback": "選択したマイクを使えないため、システムの既定のマイクを使用します。",
    "call.micMuted": "マイクをミュートしました",
    "call.micOn": "マイクを有効にしました",
    "call.mute": "マイクをミュート",
    "call.newMessages": "↓ 新しいメッセージ",
    "call.noAnswer": "Codex から WebRTC の応答がありません。",
    "call.noHandoff": "このバージョンの Codex はチャットにタスクを引き継げません。",
    "call.noOpeningAck": "ゲートウェイが通話開始を確認しませんでした。",
    "call.noTranscript": "発話があると、ここに文字起こしが表示されます。",
    "call.noVoiceAck": "ゲートウェイが要求した音声 ID を確認しませんでした。",
    "call.open": "すでに通話中です。",
    "call.quota": "ChatGPT の音声利用上限に達しました。エンジンは切り替えていません。",
    "call.reportedModel": "サービスが報告したモデル：{model}",
    "call.requestedModel": "要求したモデル：{model}",
    "call.requestedVoice": "要求した音声 ID：{voice}",
    "call.showAll": "すべて表示 ▾",
    "call.speaking": "発話中",
    "call.start": "Live Voice を開始",
    "call.transcript": "ライブ文字起こし",
    "call.unmute": "マイクのミュートを解除",
    "call.you": "あなた",
    "catalog.denied": "カタログの取得が拒否されました（401）。接続を確認してください。",
    "catalog.empty": "カタログから声が返されませんでした。",
    "catalog.expired": "対応状況のキャッシュの有効期限が切れました。",
    "catalog.expiresAt": "有効期限：",
    "catalog.loadFailed": "音声の対応状況を読み込めませんでした。",
    "catalog.loading": "音声の対応状況を読み込み中…",
    "catalog.missingRoute": "このゲートウェイには対応状況を取得するエンドポイントがありません。",
    "catalog.modelNotExposed": "モデルのメタデータは公開されていません。",
    "catalog.multilingual": "標準音声（多言語）",
    "catalog.notExposed": "声のメタデータは公開されていません。",
    "catalog.observedAt": "取得日時：",
    "catalog.paginationIncomplete": "モデル一覧の取得が途中で終了しました。",
    "catalog.paginationUnknown": "モデル一覧のページ分割の状態は不明です。",
    "catalog.paginationUnsupported": "モデル一覧のページ分割には対応していません。",
    "catalog.regionalHint": "言語ラベルは音声の地域的な特徴を示すもので、対応言語を限定しません。",
    "catalog.requestedModel": "設定済みのモデル：{model}（提供元による確認なし）",
    "catalog.unavailable": "声のカタログは利用できません。",
    "catalog.unsupported": "声の一覧の取得には対応していません。",
    "catalog.voiceUnknown": "{voice} · 通話ごとに選択できるか不明です",
    "catalog.voiceUnsupported": "{voice} · 通話ごとには選択できません",
    "handoff.codeOmitted": "（コードブロックを省略）",
    "handoff.disabled": "タスクは無効です。「チャットで作業」を有効にしてください。",
    "handoff.failed": "チャットでタスクを完了できませんでした。",
    "handoff.noChat": "タスクを引き継ぐには、エージェントのチャットを開いて通話をやり直してください。",
    "handoff.noText": "エージェントの処理は終了しましたが、表示できる応答がありません。",
    "handoff.queued": "待機中：{request}",
    "handoff.request": "引き継ぎ：{request}",
    "handoff.result": "結果：{result}",
    "handoff.resuming": "待機中のタスクを再開：{request}",
    "handoff.sendFailed": "チャットにリクエストを送れませんでした。",
    "handoff.server": "サーバー側のエージェントが作業中です。",
    "handoff.smallTalk": "実行するタスクはありません。音声が直接応答します。",
    "handoff.stale": "待機中のタスクは期限切れのため実行されませんでした。",
    "handoff.streaming": "エージェントの応答を音声に送信しています。",
    "handoff.toolFailed": "ツール {tool} の実行に失敗しました。",
    "handoff.unverified": "リクエストは送信されましたが、結果を確認できませんでした。",
    "handoff.working": "チャットで作業中…",
    "help.about": "{topic}について",
    "preferences.busy": "このゲートウェイでは既に Codex Live の通話が進行中です。",
    "preferences.cancel": "キャンセル",
    "preferences.confirmImport": "インポートを確定",
    "preferences.conflict": "別のウィンドウで声の設定が変更されました。操作は再試行していません。",
    "preferences.default": "ChatGPT の既定の声",
    "preferences.denied": "ゲートウェイが音声設定へのアクセスを拒否しました。",
    "preferences.import": "以前の声をインポート…",
    "preferences.importPending": "前回のインポートを確認できませんでした。元のエージェントを確認するか、声を手動で保存してください。",
    "preferences.importTarget": "このエージェント ({agent}) にのみインポート：{voice}（取得元：{source}）",
    "preferences.importUnavailable": "以前の声はこのエージェントにインポートできなくなりました。",
    "preferences.legacyUnavailable": "以前の声はこのカタログから選べません。",
    "preferences.loading": "声の設定を読み込み中…",
    "preferences.missingRoute": "このゲートウェイには音声設定用のエンドポイントがありません。",
    "preferences.noLegacy": "インポートできる以前の Codex の声はありません。",
    "preferences.notCatalogued": "{voice} · 現在のカタログにありません",
    "preferences.notLoaded": "設定を読み込んでいません",
    "preferences.ownerChanged": "ゲートウェイまたはエージェントの識別情報が変わりました。操作は再試行していません。",
    "preferences.readFailed": "音声設定を読み込めませんでした。",
    "preferences.refresh": "対応機能を更新",
    "preferences.reload": "声の設定を再読み込み",
    "preferences.reset": "このエージェントの声の設定をリセット",
    "preferences.runtimeUnsupported": "この実行環境では通話ごとに声を選択できません。",
    "preferences.save": "保存",
    "preferences.stored": "保存済みの声：{voice}",
    "preferences.temporary": "Hermes で選んだ声は一時的に適用され、保存されません。",
    "preferences.unavailable": "このゲートウェイでは音声設定を利用できません。",
    "preferences.unsupported": "このゲートウェイは指定のエージェントまたは声に対応していません。",
    "preferences.writeFailed": "声の設定の変更を確認できませんでした。",
    "preview.listen": "試聴",
    "preview.quota": "短い ChatGPT 音声セッションを開始します。音声の利用上限に含まれる場合があります。",
    "preview.quotaShort": "音声利用枠を消費する場合あり",
    "preview.stop": "試聴を停止",
    "preview.unavailable": "この声は試聴できません。",
    "session.active": "有効",
    "session.apiKey": "API キー",
    "session.codexMissing": "ゲートウェイに Codex CLI が見つかりません。",
    "session.copy": "コピー",
    "session.copyCode": "コードをコピー",
    "session.copyLink": "リンクをコピー",
    "session.enterCode": "2. コードを入力",
    "session.failed": "ログインに失敗しました。",
    "session.help": "Live Voice は Codex OAuth 経由で ChatGPT を使います。表示されたリンクとデバイスコードでログインしてください。ログアウトするには Hermes Desktop のプロバイダー設定を開くか、{command} を実行してください。",
    "session.info": "ログインについて",
    "session.none": "未ログイン",
    "session.openLink": "1. リンクを開く",
    "session.pending": "承認を待っています…",
    "session.renew": "Codex がセッションを更新します",
    "session.restart": "ログインをやり直す",
    "session.signIn": "ログイン",
    "session.signOut": "ログアウト",
    "session.signedIn": "ログイン済み",
    "session.timeout": "承認前にログインコードの有効期限が切れました。",
    "session.title": "セッション",
    "settings.activeAgent": "現在のウィンドウに従う：{agent}",
    "settings.agent": "エージェント",
    "settings.audio": "オーディオ",
    "settings.autoAgent": "自動（現在のウィンドウ）",
    "settings.codexEngine": "Codex 経由で ChatGPT サブスクリプションを使用します。",
    "settings.engine": "音声エンジン",
    "settings.fixedAgent": "固定エージェント：{agent}",
    "settings.hostAgent": "メインエージェント",
    "settings.legacyEngine": "従来の音声エンジンです。",
    "settings.noHost": "ゲートウェイなし",
    "settings.pinnedUnavailable": "固定したエージェントは音声通話の一覧にありません。",
    "settings.uiLocale": "表示言語",
    "settings.uiLocaleAuto": "Desktop の設定に従う",
    "settings.uiLocaleHelp": "翻訳済みの Live Voice の操作項目と再生メッセージに適用されます。会話の言語や声は変わりません。",
    "settings.unverifiedAgent": "現在のウィンドウのエージェントを確認できませんでした。",
    "settings.voice": "声",
    "settings.workHelp": "タスクには開いているチャットのツールとモデルを使います。音声自体はタスクを実行しません。",
    "settings.workInChat": "チャットで作業",
    "usage.day": "24 時間：{minutes} 分",
    "usage.measured": "使用量は通話終了時に記録されます。",
    "usage.nearLimit": "上限に近づいています",
    "usage.refresh": "使用量を更新",
    "usage.reset": "リセット：{time}",
    "usage.rolling": "Live Voice（過去 5 時間）",
    "usage.title": "使用量",
    "usage.used": "使用済み：{percent}",
    "usage.week": "7 日間：{minutes} 分・通話：{calls} 件",
    "usage.weekly": "週ごと"
  },
  "ru": {
    "audio.devicesHelp": "Названия устройств появятся после разрешения доступа к микрофону.",
    "audio.microphone": "Микрофон",
    "audio.microphoneNumber": "Микрофон {number}",
    "audio.notFound": "Выбранный микрофон недоступен.",
    "audio.output": "Вывод звука",
    "audio.outputNumber": "Выход {number}",
    "audio.outputUnavailable": "Выбранное устройство вывода звука недоступно. Динамик по умолчанию не использовался.",
    "audio.permissionDenied": "Доступ к микрофону отклонён.",
    "audio.playbackFailed": "Не удалось воспроизвести звук звонка.",
    "audio.speak": "Говорите и следите за индикатором. Если он не меняется, микрофон не улавливает звук.",
    "audio.stop": "Остановить",
    "audio.systemDefault": "По умолчанию в системе",
    "audio.test": "Проверить",
    "audio.unavailable": "Не удалось открыть микрофон.",
    "audio.waiting": "Ожидание разрешения на доступ к микрофону…",
    "call.agentUnavailable": "Выбранный агент недоступен для голосовых звонков.",
    "call.backendMissing": "Серверная часть Live Voice отсутствует. Включите talk-desktop в Hermes и перезапустите шлюз.",
    "call.closed": "Звонок завершён",
    "call.configure": "Настроить Live Voice",
    "call.connected": "Подключено",
    "call.connecting": "Подключение…",
    "call.conversation": "Разговор",
    "call.disconnected": "Связь прервана",
    "call.effectiveUnknown": "Фактически использованный голос: неизвестен",
    "call.error": "Ошибка",
    "call.expired": "Истекло время ожидания начала звонка.",
    "call.failed": "Не удалось позвонить",
    "call.gatewayLost": "Исходный голосовой шлюз недоступен.",
    "call.hangUp": "Завершить звонок",
    "call.hide": "Скрыть ▴",
    "call.interrupted": "Речь прервана. Слушаю.",
    "call.listening": "Слушает",
    "call.live": "На связи",
    "call.micFallback": "Не удалось открыть выбранный микрофон. Используется системный микрофон.",
    "call.micMuted": "Микрофон выключен",
    "call.micOn": "Микрофон включён",
    "call.mute": "Выключить микрофон",
    "call.newMessages": "↓ Новые сообщения",
    "call.noAnswer": "Codex не отправил ответ WebRTC.",
    "call.noHandoff": "Эта версия Codex не может передавать задачи в ваш чат.",
    "call.noOpeningAck": "Шлюз не подтвердил начало звонка.",
    "call.noTranscript": "Когда кто-нибудь заговорит, здесь появится текст.",
    "call.noVoiceAck": "Шлюз не подтвердил запрошенный идентификатор голоса.",
    "call.open": "Голосовой звонок уже идёт.",
    "call.quota": "Достигнут лимит голосового режима ChatGPT. Движок не переключён.",
    "call.reportedModel": "Модель по данным сервиса: {model}",
    "call.requestedModel": "Запрошенная модель: {model}",
    "call.requestedVoice": "Запрошенный идентификатор голоса: {voice}",
    "call.showAll": "Показать всё ▾",
    "call.speaking": "Говорит",
    "call.start": "Запустить Live Voice",
    "call.transcript": "Расшифровка звонка",
    "call.unmute": "Включить микрофон",
    "call.you": "Вы",
    "catalog.denied": "Запрос к каталогу отклонён (401). Проверьте подключение.",
    "catalog.empty": "Каталог не вернул ни одного голоса.",
    "catalog.expired": "Срок действия кеша возможностей истёк.",
    "catalog.expiresAt": "Действует до:",
    "catalog.loadFailed": "Не удалось загрузить сведения о голосовых возможностях.",
    "catalog.loading": "Загрузка сведений о голосовых возможностях…",
    "catalog.missingRoute": "На этом шлюзе нет маршрута для запроса возможностей.",
    "catalog.modelNotExposed": "Метаданные моделей не предоставляются.",
    "catalog.multilingual": "Стандартные голоса (многоязычные)",
    "catalog.notExposed": "Метаданные голосов не предоставляются.",
    "catalog.observedAt": "Время запроса:",
    "catalog.paginationIncomplete": "Получены не все страницы списка моделей.",
    "catalog.paginationUnknown": "Неизвестно, поддерживает ли список моделей разбиение на страницы.",
    "catalog.paginationUnsupported": "Список моделей не поддерживает разбиение на страницы.",
    "catalog.regionalHint": "Метка языка обозначает региональные особенности голоса, а не единственный поддерживаемый язык.",
    "catalog.requestedModel": "Настроенная модель: {model} · поставщик не подтвердил её",
    "catalog.unavailable": "Каталог голосов недоступен.",
    "catalog.unsupported": "Получение списка голосов не поддерживается.",
    "catalog.voiceUnknown": "{voice} · возможность выбора для отдельного звонка неизвестна",
    "catalog.voiceUnsupported": "{voice} · нельзя выбрать для отдельного звонка",
    "handoff.codeOmitted": "(блок кода пропущен)",
    "handoff.disabled": "Задачи отключены. Включите «Работать в чате».",
    "handoff.failed": "Не удалось выполнить задачу в чате.",
    "handoff.noChat": "Чтобы передать задачу, откройте чат агента и начните звонок заново.",
    "handoff.noText": "Агент завершил работу без видимого ответа.",
    "handoff.queued": "В очереди: {request}",
    "handoff.request": "Передача задачи: {request}",
    "handoff.result": "Результат: {result}",
    "handoff.resuming": "Задача из очереди запущена: {request}",
    "handoff.sendFailed": "Не удалось отправить запрос в чат.",
    "handoff.server": "Агент на сервере выполняет задачу.",
    "handoff.smallTalk": "Задачи нет. Голос ответит напрямую.",
    "handoff.stale": "Время ожидания задачи истекло. Она не была выполнена.",
    "handoff.streaming": "Ответ агента передаётся в голосовой режим.",
    "handoff.toolFailed": "Сбой при выполнении инструмента {tool}.",
    "handoff.unverified": "Запрос отправлен, но результат не удалось проверить.",
    "handoff.working": "Задача выполняется в чате…",
    "help.about": "Подробнее: {topic}",
    "preferences.busy": "На этом шлюзе уже идёт звонок Codex Live.",
    "preferences.cancel": "Отмена",
    "preferences.confirmImport": "Подтвердить импорт",
    "preferences.conflict": "Настройка голоса изменилась в другом окне. Операция не была повторена.",
    "preferences.default": "Голос ChatGPT по умолчанию",
    "preferences.denied": "Шлюз отказал в доступе к настройкам голоса.",
    "preferences.import": "Импортировать прежний голос…",
    "preferences.importPending": "Не удалось подтвердить предыдущий импорт. Проверьте исходного агента или сохраните голос вручную.",
    "preferences.importTarget": "Импортировать только для агента {agent}: {voice} (источник: {source})",
    "preferences.importUnavailable": "Для этого агента больше нельзя импортировать прежний голос.",
    "preferences.legacyUnavailable": "Прежний голос нельзя выбрать в текущем каталоге.",
    "preferences.loading": "Загрузка настройки голоса…",
    "preferences.missingRoute": "На этом шлюзе нет маршрута для настроек голоса.",
    "preferences.noLegacy": "Нет прежнего голоса Codex для импорта.",
    "preferences.notCatalogued": "{voice} · отсутствует в текущем каталоге",
    "preferences.notLoaded": "Настройка не загружена",
    "preferences.ownerChanged": "Шлюз или агент больше не соответствует прежнему идентификатору. Операция не была повторена.",
    "preferences.readFailed": "Не удалось прочитать настройки голоса.",
    "preferences.refresh": "Проверить голосовые возможности заново",
    "preferences.reload": "Загрузить настройку голоса заново",
    "preferences.reset": "Сбросить настройку голоса для этого агента",
    "preferences.runtimeUnsupported": "Эта среда не позволяет выбирать голос для каждого звонка.",
    "preferences.save": "Сохранить",
    "preferences.stored": "Сохранённый голос: {voice}",
    "preferences.temporary": "Выбор голоса Hermes временный и не сохраняется.",
    "preferences.unavailable": "Настройки голоса на этом шлюзе недоступны.",
    "preferences.unsupported": "Этот шлюз не поддерживает агента или выбранный голос.",
    "preferences.writeFailed": "Не удалось подтвердить изменение настройки голоса.",
    "preview.listen": "Прослушать",
    "preview.quota": "Открывает короткий голосовой сеанс ChatGPT, который может расходовать лимит голосовых сеансов.",
    "preview.quotaShort": "Может расходовать голосовой лимит",
    "preview.stop": "Остановить прослушивание",
    "preview.unavailable": "Для этого голоса прослушивание недоступно.",
    "session.active": "Активен",
    "session.apiKey": "Ключ API",
    "session.codexMissing": "На шлюзе не найден Codex CLI.",
    "session.copy": "Копировать",
    "session.copyCode": "Скопировать код",
    "session.copyLink": "Скопировать ссылку",
    "session.enterCode": "2. Введите код",
    "session.failed": "Не удалось войти.",
    "session.help": "Live Voice использует ChatGPT через Codex OAuth. Для входа используйте ссылку и код устройства. Для выхода откройте настройки поставщиков в Hermes Desktop или выполните {command}.",
    "session.info": "О входе",
    "session.none": "Вход не выполнен",
    "session.openLink": "1. Откройте ссылку",
    "session.pending": "Ожидание подтверждения…",
    "session.renew": "Codex обновит сеанс",
    "session.restart": "Начать вход заново",
    "session.signIn": "Войти",
    "session.signOut": "Выйти",
    "session.signedIn": "Вход выполнен",
    "session.timeout": "Срок действия кода входа истёк до подтверждения.",
    "session.title": "Сеанс",
    "settings.activeAgent": "Следует за активным окном: {agent}",
    "settings.agent": "Агент",
    "settings.audio": "Аудио",
    "settings.autoAgent": "Авто (текущее окно)",
    "settings.codexEngine": "Использует подписку ChatGPT через Codex.",
    "settings.engine": "Голосовой движок",
    "settings.fixedAgent": "Закреплённый агент: {agent}",
    "settings.hostAgent": "Основной агент",
    "settings.legacyEngine": "Прежний голосовой движок.",
    "settings.noHost": "Нет шлюза",
    "settings.pinnedUnavailable": "Закреплённого агента нет в списке для звонков.",
    "settings.uiLocale": "Язык интерфейса",
    "settings.uiLocaleAuto": "Как в Desktop",
    "settings.uiLocaleHelp": "Применяется к переведённым элементам Live Voice и сообщениям о воспроизведении. Не меняет язык разговора или голос.",
    "settings.unverifiedAgent": "Не удалось проверить агента активного окна.",
    "settings.voice": "Голос",
    "settings.workHelp": "Задачи используют инструменты и модель открытого чата. Голос сам задачи не выполняет.",
    "settings.workInChat": "Работать в чате",
    "usage.day": "24 ч: {minutes} мин",
    "usage.measured": "Расход записывается после каждого звонка.",
    "usage.nearLimit": "Лимит почти исчерпан",
    "usage.refresh": "Обновить расход",
    "usage.reset": "Сброс: {time}",
    "usage.rolling": "Live Voice (последние 5 ч)",
    "usage.title": "Расход",
    "usage.used": "Израсходовано: {percent}",
    "usage.week": "7 дн.: {minutes} мин · Звонки: {calls}",
    "usage.weekly": "За неделю"
  },
  "zh-Hans": {
    "audio.devicesHelp": "允许访问麦克风后，将显示设备名称。",
    "audio.microphone": "麦克风",
    "audio.microphoneNumber": "麦克风 {number}",
    "audio.notFound": "所选麦克风不可用。",
    "audio.output": "音频输出",
    "audio.outputNumber": "输出 {number}",
    "audio.outputUnavailable": "所选音频输出不可用。未使用默认扬声器。",
    "audio.permissionDenied": "麦克风访问请求被拒绝。",
    "audio.playbackFailed": "无法播放通话音频。",
    "audio.speak": "说话并观察音量条。如果音量条没有变化，说明麦克风没有检测到声音。",
    "audio.stop": "停止",
    "audio.systemDefault": "系统默认",
    "audio.test": "测试",
    "audio.unavailable": "无法打开麦克风。",
    "audio.waiting": "正在等待麦克风访问权限…",
    "call.agentUnavailable": "所选智能体不支持语音通话。",
    "call.backendMissing": "缺少 Live Voice 后端。请在 Hermes 中启用 talk-desktop，然后重启网关。",
    "call.closed": "通话已结束",
    "call.configure": "配置 Live Voice",
    "call.connected": "已连接",
    "call.connecting": "正在连接…",
    "call.conversation": "对话",
    "call.disconnected": "连接已断开",
    "call.effectiveUnknown": "实际使用的语音：未知",
    "call.error": "错误",
    "call.expired": "通话开启请求已超时。",
    "call.failed": "通话失败",
    "call.gatewayLost": "原语音网关不可用。",
    "call.hangUp": "挂断",
    "call.hide": "收起 ▴",
    "call.interrupted": "已打断。正在聆听。",
    "call.listening": "正在聆听",
    "call.live": "通话中",
    "call.micFallback": "无法打开所选麦克风，正在使用系统默认麦克风。",
    "call.micMuted": "麦克风已静音",
    "call.micOn": "麦克风已开启",
    "call.mute": "将麦克风静音",
    "call.newMessages": "↓ 新消息",
    "call.noAnswer": "Codex 未发送 WebRTC 应答。",
    "call.noHandoff": "此版本的 Codex 无法将任务委托给你的聊天。",
    "call.noOpeningAck": "网关未确认通话开启请求。",
    "call.noTranscript": "有人说话时，此处会显示转写。",
    "call.noVoiceAck": "网关未确认请求的语音 ID。",
    "call.open": "已有语音通话正在进行。",
    "call.quota": "已达到 ChatGPT 语音用量上限。未切换引擎。",
    "call.reportedModel": "服务报告的模型：{model}",
    "call.requestedModel": "请求的模型：{model}",
    "call.requestedVoice": "请求的语音 ID：{voice}",
    "call.showAll": "展开全部 ▾",
    "call.speaking": "正在说话",
    "call.start": "启动 Live Voice",
    "call.transcript": "实时转写",
    "call.unmute": "取消麦克风静音",
    "call.you": "你",
    "catalog.denied": "目录查询被拒绝（401）。请检查连接。",
    "catalog.empty": "目录未返回任何语音。",
    "catalog.expired": "功能信息缓存已过期。",
    "catalog.expiresAt": "过期时间：",
    "catalog.loadFailed": "无法加载语音功能信息。",
    "catalog.loading": "正在加载语音功能信息…",
    "catalog.missingRoute": "此网关未提供功能查询接口。",
    "catalog.modelNotExposed": "未公开模型元数据。",
    "catalog.multilingual": "标准语音（多语言）",
    "catalog.notExposed": "未公开语音元数据。",
    "catalog.observedAt": "查询时间：",
    "catalog.paginationIncomplete": "模型分页结果不完整。",
    "catalog.paginationUnknown": "模型列表分页状态未知。",
    "catalog.paginationUnsupported": "不支持对模型列表分页。",
    "catalog.regionalHint": "语言标签表示语音的地区特点，并非唯一支持的语言。",
    "catalog.requestedModel": "配置的模型：{model} · 尚未经提供方确认",
    "catalog.unavailable": "语音目录不可用。",
    "catalog.unsupported": "不支持查询语音列表。",
    "catalog.voiceUnknown": "{voice} · 是否可按通话选择未知",
    "catalog.voiceUnsupported": "{voice} · 无法按通话选择",
    "handoff.codeOmitted": "（已省略代码块）",
    "handoff.disabled": "任务已关闭，请启用“在聊天中处理任务”。",
    "handoff.failed": "无法在聊天中完成任务。",
    "handoff.noChat": "要委托任务，请打开智能体的聊天并重新通话。",
    "handoff.noText": "智能体已完成，但没有可见回复。",
    "handoff.queued": "已排队：{request}",
    "handoff.request": "委托：{request}",
    "handoff.result": "结果：{result}",
    "handoff.resuming": "开始处理排队任务：{request}",
    "handoff.sendFailed": "无法将请求发送到聊天。",
    "handoff.server": "服务器上的智能体正在处理任务。",
    "handoff.smallTalk": "无需执行任务，语音将直接回复。",
    "handoff.stale": "排队任务已过期，未执行。",
    "handoff.streaming": "正在把智能体的回复发送给语音。",
    "handoff.toolFailed": "工具 {tool} 执行失败。",
    "handoff.unverified": "请求已发送，但无法确认结果。",
    "handoff.working": "正在聊天中处理任务…",
    "help.about": "关于：{topic}",
    "preferences.busy": "此网关已有正在进行的 Codex Live 通话。",
    "preferences.cancel": "取消",
    "preferences.confirmImport": "确认导入",
    "preferences.conflict": "语音偏好已在另一个窗口中更改，未重试此操作。",
    "preferences.default": "ChatGPT 默认语音",
    "preferences.denied": "网关拒绝访问语音偏好。",
    "preferences.import": "导入以前保存的语音偏好…",
    "preferences.importPending": "无法确认上次导入是否成功。请检查原智能体，或手动保存语音。",
    "preferences.importTarget": "仅为智能体 {agent} 导入语音 {voice}（来源：{source}）",
    "preferences.importUnavailable": "无法再为此智能体导入以前保存的语音偏好。",
    "preferences.legacyUnavailable": "当前目录中无法选择这个旧版语音。",
    "preferences.loading": "正在加载语音偏好…",
    "preferences.missingRoute": "此网关未提供语音偏好接口。",
    "preferences.noLegacy": "没有可导入的旧版 Codex 语音。",
    "preferences.notCatalogued": "{voice} · 不在当前目录中",
    "preferences.notLoaded": "未加载偏好设置",
    "preferences.ownerChanged": "网关或智能体的身份已变更，未重试此操作。",
    "preferences.readFailed": "无法读取语音偏好。",
    "preferences.refresh": "刷新功能信息",
    "preferences.reload": "重新加载语音偏好",
    "preferences.reset": "重置此智能体的语音偏好",
    "preferences.runtimeUnsupported": "此运行环境不支持为每次通话单独选择语音。",
    "preferences.save": "保存",
    "preferences.stored": "已保存的语音：{voice}",
    "preferences.temporary": "Hermes 语音选择仅临时生效，不会保存。",
    "preferences.unavailable": "此网关上的语音偏好不可用。",
    "preferences.unsupported": "此网关不支持该智能体或所选语音。",
    "preferences.writeFailed": "无法确认语音偏好已更改。",
    "preview.listen": "试听",
    "preview.quota": "会开启一次短暂的 ChatGPT 语音会话，可能计入语音额度。",
    "preview.quotaShort": "可能计入语音额度",
    "preview.stop": "停止试听",
    "preview.unavailable": "此语音暂不支持试听。",
    "session.active": "有效",
    "session.apiKey": "API 密钥",
    "session.codexMissing": "在网关上找不到 Codex CLI。",
    "session.copy": "复制",
    "session.copyCode": "复制代码",
    "session.copyLink": "复制链接",
    "session.enterCode": "2. 输入代码",
    "session.failed": "登录失败。",
    "session.help": "Live Voice 通过 Codex OAuth 使用 ChatGPT。请使用此处显示的链接和设备代码登录。要退出登录，请使用 Hermes Desktop 的提供商设置或运行 {command}。",
    "session.info": "关于登录",
    "session.none": "未登录",
    "session.openLink": "1. 打开链接",
    "session.pending": "等待确认…",
    "session.renew": "Codex 将续期",
    "session.restart": "重新登录",
    "session.signIn": "登录",
    "session.signOut": "退出登录",
    "session.signedIn": "已登录",
    "session.timeout": "登录代码在确认前已过期。",
    "session.title": "会话",
    "settings.activeAgent": "跟随当前窗口：{agent}",
    "settings.agent": "智能体",
    "settings.audio": "音频",
    "settings.autoAgent": "自动（当前窗口）",
    "settings.codexEngine": "通过 Codex 使用你的 ChatGPT 订阅。",
    "settings.engine": "语音引擎",
    "settings.fixedAgent": "固定智能体：{agent}",
    "settings.hostAgent": "主智能体",
    "settings.legacyEngine": "旧版语音引擎。",
    "settings.noHost": "无网关",
    "settings.pinnedUnavailable": "固定的智能体不在语音通话列表中。",
    "settings.uiLocale": "界面语言",
    "settings.uiLocaleAuto": "跟随桌面应用",
    "settings.uiLocaleHelp": "适用于已翻译的 Live Voice 控件和播放提示，不会更改对话语言或语音音色。",
    "settings.unverifiedAgent": "无法确认当前窗口的智能体。",
    "settings.voice": "语音",
    "settings.workHelp": "任务使用当前聊天的工具和模型。语音本身不执行任务。",
    "settings.workInChat": "在聊天中处理任务",
    "usage.day": "24 小时：{minutes} 分钟",
    "usage.measured": "在每次通话结束时记录用量。",
    "usage.nearLimit": "接近用量上限",
    "usage.refresh": "刷新用量",
    "usage.reset": "重置时间：{time}",
    "usage.rolling": "Live Voice（过去 5 小时）",
    "usage.title": "用量",
    "usage.used": "已用：{percent}",
    "usage.week": "7 天：{minutes} 分钟 · 通话：{calls} 次",
    "usage.weekly": "每周"
  }
}
// END GENERATED UI LOCALES

function uiLocaleFor(tag) {
  try {
    const { language, region, script } = new Intl.Locale(String(tag ?? '').replace(/_/g, '-'))
    if (language === 'zh') {
      if (script) return script === 'Hans' ? 'zh-Hans' : 'en'
      return !region || region === 'CN' || region === 'SG' ? 'zh-Hans' : 'en'
    }
    return Object.hasOwn(UI_LOCALES, language) ? language : 'en'
  } catch { return 'en' }
}

function uiMessage(locale, key, params = {}) {
  const messages = UI_LOCALES[uiLocaleFor(locale)]
  if (!Object.hasOwn(messages, key)) return key
  return messages[key].replace(/\{([a-z][a-zA-Z0-9]*)\}/g, (token, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : token)
}

function readUiLocaleChoice(storage) {
  const choice = storage.get(KEY_UI_LOCALE)
  return typeof choice === 'string' && Object.hasOwn(UI_LOCALES, choice) ? choice : 'auto'
}

function saveUiLocaleChoice(storage, choice) {
  if (typeof choice !== 'string' || (choice !== 'auto' && !Object.hasOwn(UI_LOCALES, choice))) return false
  storage.set(KEY_UI_LOCALE, choice)
  return true
}

function resolveUiLocale(storage, hostLocale) {
  const choice = readUiLocaleChoice(storage)
  return choice === 'auto' ? uiLocaleFor(hostLocale ?? globalThis.navigator?.language) : choice
}

function VoiceUiLocaleSelect({ choice, locale, onChange, style }) {
  return jsxs(Select, { value: choice, onValueChange: onChange, children: [
    jsx(SelectTrigger, { style, 'aria-label': uiMessage(locale, 'settings.uiLocale'), children: jsx(SelectValue, {}) }),
    jsxs(SelectContent, { children: [
      jsx(SelectItem, { value: 'auto', children: uiMessage(locale, 'settings.uiLocaleAuto') }),
      ...Object.entries(UI_LOCALE_NAMES).map(([id, name]) => jsx(SelectItem, { value: id, children: name }, id)),
    ] }),
  ] })
}

function VoicePreviewUnavailable({ locale }) {
  return jsx('div', { role: 'status', style: { fontSize: 11, color: 'var(--ui-text-tertiary)' },
    children: uiMessage(locale, 'preview.unavailable') })
}

function VoiceHelp({ locale, topic, text }) {
  if (!text) return null
  const label = uiMessage(locale, 'help.about', {topic})
  const style = { display: 'inline-grid', placeItems: 'center', width: 18, height: 18, padding: 0,
    flexShrink: 0, border: '1px solid var(--ui-stroke-secondary)', borderRadius: '50%',
    background: 'transparent', color: 'var(--ui-text-secondary)', fontSize: 11, cursor: 'help' }
  if (!sdk.Tip) return jsxs('details', { children: [
    jsx('summary', { style, title: text, 'aria-label': label, children: '?' }),
    jsx('div', { style: { whiteSpace: 'pre-line', fontSize: 11 }, children: text }),
  ] })
  return jsx(sdk.Tip, { label: text, side: 'top', hoverable: true,
    style: { maxWidth: 'min(260px, calc(100vw - 24px))', whiteSpace: 'pre-line', overflowWrap: 'anywhere' },
    children: jsx('button', { type: 'button', style, 'aria-label': label, children: '?' }),
  })
}

function VoicePreviewControl({ locale, endpoint, snapshot, voice, outputId, enabled, current }) {
  const attempt = useRef(null)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setBusy(false)
    setNotice(null)
    return () => { const prior = attempt.current; attempt.current = null; prior?.close() }
  }, [endpoint, voice, outputId, snapshot, enabled])
  if (!enabled) return jsx(VoicePreviewUnavailable, {locale})
  const start = () => {
    if (attempt.current || !current() || !endpoint?.isCurrent()) return
    setBusy(true)
    setNotice(null)
    const handle = startVoicePreview({endpoint, snapshot, voice, outputId, current}, key => {
      if (attempt.current !== handle) return
      attempt.current = null
      setBusy(false)
      setNotice(key)
    })
    attempt.current = handle
  }
  return jsxs('div', { children: [
    jsxs('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }, children: [
      jsx('span', { style: { fontSize: 10, color: 'var(--ui-text-secondary)' }, children: uiMessage(locale, 'preview.quotaShort') }),
      jsx(VoiceHelp, { locale, topic: uiMessage(locale, 'preview.listen'), text: uiMessage(locale, 'preview.quota') }),
      jsx(Button, { size: 'sm', variant: 'secondary', onClick: busy ? () => attempt.current?.close() : start,
        style: { marginInlineStart: 'auto', height: 28, paddingInline: 8, flexShrink: 0 },
        children: uiMessage(locale, busy ? 'preview.stop' : 'preview.listen') }),
    ] }),
    notice && jsx('div', { role: 'status', children: uiMessage(locale, notice) }),
  ] })
}

const LANGUAGE = (() => {
  const locale = String((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase()
  const primary = locale.replace(/_/g, '-').split('-', 1)[0]
  if (primary === 'de') return 'de'
  if (primary === 'es') return 'es'
  return 'en'
})()
const EN = LANGUAGE === 'en'
const DE = {
  'Agent error: ': 'Agentenfehler: ',
  'unknown': 'unbekannt',
  'Empty request.': 'Leere Anfrage.',
  'That request is already in progress in the chat; wait for its response.': 'Diese Anfrage wird im Chat bereits bearbeitet. Warte auf die Antwort.',
  'This call is not bound to that agent’s chat. Open the correct chat and restart the call.': 'Der Anruf ist nicht mit dem Chat dieses Agenten verbunden. Öffne den richtigen Chat und starte den Anruf neu.',
  'The original chat gateway is unavailable': 'Das Gateway des ursprünglichen Chats ist nicht verfügbar',
  'The request was sent to the chat, but this host cannot verify the result for this turn.': 'Die Anfrage wurde an den Chat gesendet, aber dieser Host kann die Antwort nicht diesem Gesprächsschritt zuordnen.',
  'Could not send to the chat: ': 'Konnte nicht an den Chat senden: ',
  'The agent is still working in the chat; tell the user the response will appear there shortly.': 'Der Agent arbeitet noch im Chat. Die Antwort erscheint in Kürze dort.',
  'The agent finished without visible text.': 'Der Agent hat ohne sichtbaren Text geantwortet.',
  '[The real agent is ALREADY working on this request in the user’s chat. Now say ONE very short sentence (at most 8 words) in THEIR language confirming that you are handling it; do not give any results yet.]': '[Der eigentliche Agent bearbeitet diese Anfrage BEREITS im Chat. Bestätige jetzt mit EINEM sehr kurzen Satz (höchstens 8 Wörter) in der Sprache des Nutzers, dass du dich darum kümmerst. Nenne noch keine Ergebnisse.]',
  'The tool ': 'Das Tool ', ' failed: ': ' ist fehlgeschlagen: ', '(code block omitted)': '(Codeblock ausgelassen)',
  'The user was just chatting, not asking for work. Reply briefly and naturally; if they were asking about something in progress, tell them you are still on it. Nothing to run.': 'Der Nutzer hat nur geplaudert und keine Aufgabe gestellt. Antworte kurz und natürlich. Falls nach einer laufenden Aufgabe gefragt wurde, sage, dass du noch daran arbeitest. Es ist nichts auszuführen.',
  'I cannot run that: "Work in the chat" is disabled. Ask the user to enable it in the mic settings.': 'Ich kann das nicht ausführen: „Im Chat arbeiten“ ist deaktiviert. Bitte aktiviere die Option in den Mikrofoneinstellungen.',
  'A task is already in progress. Tell the user this request is queued and will be sent to the chat when its turn comes.': 'Eine Aufgabe läuft bereits. Sage dem Nutzer, dass diese Anfrage in der Warteschlange steht und der Reihe nach an den Chat gesendet wird.',
  'The task could not be completed in the chat.': 'Die Aufgabe konnte im Chat nicht abgeschlossen werden.', 'result: ': 'Ergebnis: ',
  'Task result (answer the user with this, briefly and naturally): ': 'Aufgabenergebnis (antworte dem Nutzer kurz und natürlich damit): ',
  'The queued task went stale and was not run. Tell the user that if they still want it, to say it again and you will run it right away.': 'Die Aufgabe in der Warteschlange ist veraltet und wurde nicht ausgeführt. Bitte den Nutzer, sie erneut zu nennen, falls sie noch erledigt werden soll.',
  'disconnected': 'getrennt', 'failed': 'Fehlgeschlagen', 'closed': 'geschlossen',
}
const tr = (es, en, de) => LANGUAGE === 'de' ? (de || DE[en] || en) : (EN ? en : es)

const usageWindowLabel = (label, locale) => ['semanal', 'weekly'].includes(String(label).trim().toLowerCase())
  ? uiMessage(locale, 'usage.weekly') : label

// A POST to /api/plugins/talk-desktop/* that the dashboard does not route (backend half not
// loaded) falls into its GET-only SPA catch-all and comes back as a bare "Method Not Allowed"
// (405) or "Not Found" (404). Say what that means instead of leaking the raw status text.
const httpMessage = error => String(error?.message ?? error ?? '').trim()
  .replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/i, '')
const httpStatus = error => {
  const status = error?.statusCode ?? error?.status
  return Number(status ?? httpMessage(error).match(/^(?:HTTP\s+)?([1-5]\d\d)\b/i)?.[1])
}
const httpDetail = (error, statusPattern = '[1-5]\\d\\d') => {
  const detail = httpMessage(error).replace(new RegExp(`^(?:HTTP\\s+)?(?:${statusPattern})\\b[:\\s]*`, 'i'), '')
  try { return JSON.parse(detail)?.detail ?? detail } catch { return detail }
}
const bareRouteFailure = error => {
  const status = httpStatus(error)
  if (Number.isFinite(status) && status !== 404 && status !== 405) return false
  const detail = httpDetail(error, '404|405')
  if (!detail) return status === 404 || status === 405
  return ((!Number.isFinite(status) || status === 404) && /^not found$/i.test(detail)) ||
    ((!Number.isFinite(status) || status === 405) && /^method not allowed$/i.test(detail))
}
const backendHint = (error, locale) => {
  if (bareRouteFailure(error)) return uiMessage(locale, 'call.backendMissing')
  return httpMessage(error)
}

// Allowance de VOZ de Codex en desktop: ventana rolling de 5 horas, por plan.
// Fuente: learn.chatgpt.com/docs/pricing (Plus ~15-30 min; Pro 5x ~1-2.5 h; Pro 20x ilimitado).
const VOICE_CAP_MIN = plan => {
  const p = String(plan || '').toLowerCase()
  if (p.indexOf('plus') >= 0) return [15, 30]
  if (p.indexOf('business') >= 0 || p.indexOf('enterprise') >= 0 || p.indexOf('edu') >= 0) return [45, 45]
  if (p.indexOf('pro') >= 0) return [60, 150]
  return null
}
const SB = 'var(--popover-surface, #ffffff)'

const bus = {
  live: false, stage: 'idle', micLevel: 0, remoteLevel: 0, widget: false, err: '', muted: false,
  bands: [0, 0, 0, 0, 0, 0], remBands: [0, 0, 0, 0, 0, 0], transcriptRev: 0, spkUser: false, spkBot: false, botName: '',
  emit() {
    try {
      window.dispatchEvent(new CustomEvent('talk-desktop:state', { detail: {
        live: this.live, stage: this.stage, micLevel: this.micLevel, remoteLevel: this.remoteLevel, muted: this.muted,
        widget: this.widget, err: this.err, bands: this.bands, remBands: this.remBands,
        transcriptRev: this.transcriptRev, spkUser: this.spkUser, spkBot: this.spkBot
      } }))
    } catch {}
  },
  set(patch) { Object.assign(this, patch); this.emit() }
}

// ── transcripción de la sesión (compartida por widget y pane) ────────────────

let transcript = []
const _userTurns = new Map()
let liveAudioMs = 0
let _localCall = null
let _bumpTimer = null
function _bumpTranscript() {
  if (_bumpTimer) return
  _bumpTimer = setTimeout(() => { _bumpTimer = null; bus.set({ transcriptRev: (bus.transcriptRev || 0) + 1 }) }, 110)
}
function _lastOpen(role) {
  for (let i = transcript.length - 1; i >= Math.max(0, transcript.length - 6); i--) {
    if (transcript[i].role === role && !transcript[i].done) return transcript[i]
  }
  return null
}
function _recentOpen(role, now) {
  for (let i = transcript.length - 1; i >= Math.max(0, transcript.length - 6); i--) {
    const it = transcript[i]
    if (role === 'user' && it.role === 'bot') return null
    if (it.role === role) {
      if (it.done) return null
      return (now - (it.at || 0) < GAP_MS) ? it : null
    }
  }
  return null
}
// El lane v3 rota turnos y manda fragmentos (turn.done parciales con 1-2 palabras):
// NUNCA encoger ni cerrar un bubble por un turn.done (eso producía texto duplicado
// y "editándose"). Un bubble CONTINÚA mientras los deltas del mismo rol lleguen con
// menos de GAP_MS de separación (inmune a ráfagas); si no, se abre uno nuevo.
// IDLE_MS solo controla el brillo (done=false pinta al 72%).
const GAP_MS = 3500
const IDLE_MS = 8000
function _push(role, text, done) {
  transcript.push({ role: role, text: text, done: !!done, at: Date.now() })
  if (transcript.length > 240) transcript = transcript.slice(-240)
  _bumpTranscript()
}
function _sealUserTranscript() {
  const last = transcript.findLast(m => m.role === 'user')
  if (!last) return
  last.done = true
}
function _rememberUserTurn(turn, now = Date.now()) {
  if (typeof turn.id !== 'string' || !turn.id) return
  _userTurns.delete(turn.id)
  const text = typeof turn.transcript === 'string' ? turn.transcript.trim() : ''
  if (!text || text.length > 600) return
  _userTurns.set(turn.id, {text, at: now})
  if (_userTurns.size > 8) _userTurns.delete(_userTurns.keys().next().value)
}
function _delegationTurnText(turnId, now = Date.now()) {
  const turn = typeof turnId === 'string' && _userTurns.get(turnId)
  return turn && now >= turn.at && now - turn.at <= 4500 ? turn.text : ''
}
function pushTranscript(role, text) {
  const raw = String(text == null ? '' : text)
  if (role === 'bot' && raw.trim()) _sealUserTranscript()
  const now = Date.now()
  const open = role === 'bot' ? _recentOpen('bot', now) : null
  if (open) { open.text += raw; open.at = now; _bumpTranscript(); return }
  const t = raw.trim()
  if (!t) return
  _push(role, t, role !== 'bot')
}
function pushUserDelta(text) {
  const raw = String(text == null ? '' : text)
  if (!raw) return
  const now = Date.now()
  const openU = _recentOpen('user', now)
  if (openU) { openU.text += raw; openU.at = now; _bumpTranscript(); return }
  _push('user', raw, false)
}

function finalizeUser(finalText) {
  const t = String(finalText == null ? '' : finalText).trim()
  if (!t) return
  const open = _recentOpen('user', Date.now())
  if (open) {
    const partial = String(open.text || '').trim()
    if (t.length > partial.length && t.startsWith(partial)) { open.text = t; open.at = Date.now(); _bumpTranscript() }
    return
  }
  // A final with no matching open bubble can be delayed. Do not treat it as handoff context.
  if (transcript.findLast(m => m.role === 'user')?.text.trim() === t) return
  _push('user', t, true)
}

function endBotTranscript(finalText) {
  const t = String(finalText == null ? '' : finalText).trim()
  if (!t) return
  _sealUserTranscript()
  const open = _recentOpen('bot', Date.now()) || _lastOpen('bot')
  if (open) {
    if (t.length > String(open.text || '').length) { open.text = t; open.at = Date.now(); _bumpTranscript() }
    return
  }
  _push('bot', t, true)
}
function clearTranscript() { transcript = []; _userTurns.clear(); _bumpTranscript() }

const sleep = ms => new Promise(r => setTimeout(r, ms))
const atomValue = atom => typeof atom?.get === 'function' ? atom.get() : atom
const voiceRouteError = (locale) => new Error(uiMessage(locale, 'call.gatewayLost'), {cause: 'voice-route'})
const validVoiceProfile = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
const PREFERENCES = '/v1/preferences'

function bindVoiceRest(profile, scope) {
  const state = host?.state ?? {}
  const focused = atomValue(state.focusedSessionOwner)
  const activeConnection = atomValue(state.connectionId)
  const ambient = activeConnection ?? null
  const gateway = host?.getGateway?.()
  const gatewayState = atomValue(state.gateway)
  const ambientProfile = atomValue(state.profile) || 'default'
  // The legacy, hidden preview retains its original routing. Product paths
  // always supply an explicit scope; null is not a request to rediscover it.
  const connectionId = scope ? scope.connectionId : (profile && focused?.profile === profile ? focused.connectionId : ambient) ?? null
  const target = profile || ambientProfile
  const bridge = window.hermesDesktop
  const api = bridge?.api
  if (typeof api !== 'function' || !validVoiceProfile(target) ||
      (connectionId !== null && (typeof connectionId !== 'string' || !connectionId))) throw voiceRouteError()
  const confirmProfile = target === 'default' ? undefined : target
  const preferencePath = confirmProfile ? `${PREFERENCES}?profile=${encodeURIComponent(confirmProfile)}` : PREFERENCES
  let revoked = false
  const isCurrent = () => !revoked && (connectionId !== null || (atomValue(state.connectionId) === activeConnection &&
    (atomValue(state.profile) || 'default') === ambientProfile && host?.getGateway?.() === gateway && atomValue(state.gateway) === gatewayState))
  // The SDK's ctx.rest re-resolves the active route on every call. Use the same
  // authenticated Electron bridge with an immutable destination and only our own paths.
  const paths = new Set(['/session', '/tool', '/voice/usage/report', '/codexlive/session', '/codexlive/stop', '/codexlive/interrupt'])
  const rest = (suffix, { method, body, timeoutMs }) => {
    if (!isCurrent()) throw voiceRouteError()
    const read = suffix === '/status' || suffix === '/v1/capabilities' || suffix === '/v1/capabilities?refresh=true' || suffix === preferencePath
    const allowed = (read && method === 'GET' && body === undefined) ||
      (suffix === PREFERENCES && method === 'PUT' && body) || (method === 'POST' && paths.has(suffix))
    if (!allowed) throw new Error('Unsupported voice route')
    return api.call(bridge, { path: '/api/plugins/talk-desktop' + suffix, method, body, timeoutMs, profile: target, connectionId })
  }
  return { profile: target, connection: connectionId ?? 'local', connectionId, gateway, gatewayState,
    ambientProfile, confirmProfile, preferencePath, rest, isCurrent, revoke: () => { revoked = true } }
}

function voiceEndpoint(selection) {
  const state = host?.state ?? {}
  const activeConnection = atomValue(state.connectionId)
  const ambient = activeConnection ?? null
  const ambientProfile = atomValue(state.profile) || 'default'
  const connecting = state.connectionId != null && activeConnection === undefined
  if (selection) {
    if (connecting) throw voiceRouteError()
    return bindVoiceRest(selection === SENTINEL_HOST ? ambientProfile : selection, { connectionId: ambient })
  }
  const focused = atomValue(state.focusedSessionOwner)
  const focusedId = atomValue(state.focusedSessionId)
  if (focused && validVoiceProfile(focused.profile) && typeof focused.connectionId === 'string' && focused.connectionId) {
    return bindVoiceRest(focused.profile, { connectionId: focused.connectionId })
  }
  if (focused?.connectionId === null && activeConnection === null && focused.profile === ambientProfile) {
    return bindVoiceRest(ambientProfile, { connectionId: null })
  }
  // Legacy SDKs had one implicit route. They cannot prove that a differing
  // focused profile is on that route, and a modern, unowned chat must not fall through.
  const legacyProfile = atomValue(state.focusedSessionProfile)
  if (connecting || (focusedId && state.focusedSessionOwner != null) || (legacyProfile && legacyProfile !== ambientProfile)) throw voiceRouteError()
  return bindVoiceRest(ambientProfile, { connectionId: ambient })
}

function listenVoiceRouting(fn) {
  const state = host?.state ?? {}
  const unsubs = [state.connectionId, state.profile, state.gateway, state.focusedSessionOwner, state.focusedSessionProfile,
    state.focusedSessionId].map(atom => atom?.listen ? atom.listen(fn) : atom?.subscribe?.(fn))
  return () => { for (const unsub of unsubs) unsub?.() }
}

const fenceImplicitVoiceRoute = endpoint => endpoint.connectionId === null
  ? listenVoiceRouting(() => { if (!endpoint.isCurrent()) endpoint.revoke() }) : () => {}

function captureCall(profile, endpoint = null) {
  const state = host?.state ?? {}
  const get = atom => typeof atom?.get === 'function' ? atom.get() : atom
  const activeProfile = () => String(get(state.profile) || 'default')
  const activeConnection = () => String(get(state.connectionId) || 'local')
  const gateway = host?.getGateway?.()
  const connection = activeConnection(), gatewayProfile = activeProfile()
  const focused = get(state.focusedSessionOwner)
  const sid = String(get(state.focusedSessionId ?? state.activeSessionId) || '')
  const chatProfile = focused?.profile || get(state.focusedSessionProfile) ||
    (sid === get(state.activeSessionId) ? gatewayProfile : '')
  const chatConnection = focused?.connectionId || connection
  const scopedChat = typeof focused?.connectionId === 'string' && focused.connectionId
  const localChat = focused?.connectionId === null && get(state.connectionId) === null
  const call = {
    chat: null, rest: endpoint?.rest, closed: false, handoff: 'client', delegating: null, busy: false, uiLocale: 'en',
    queue: [], lastAppendedId: '', cancelDelegation: null,
  }
  if (!sid || (state.focusedSessionOwner && !scopedChat && !localChat) || chatConnection !== (endpoint?.connection ?? connection) ||
      chatProfile !== (endpoint?.profile ?? (profile || gatewayProfile))) return call
  if (scopedChat && typeof host.profileRoutes === 'function' && typeof host.requestProfile === 'function') {
    let routes
    try { routes = host.profileRoutes() } catch { return call }
    const route = Promise.resolve(routes).then(routes => {
      const matches = routes.filter(r => r.connectionId === chatConnection && r.profile === chatProfile)
      return matches.length === 1 ? matches[0] : null
    }).catch(() => null)
    const request = async (...args) => {
      const ownerRoute = await route
      if (call.closed || !ownerRoute) throw new Error(tr('El gateway del chat original no está disponible', 'The original chat gateway is unavailable'))
      return host.requestProfile(ownerRoute, ...args)
    }
    call.chat = { sid, profile: chatProfile, connection: chatConnection, request }
  } else if (gateway && chatConnection === connection && chatProfile === gatewayProfile) {
    const request = (...args) => {
      // A shared socket can change profile without reconnecting. Never fall
      // back to the SDK's dynamic request when a pinned route is unavailable.
      if (connection !== activeConnection() || gatewayProfile !== activeProfile() || gateway !== host.getGateway()) {
        throw new Error(tr('El gateway del chat original no está disponible', 'The original chat gateway is unavailable'))
      }
      return gateway.request(...args)
    }
    call.chat = { sid, profile: chatProfile, connection: chatConnection, request }
  }
  return call
}

// Voz → Chat: envía la petición al chat ENFOCADO (el agente real responde ahí,
// streaming visible en la ventana) y devuelve el texto de la respuesta para leerlo.
const _voiceNote = () => LANGUAGE === 'de' ? '[Stimme] Antworte kurz und natürlich in der Sprache des Nutzers, damit die Antwort vorgelesen werden kann (2–4 Sätze, kein Markdown und keine Listen). Der Text ist diktiert und kann Fehler enthalten; folge der zuletzt geäußerten Absicht. Behaupte nicht, etwas sei erledigt, bevor es tatsächlich erledigt ist.\n\n' : (EN
  ? '[voice] Reply briefly and naturally in the user’s language so it can be READ ALOUD (2-4 sentences, no markdown or lists). The text is dictated and may contain errors, use the latest intent. Do not claim something is done before it actually is.\n\n'
  : '[voz] Responde breve y natural en el idioma del usuario para LEER EN VOZ ALTA (2-4 frases, sin markdown ni listas). El texto es dictado y puede tener errores; usa la última intención. No afirmes que algo quedó hecho antes de hacerlo.\n\n')

const _isUnknownParamError = e => {
  const code = e && (e.code != null ? e.code : (e.data || {}).code)
  const msg = String((e && (e.message || e)) || '')
  return code === 4000 || /\b4000\b|extra|not permitted|unexpected|unknown (param|field|key)|surface/i.test(msg)
}

async function delegateToChat(text, voiceContext, call, onNotice) {
  const req = String(text || '').trim()
  if (!req) {
    onNotice?.('handoff.sendFailed')
    return tr('Petición vacía.', 'Empty request.')
  }
  if (call.closed) return ''
  if (call.delegating && call.delegating.text === req && Date.now() - call.delegating.at < 30000) {
    onNotice?.('handoff.working')
    return tr('Esa petición ya está en curso en el chat; espera su respuesta.', 'That request is already in progress in the chat; wait for its response.')
  }
  if (!call.chat) {
    onNotice?.('handoff.noChat')
    return tr('La llamada no está vinculada al chat de ese agente. Abre el chat correcto y reinicia la llamada.', 'This call is not bound to that agent’s chat. Open the correct chat and restart the call.')
  }
  const { sid, profile, connection, request } = call.chat
  call.delegating = { text: req, at: Date.now() }
  pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.working'))
  let acc = ''
  let settled = false
  let finalText = ''
  let errText = ''
  let admission
  let userRow
  let submitted = false
  const early = []
  const unsubs = []
  const unsubscribe = () => { for (const u of unsubs.splice(0)) { try { u() } catch {} } }
  call.cancelDelegation = unsubscribe
  try {
    try {
      if (host && typeof host.onEvent === 'function') {
        const evSid = ev => String((ev && (ev.session_id != null ? ev.session_id : (ev.sessionId != null ? ev.sessionId : ((ev.payload || {}).session_id || (ev.payload || {}).sessionId)))) || '')
        const same = ev => !call.closed && evSid(ev) === sid &&
          (!ev?.profile || ev.profile === profile) && (ev?.connectionId || 'local') === connection
        const evText = ev => String((ev && (ev.text != null ? ev.text : (ev.display != null ? ev.display : ((ev.payload || {}).text != null ? (ev.payload || {}).text : ((ev.payload || {}).display || ''))))) || '')
        const accept = (type, ev, consume) => {
          const persisted = ev.payload?.persisted_turn
          const matched = admission ? ev.admission_id === admission : ev.profile === profile && userRow != null &&
            (persisted?.user_row_id === userRow || persisted?.user_row_ids?.includes(userRow))
          if (!settled && !call.closed && matched && (!ev.replayed || type === 'message.complete')) consume(ev)
        }
        const listen = (type, consume) => host.onEvent(type, ev => {
          if (settled || !same(ev)) return
          if (submitted) accept(type, ev, consume)
          else {
            if (early.length >= 128) early.shift()
            early.push(() => accept(type, ev, consume))
          }
        })
        unsubs.push(listen('message.delta', ev => {
          const piece = ev?.delta ?? ev?.payload?.delta ?? ev?.text
          if (typeof piece === 'string') acc += piece
        }))
        unsubs.push(listen('message.complete', ev => {
          settled = true
          finalText = evText(ev)
        }))
        unsubs.push(listen('error', ev => {
          settled = true
          errText = tr('Error del agente: ', 'Agent error: ') + String((ev && (ev.message || ev.error || (ev.payload || {}).message)) || tr('desconocido', 'unknown'))
        }))
      }
      // Hosts con superficie voice-live agregan su propia nota de voz SOLO al input del modelo:
      // la burbuja del usuario queda con lo que dijo. Hosts viejos rechazan el campo (params
      // extra=forbid) y ahí caemos al prefijo de siempre.
      let receipt
      try {
        receipt = await request('prompt.submit', { session_id: sid, text: req, surface: 'voice-live', ...(voiceContext ? { voice_context: voiceContext } : {}) })
      } catch (e) {
        if (!_isUnknownParamError(e)) throw e
        if (call.closed) return ''
        early.length = 0
        receipt = await request('prompt.submit', { session_id: sid, text: _voiceNote() + req })
      }
      admission = receipt?.admission_id
      userRow = receipt?.user_row_id
      if (!admission && userRow == null) {
        onNotice?.('handoff.unverified')
        return tr('Envié la petición al chat, pero este host no puede verificar el resultado de este turno.', 'The request was sent to the chat, but this host cannot verify the result for this turn.')
      }
      submitted = true
      for (const event of early.splice(0)) event()
    } catch (e) {
      onNotice?.('handoff.sendFailed')
      return tr('No se pudo enviar al chat: ', 'Could not send to the chat: ') + String((e && e.message) || e || 'error')
    }
    const t0 = Date.now()
    while (!call.closed && !settled && Date.now() - t0 < 240000) await sleep(300)
    if (call.closed) return ''
    if (!settled) {
      onNotice?.('handoff.working')
      return tr('El agente sigue trabajando en el chat; avísale al usuario que la respuesta aparecerá ahí en un momento.', 'The agent is still working in the chat; tell the user the response will appear there shortly.')
    }
    const out = (errText || finalText || acc).trim()
    if (errText) onNotice?.('handoff.failed')
    else if (!out) onNotice?.('handoff.noText')
    return out || tr('El agente terminó sin texto visible.', 'The agent finished without visible text.')
  } finally {
    call.delegating = null
    call.cancelDelegation = null
    unsubscribe()
  }
}

async function runVoiceTool(ctx, callId, name, args, dc, call) {
  if (call.closed) return
  pushTranscript('tool', '· ' + name + ' ' + JSON.stringify(args || {}).slice(0, 100))
  let output = ''
  let notice = null
  if (name === 'send_to_chat') {
    // ack hablado: confirmación breve mientras el chat trabaja
    try {
      dc.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text: tr('[El agente real YA está trabajando en el chat del usuario con esta petición. Ahora dile al usuario UNA sola frase muy breve (máximo 8 palabras) en SU idioma confirmando que lo estás gestionando; no des resultados aún.]', '[The real agent is ALREADY working on this request in the user’s chat. Now say ONE very short sentence (at most 8 words) in THEIR language confirming that you are handling it; do not give any results yet.]', '[Der eigentliche Agent bearbeitet diese Anfrage BEREITS im Chat. Sage jetzt EINEN sehr kurzen Satz (höchstens 8 Wörter) in der Sprache des Nutzers, dass du dich darum kümmerst. Nenne noch keine Ergebnisse.]') }] } }))
      dc.send(JSON.stringify({ type: 'response.create' }))
    } catch {}
    output = (await delegateToChat(String((args && (args.request || args.text)) || ''), '', call, key => { notice = key })).slice(0, 4000)
  } else {
    try {
      const r = await call.rest('/tool', { method: 'POST', body: { language: LANGUAGE, name: name, arguments: args || {} }, timeoutMs: 125000 })
      output = (r && r.output) || ''
    } catch (e) {
      notice = 'handoff.toolFailed'
      output = tr('La herramienta ', 'The tool ') + name + tr(' falló: ', ' failed: ') + String((e && e.message) || e).slice(0, 160)
    }
  }
  if (call.closed) return
  if (notice) pushTranscript('sys', uiMessage(call.uiLocale, notice, {tool: name}))
  else pushTranscript('tool', '→ ' + String(output).slice(0, 400))
  try {
    dc.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: callId, output: String(output) } }))
    dc.send(JSON.stringify({ type: 'response.create' }))
  } catch {}
}

// Delegación nativa del lane v3: el modelo de voz delega una tarea al cliente.
// Con "Trabajar en el chat" la ejecutamos en la ventana enfocada y devolvemos el
// resultado por delegation.context.append (el modelo lo lee en voz alta).
function _isJunkDelegation(t) {
  const s = String(t || '').trim()
  if (!s) return true
  if (s.length > 90) return false
  const toks = s.toLowerCase().replace(/[¿?¡!.,;:…()"'«»]/g, ' ').split(/\s+/).filter(Boolean)
  if (!toks.length) return true
  const fill = new Set(['hola', 'hello', 'hey', 'dale', 'ya', 'bueno', 'bien', 'si', 'sí', 'no', 'nope', 'aló', 'alo', 'holi', 'eh', 'emm', 'mmm', 'ah', 'ahá', 'ajá', 'aja', 'ok', 'okay', 'listo', 'perfecto', 'gracias', 'thanks', 'eso', 'mismo', 'y', 'qué', 'que', 'pasó', 'paso', 'final', 'me', 'escuchas', 'estás', 'estas', 'ahí', 'ahi', 'verá', 'vera', 'oye', 'pues', 'onda', 'po'])
  const n = toks.filter(w => fill.has(w)).length
  return n / toks.length >= 0.8
}

function _plainForVoice(t, omittedCode = tr('(bloque de código omitido)', '(code block omitted)')) {
  let s = String(t || '')
  s = s.replace(/```[\s\S]*?```/g, () => ' ' + omittedCode + ' ')
  s = s.replace(/`([^`]*)`/g, '$1')
  s = s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1')
  s = s.replace(/^#{1,6}\s+/gm, '')
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  s = s.replace(/\n{3,}/g, '\n\n')
  return s.trim()
}

function _delegationVoiceContext(request, turnId, now = Date.now()) {
  const original = _delegationTurnText(turnId, now)
  if (!original) return ''
  const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const spoken = normalize(original)
  const tail = normalize(request)
  // Frameless V3 can delegate only the last segment of the current utterance.
  // Send a matching recent utterance as context, not as another task.
  return tail.length >= 12 && spoken.endsWith(' ' + tail) ? 'User: ' + original : ''
}

function _delegRespond(dc, itemId, text, channel) {
  try {
    // Match Codex's 500-byte append limit. The ordered channel preserves the
    // pieces, and iterating by code point keeps UTF-8 characters intact.
    const encoder = new TextEncoder()
    const send = piece => dc.send(JSON.stringify({ type: 'delegation.context.append', delegation_item_id: itemId,
      ...(channel ? {channel} : {}), content: [{ type: 'input_text', text: piece }] }))
    let piece = '', bytes = 0
    for (const char of String(text || '')) {
      const size = encoder.encode(char).length
      if (bytes + size > 500) { send(piece); piece = ''; bytes = 0 }
      piece += char
      bytes += size
    }
    send(piece)
  } catch {}
}

function _chatWorkAllowed(ctx, dc, itemId, call) {
  if ((ctx.storage.get(KEY_CHAT) || '1') !== '0') return true
  pushTranscript('sys', uiMessage(call.uiLocale, 'handoff.disabled'))
  _delegRespond(dc, itemId, tr('No puedo ejecutar tareas: "Trabajar en el chat" está desactivado. Pídele al usuario que lo active en la configuración del micrófono.', 'I cannot run that: "Work in the chat" is disabled. Ask the user to enable it in the mic settings.'))
  return false
}

function handleDelegation(ctx, msg, dc, call) {
  if (call.closed) return
  const item = (msg && msg.item) || {}
  const itemId = String(item.id || '')
  const turnId = item.user_bidi_turn_id
  let req = ''
  try {
    if (Array.isArray(item.content)) req = item.content.map(c => (c && c.text) || '').join('')
  } catch {}
  req = String(req || '').trim()
  if (!req) req = _delegationTurnText(turnId)
  pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.request', {request: (req || '…').slice(0, 180)}))
  if (call.handoff === 'server') {
    pushTranscript('sys', uiMessage(call.uiLocale, 'handoff.server'))
    return
  }
  if (_isJunkDelegation(req)) {
    pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.smallTalk'))
    _delegRespond(dc, itemId, tr('El usuario solo estaba conversando, no pidiendo trabajo. Responde tú breve y natural; si te estaba preguntando por algo en curso, dile que sigues en eso. No hay nada que ejecutar.', 'The user was just chatting, not asking for work. Reply briefly and naturally; if they were asking about something in progress, tell them you are still on it. Nothing to run.'))
    return
  }
  if (!_chatWorkAllowed(ctx, dc, itemId, call)) return
  const voiceContext = _delegationVoiceContext(req, turnId)
  if (call.busy) {
    call.queue.push({ req, itemId, voiceContext, at: Date.now() })
    pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.queued', {request: req.slice(0, 100)}))
    _delegRespond(dc, itemId, tr('Ya hay una tarea en curso. Dile al usuario que esta petición está en cola y se enviará al chat cuando le toque.', 'A task is already in progress. Tell the user this request is queued and will be sent to the chat when its turn comes.'))
    return
  }
  _runDelegation(ctx, dc, itemId, req, voiceContext, call)
}

function _runDelegation(ctx, dc, itemId, req, voiceContext, call) {
  call.busy = true
  ;(async () => {
    let out = ''
    let notice = null
    try { out = await delegateToChat(req, voiceContext, call, key => { notice = key }) } catch (e) { out = '' }
    if (call.closed) return
    out = String(out || '').trim()
    const status = !call.chat ? 'handoff.noChat' : notice || (!out ? 'handoff.failed' : null)
    // Keep the model-facing text unchanged; only the transcript uses the interface locale.
    const forVoice = _plainForVoice(out || tr('La tarea no pudo completarse en el chat.', 'The task could not be completed in the chat.'))
    if (status) pushTranscript('sys', uiMessage(call.uiLocale, status))
    else {
      const result = _plainForVoice(out, uiMessage(call.uiLocale, 'handoff.codeOmitted')).slice(0, 160)
      pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.result', {result}))
    }
    _delegRespond(dc, itemId, tr('Resultado de la tarea (respóndele al usuario con esto, breve y natural): ', 'Task result (answer the user with this, briefly and naturally): ') + forVoice, 'speakable')
  })().catch(() => {}).then(() => {
    call.busy = false
    if (call.closed) return
    for (let q; (q = call.queue.shift());) {
      if (!_chatWorkAllowed(ctx, dc, q.itemId, call)) continue
      if (Date.now() - q.at < 600000) {
        pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.resuming', {request: q.req.slice(0, 100)}))
        _runDelegation(ctx, dc, q.itemId, q.req, q.voiceContext, call)
        return
      }
      pushTranscript('sys', uiMessage(call.uiLocale, 'handoff.stale'))
      _delegRespond(dc, q.itemId, tr('La tarea en cola quedó obsoleta y no se ejecutó. Dile al usuario que si todavía la quiere, la repita y la ejecutas al tiro.', 'The queued task went stale and was not run. Tell the user that if they still want it, to say it again and you will run it right away.'))
    }
  })
}

// ── Barge-in (estado de módulo: lo escriben los eventos y lo lee el medidor) ──
let currentBotTurnId = ''
let _lastBargeAt = 0
let _liveRefs = null  // { pc, audioEl, rest, threadId } — set por startLive

function doBargeIn(buffer) {
  const now = Date.now()
  if (now - _lastBargeAt < 1200) return
  if (bus.muted) return  // con el mic silenciado no hay barge-in que hacer
  _lastBargeAt = now
  buffer.interrupted = true
  const refs = _liveRefs
  const hadTurn = !!currentBotTurnId
  try {
    if (refs && refs.pc) refs.pc.getSenders().forEach(s => { if (s.track && s.track.kind === 'audio') s.track.enabled = true })
  } catch {}
  try { if (refs && refs.audioEl) { refs.audioEl.pause(); refs.audioEl.currentTime = 0; refs.audioEl.play().catch(() => {}) } } catch {}
  bus.set({ spkBot: false, remoteLevel: 0, remBands: null })
  pushTranscript('sys', uiMessage(_localCall?.uiLocale, 'call.interrupted'))
  if (!refs?.threadId || !hadTurn) return
  const tid = currentBotTurnId
  currentBotTurnId = ''
  ;(async () => {
    try { await refs.rest('/codexlive/interrupt', { method: 'POST', body: { threadId: refs.threadId, turnId: tid }, timeoutMs: 8000 }) } catch {}
  })()
}

function attachRemoteAudio(event, outputId, onEnded) {
  const { track } = event
  if (track?.kind !== 'audio' || track.readyState === 'ended') return null
  const stream = event.streams?.[0] ?? new MediaStream([track])
  const element = new Audio()
  element.playsInline = true
  element.srcObject = stream
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    track.removeEventListener?.('ended', ended)
    try { element.pause() } finally { element.srcObject = null }
  }
  const ended = () => {
    if (disposed) return
    try { dispose() } finally { onEnded?.() }
  }
  const retired = () => {
    if (track.readyState === 'ended') ended()
    return disposed
  }
  track.addEventListener?.('ended', ended, { once: true })
  const ready = (async () => {
    // Let the call retire its old element and claim this binding before playback.
    await Promise.resolve()
    if (retired()) return 'disposed'
    if (outputId) {
      try { await element.setSinkId(outputId) }
      catch { return retired() ? 'disposed' : 'output' }
    }
    if (retired()) return 'disposed'
    try { await element.play() }
    catch { return retired() ? 'disposed' : 'playback' }
    return retired() ? 'disposed' : 'playing'
  })()
  return { stream, element, ready, receiver: event.receiver, dispose }
}

function startVoicePreview({endpoint, snapshot, voice, outputId, current}, finished) {
  let closed = false, openingId, threadId, audioContext, destination, peer, clip, binding, remote
  let timer, meter, meterNodes = [], unlisten, confirmed = false, sent = false, heard = false
  const clearMeter = () => {
    clearInterval(meter)
    for (const node of meterNodes) { try { node.disconnect() } catch {} }
    meterNodes = []
  }
  const stop = body => Promise.resolve().then(() => endpoint.rest('/codexlive/stop', {
    method: 'POST', body, timeoutMs: 6000,
  })).catch(() => {})
  const close = key => {
    if (closed) return
    closed = true
    clearTimeout(timer)
    clearMeter()
    unlisten?.()
    try { binding?.dispose() } catch {}
    try { clip?.stop() } catch {}
    try { destination?.stream.getTracks().forEach(track => track.stop()) } catch {}
    try { remote?.track.stop() } catch {}
    try { peer?.close() } catch {}
    try { audioContext?.close().catch(() => {}) } catch {}
    const stopped = openingId ? stop(threadId ? {threadId} : {openingId}) : Promise.resolve()
    stopped.finally(() => finished(key || null))
  }
  const active = () => {
    if (!closed && (!current() || !endpoint.isCurrent())) close()
    return !closed
  }
  const attach = () => {
    if (!confirmed || !remote || !active()) return
    clearMeter()
    binding?.dispose()
    const next = binding = attachRemoteAudio(remote, outputId, () => close(heard ? null : 'preview.unavailable'))
    next?.ready.then(state => {
      if (!active() || binding !== next) return
      if (state === 'output') return close('audio.outputUnavailable')
      if (state === 'playback') return close('preview.unavailable')
      if (state !== 'playing') return
      const source = audioContext.createMediaStreamSource(next.stream)
      const analyser = audioContext.createAnalyser()
      const mute = audioContext.createGain()
      meterNodes = [source, analyser, mute]
      mute.gain.value = 0
      analyser.fftSize = 2048
      source.connect(analyser); analyser.connect(mute); mute.connect(audioContext.destination)
      const pcm = new Float32Array(analyser.fftSize)
      let firstAudio, lastAudio, voicedFrames = 0
      meter = setInterval(() => {
        if (!active() || binding !== next || next.element.paused || !sent) return
        const now = performance.now()
        analyser.getFloatTimeDomainData(pcm)
        let energy = 0
        for (const x of pcm) energy += x * x
        if (energy / pcm.length > 0.000064) {
          firstAudio ??= now
          lastAudio = now
          if (++voicedFrames >= 3) heard = true
        }
        if (heard && lastAudio != null && (now - lastAudio >= 700 || now - firstAudio >= 8000)) close()
      }, 50)
    }).catch(() => close('preview.unavailable'))
  }
  const onMessage = event => {
    if (!active()) return
    let message
    try { message = JSON.parse(event.data) } catch { return }
    if (message?.type === 'delegation.created' || message?.type === 'error') return close('preview.unavailable')
  }
  void (async () => {
    try {
      timer = setTimeout(() => close(heard ? null : 'preview.unavailable'), 20000)
      unlisten = listenVoiceRouting(active)
      audioContext = new AudioContext()
      await audioContext.resume()
      if (!active()) return
      destination = audioContext.createMediaStreamDestination()
      peer = new RTCPeerConnection()
      peer.addTrack(destination.stream.getAudioTracks()[0], destination.stream)
      const channel = peer.createDataChannel('oai-events')
      channel.onmessage = onMessage
      peer.ondatachannel = event => { event.channel.onmessage = onMessage }
      peer.ontrack = event => {
        if (!active()) { event.track.stop(); return }
        if (event.track.kind !== 'audio') return
        const previous = remote?.track
        remote = event
        attach()
        if (previous && previous !== event.track) previous.stop()
      }
      const offer = await peer.createOffer()
      if (!active()) return
      await peer.setLocalDescription(offer)
      if (!active()) return
      openingId = crypto.randomUUID()
      const result = await endpoint.rest('/codexlive/session', { method: 'POST', timeoutMs: 20000, body: {
        ...(endpoint.confirmProfile ? {profile: endpoint.confirmProfile} : {}), openingId, offer: offer.sdp,
        preferenceOwnerId: snapshot.ownerId, preferenceRevision: snapshot.revision, previewVoiceId: voice,
      } })
      if (!active()) return
      if (result?.preview !== true || result.openingAck !== true || result.requestedVoiceId !== voice ||
          !validVoiceId(result.threadId) || typeof result.answer !== 'string' || !result.answer ||
          typeof result.stimulus !== 'string' || result.stimulus.length > 88000) throw new Error('Invalid preview receipt')
      threadId = result.threadId
      const decoded = await audioContext.decodeAudioData(Uint8Array.from(atob(result.stimulus), c => c.charCodeAt(0)).buffer)
      if (!active()) return
      if (!(decoded.duration > 0 && decoded.duration < 8)) throw new Error('Invalid preview stimulus')
      await peer.setRemoteDescription({type: 'answer', sdp: result.answer})
      if (!active()) return
      await confirmCodexOpening(endpoint, result, openingId)
      if (!active()) return
      confirmed = true
      attach()
      const playInput = () => {
        if (!active() || sent || peer.connectionState !== 'connected' || channel.readyState !== 'open') return
        clip = audioContext.createBufferSource()
        clip.buffer = decoded
        clip.connect(destination)
        sent = true
        clip.start()
      }
      channel.onopen = playInput
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'failed') close('preview.unavailable')
        else playInput()
      }
      playInput()
    } catch (error) {
      close(voicePreferenceCode(error) === 'LIVE_BUSY' ? voicePreferenceMessageKey(error, 'read') : 'preview.unavailable')
    }
  })()
  return {close: () => close()}
}

function handleRealtimeEvent(msg, dc, ctx, call) {
  if (call.closed) return
  const t = msg && msg.type
  if (!t) return
  // ── Codex Live-1: protocolo v3/frameless ──
  if (t === 'session.started' || t === 'session.updated') {
    const model = msg.session?.model
    if (typeof model === 'string' && /^gpt-[a-z0-9.-]{1,55}$/.test(model)) {
      pushTranscript('sys', uiMessage(call.uiLocale, 'call.reportedModel', {model}))
    }
    return
  }
  if (t === 'input_transcript.added') { const tx = (msg.item || {}).text; if (tx) pushUserDelta(tx); return }
  if (t === 'output_transcript.added') { const tx = (msg.item || {}).text; if (tx) pushTranscript('bot', tx); return }
  if (t === 'turn.done') {
    const tu = msg.turn || {}
    if (tu.role === 'user') {
      // Input transcript items have their own IDs. Only this event binds text to a user turn ID.
      _rememberUserTurn(tu)
      finalizeUser(tu.transcript || '')
    }
    else if (tu.role === 'assistant') endBotTranscript(tu.transcript || '')
    return
  }
  if (t === 'turn.created') {
    const tu = msg.turn || {}
    if (tu.role === 'user') _sealUserTranscript()
    if (tu.role === 'assistant') {
      _sealUserTranscript()
      if (tu.id) currentBotTurnId = String(tu.id)
    }
    return
  }
  if (t === 'turn.delta') return
  if (t === 'session.usage.updated') { const au = msg.usage && msg.usage.audio_duration_ms; if (au) { try { liveAudioMs = Math.max(liveAudioMs || 0, Number(au) || 0) } catch {} } return }
  if (t === 'delegation.created') { handleDelegation(ctx, msg, dc, call); return }
  if (t === 'delegation.context.appended') {
    if (call.handoff === 'server') {
      const did = String(msg.delegation_item_id || '')
      if (did && did !== call.lastAppendedId) { call.lastAppendedId = did; pushTranscript('tool', uiMessage(call.uiLocale, 'handoff.streaming')) }
    }
    return
  }
  // ── Hermes realtime (realtime-2.1) ──
  if (t === 'input_audio_buffer.speech_started') bus.set({ spkUser: true })
  else if (t === 'input_audio_buffer.speech_stopped') bus.set({ spkUser: false })
  else if (t === 'output_audio_buffer.started') {
    // The local speaking indicator is cleared on interruption, not just on provider stop.
    if (call.outputBuffer) return
    const playing = call.playingRemote
    call.outputBuffer = { audibleSince: playing && !playing.element.paused ? performance.now() : null,
      interrupted: false }
    bus.set({ spkBot: true })
  } else if (t === 'output_audio_buffer.stopped' || t === 'output_audio_buffer.cleared') {
    // The meter may not run between stop and start. Retire the clock here.
    call.outputBuffer = null
    bus.set({ spkBot: false })
  }
  else if (t === 'conversation.item.input_audio_transcription.delta') pushUserDelta(msg.delta || '')
  else if (t === 'conversation.item.input_audio_transcription.completed') finalizeUser(msg.transcript || '')
  else if (t === 'response.output_audio_transcript.delta') pushTranscript('bot', msg.delta || '')
  else if (t === 'response.output_audio_transcript.done') endBotTranscript(msg.transcript || '')
  else if (t === 'response.function_call_arguments.done') {
    let args = {}
    try { args = JSON.parse(msg.arguments || '{}') } catch {}
    try { runVoiceTool(ctx, msg.call_id, msg.name || 'tool', args, dc, call).catch(() => {}) } catch {}
  } else if (t === 'error') {
    const m = msg.error && (msg.error.message || msg.error.code)
    if (m) pushTranscript('sys', uiMessage(call.uiLocale, 'call.error') + ': ' + String(m).slice(0, 160))
  }
}

// ── loop de animación: budgeted (SDK) con fallback rAF ───────────────────────

function makeLoop(draw, fps) {
  // rAF como clock principal + heartbeat por intervalo: si el renderer pausa rAF
  // (ventana ocluida/throttling), la animación igual late (menos fps).
  let raf = 0
  let last = -Infinity
  let lastBeat = Date.now()
  const step = t => {
    lastBeat = Date.now()
    if (t - last >= 1000 / fps) { last = t; try { draw(t) } catch {} }
    raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
  const iv = setInterval(() => {
    if (Date.now() - lastBeat > 400) { try { draw(performance.now()) } catch {} }
  }, 120)
  return {
    dispose: () => { try { cancelAnimationFrame(raf) } catch {}; try { clearInterval(iv) } catch {} },
    wake() {}, isDormant: () => false
  }
}

function disposeLoop(loop) { try { loop && loop.dispose && loop.dispose() } catch {} }

// ── sonidos de micro-interacción (WebAudio, sin assets) ──────────────────────

function playChime(kind) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const now = ctx.currentTime
    const notes = kind === 'connect' ? [523.25, 659.25, 783.99] : [659.25, 523.25, 392.0]
    notes.forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0, now + i * 0.08)
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.28)
      o.connect(g); g.connect(ctx.destination)
      o.start(now + i * 0.08)
      o.stop(now + i * 0.08 + 0.3)
    })
    setTimeout(() => { try { ctx.close() } catch {} }, 900)
  } catch {}
}

// ── sesión realtime ──────────────────────────────────────────────────────────

async function mintSession(ctx, profile, voice, allowChat, uiLocale) {
  const sess = await ctx.rest('/session', {
    method: 'POST',
    body: { language: LANGUAGE, profile: profile || null, voice: voice || null, allowChat: allowChat !== false },
    timeoutMs: 45000
  })
  if (!sess?.clientSecret) throw new Error(uiMessage(uiLocale, 'call.failed'))
  return sess
}

async function confirmCodexOpening(endpoint, session, openingId, uiLocale) {
  if (session?.openingAck !== true) return
  const ack = await endpoint.rest('/codexlive/session', {
    method: 'POST', body: { openingId, threadId: session.threadId }, timeoutMs: 10000,
  })
  if (!ack?.ok) throw new Error(uiMessage(uiLocale, 'call.expired'))
}

const validVoiceId = id => typeof id === 'string' && id.trim().length > 0
const selectionValue = id => ({ selectionMode: id === null ? 'provider_default' : 'explicit', desiredVoiceId: id })
const isSameSelection = (a, b) => a.selectionMode === b.selectionMode && a.desiredVoiceId === b.desiredVoiceId
function validateVoicePreference(value) {
  if (value?.schemaVersion !== 1 || value.engine !== 'codex' || value.protocol !== 'v3' ||
      !validVoiceId(value.ownerId) || !Number.isSafeInteger(value.revision) || value.revision < 0 ||
      typeof value.migrationAvailable !== 'boolean' ||
      !(value.selectionMode === 'explicit' ? validVoiceId(value.desiredVoiceId) :
        value.selectionMode === 'provider_default' && value.desiredVoiceId === null)) throw new Error('Invalid voice preference')
  return value
}

async function readVoicePreference(endpoint) {
  return validateVoicePreference(await endpoint.rest(endpoint.preferencePath, { method: 'GET', timeoutMs: 20000 }))
}

const voicePreferenceCode = error => httpDetail(error)?.code ?? error?.code

function voicePreferenceMessageKey(error, operation) {
  const status = httpStatus(error)
  const code = voicePreferenceCode(error)
  if (status === 409) {
    if (code === 'LIVE_BUSY') return 'preferences.busy'
    if (code === 'PREFERENCE_OWNER_MISMATCH') return 'preferences.ownerChanged'
    if (code === 'MIGRATION_UNAVAILABLE') return 'preferences.importUnavailable'
    return 'preferences.conflict'
  }
  if (status === 400 || status === 422) return 'preferences.unsupported'
  if (status === 503 && code === 'PREFERENCES_UNAVAILABLE') return 'preferences.unavailable'
  if (bareRouteFailure(error)) return 'preferences.missingRoute'
  if (status === 401 || status === 403) return 'preferences.denied'
  return operation === 'write' ? 'preferences.writeFailed' : 'preferences.readFailed'
}

async function readEligibleVoiceBots(endpoint) {
  const status = await endpoint.rest('/status', { method: 'GET', timeoutMs: 20000 })
  if (!Array.isArray(status?.bots)) throw new Error('Invalid bot status')
  return status.bots.filter(validVoiceProfile)
}

async function startLive(ctx, { endpoint, scopedVoice, profileSelection, micId, outId, engine, uiLocale, log, onHandle }) {
  if (_localCall) throw new Error(uiMessage(uiLocale, 'call.open'))
  const call = _localCall = captureCall(endpoint.profile, endpoint)
  call.uiLocale = uiLocale
  // `default` is a routing label, not a named identity in the request body.
  const bodyProfile = endpoint.confirmProfile ?? null
  const codex = engine === 'codex'
  let stream, audioCtx, pc, dc, remoteAudio, idleTimer, statsTimer, meterLoop, codexSession
  let remoteMeterNodes = []
  let remoteAnalyser = null, remoteRtpLevel = 0
  const clearRemoteAudio = (resetDisplay = false) => {
    call.playingRemote = null
    if (_liveRefs && _liveRefs.pc === pc) _liveRefs.audioEl = null
    try { remoteAudio?.dispose() } catch {}
    remoteAudio = null
    for (const node of remoteMeterNodes) { try { node.disconnect() } catch {} }
    remoteMeterNodes = []
    remoteAnalyser = null
    remoteRtpLevel = 0
    // The output-buffer state belongs to the call, not the current media track.
    if (resetDisplay) bus.set({ remoteLevel: 0, remBands: [0, 0, 0, 0, 0, 0] })
  }
  let openingId = null
  let closed = false, startupPending = true
  let connectedAt = 0
  const ctl = { close: null }
  // An older Electron bridge's null route may use the ambient gateway. Once
  // that context changes, it cannot be used even if the atoms return to A.
  const unlisten = fenceImplicitVoiceRoute(endpoint)
  const stopCodexSession = () => {
    const threadId = codexSession?.threadId
    const body = threadId ? {threadId} : openingId ? {openingId} : null
    codexSession = null
    openingId = null
    if (!codex || !body) return
    try { endpoint.rest('/codexlive/stop', { method: 'POST', body, timeoutMs: 20000 }).catch(() => {}) } catch {}
  }
  ctl.close = () => {
    if (closed) return
    closed = true
    call.closed = true
    call.outputBuffer = null
    call.queue = []
    call.cancelDelegation?.()
    if (!startupPending) unlisten?.()
    if (bus.stage === 'connected') playChime('hangup')
    clearInterval(statsTimer)
    clearInterval(idleTimer)
    _userTurns.clear()
    try { for (const item of transcript) item.done = true } catch {}
    try { disposeLoop(meterLoop) } catch {}
    try {
      const durMs = connectedAt ? Date.now() - connectedAt : 0
      if (durMs > 4000) {
        endpoint.rest('/voice/usage/report', { method: 'POST', body: { durationMs: Math.round(durMs), audioMs: Math.round(liveAudioMs || 0) }, timeoutMs: 8000 }).catch(() => {})
      }
    } catch {}
    clearRemoteAudio()
    try { stream?.getTracks().forEach(t => { try { t.stop() } catch {} }) } catch {}
    stopCodexSession()
    try { if (dc) { dc.onmessage = null; dc.onopen = null; dc.close?.() } } catch {}
    try { if (pc) { pc.onconnectionstatechange = null; pc.ontrack = null; pc.close() } } catch {}
    try { audioCtx?.close().catch(() => {}) } catch {}
    if (_liveRefs?.pc === pc) _liveRefs = null
    _localCall = null
    currentBotTurnId = ''
    bus.set({ live: false, stage: 'idle', micLevel: 0, remoteLevel: 0, remBands: [0, 0, 0, 0, 0, 0], spkBot: false, widget: false, muted: false })
  }
  const handle = {
    close: () => { try { ctl.close() } catch {} },
    toggleMute: () => { try { return ctl.toggleMute() } catch {} return false },
  }
  try {
    onHandle?.(handle)
    if (closed) return handle
    clearTranscript()
    liveAudioMs = 0
    bus.set({ err: '', widget: true, stage: 'mint' })
    log('pidiendo sesión…')
    let sess, preference
    if (codex) {
      try { preference = await readVoicePreference(endpoint) }
      catch (error) { throw new Error(uiMessage(uiLocale, voicePreferenceMessageKey(error, 'read'))) }
      if (closed) return handle
      if (!endpoint.isCurrent()) throw voiceRouteError()
    } else {
      const nativeProfile = profileSelection === SENTINEL_HOST ? null : bodyProfile
      if (nativeProfile && !(await readEligibleVoiceBots(endpoint)).includes(nativeProfile)) {
        throw new Error(uiMessage(uiLocale, 'call.agentUnavailable'))
      }
      if (closed) return handle
      sess = await mintSession(endpoint, nativeProfile, scopedVoice, (ctx.storage.get(KEY_CHAT) || '1') !== '0', uiLocale)
      if (closed) return handle
      bus.botName = sess.botName || ''
    }
    log('abriendo micrófono…')
    const audioC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    if (micId) audioC.deviceId = { exact: micId }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: audioC })
    } catch (e) {
      if (closed) return handle
      if (micId) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
          if (!closed) pushTranscript('sys', uiMessage(uiLocale, 'call.micFallback'))
        } catch (e2) {
          throw new Error(uiMessage(uiLocale, micErrorKey(e2)))
        }
      } else {
        throw new Error(uiMessage(uiLocale, micErrorKey(e)))
      }
    }
    if (closed) {
      stream.getTracks().forEach(t => { try { t.stop() } catch {} })
      return handle
    }
    log('mic OK')
    bus.set({ live: true, stage: 'offering', micLevel: 0, remoteLevel: 0 })

    audioCtx = new AudioContext()
    if (audioCtx.state === 'suspended') { try { await audioCtx.resume() } catch {} }
    if (closed) return handle
    const analyserMic = audioCtx.createAnalyser(); analyserMic.fftSize = 512
    // grafo de medición: mantiene el analyser alimentado independientemente del destination
    const micMute = audioCtx.createGain(); micMute.gain.value = 0
    audioCtx.createMediaStreamSource(stream).connect(analyserMic)
    analyserMic.connect(micMute); micMute.connect(audioCtx.destination)

    pc = new RTCPeerConnection()
    stream.getTracks().forEach(t => pc.addTrack(t, stream))
    _liveRefs = { pc, audioEl: null, rest: endpoint.rest }

    // canal de eventos: transcripción en vivo + llamadas a tools
    dc = pc.createDataChannel('oai-events')
    dc.onopen = () => log('canal de eventos abierto')
    dc.onmessage = ev => {
      if (closed) return
      let msg = null
      try { msg = JSON.parse(ev.data) } catch { return }
      handleRealtimeEvent(msg, dc, ctx, call)
    }

    pc.ontrack = ev => {
      if (closed) return
      const notice = state => {
        const key = state === 'output' ? 'audio.outputUnavailable' : 'audio.playbackFailed'
        const message = uiMessage(uiLocale, key)
        log(message)
        pushTranscript('sys', message)
      }
      let binding
      try { binding = attachRemoteAudio(ev, outId, () => {
        if (remoteAudio === binding) clearRemoteAudio(true)
      }) }
      catch { notice('playback'); return }
      if (!binding) return
      clearRemoteAudio(Boolean(remoteAudio))
      remoteAudio = binding
      binding.ready.then(state => {
        if (closed || remoteAudio !== binding) return
        if (state === 'playing') {
          call.playingRemote = binding
          if (call.outputBuffer) call.outputBuffer.audibleSince ??= performance.now()
          if (_liveRefs?.pc === pc) _liveRefs.audioEl = binding.element
          log('audio del bot conectado')
        } else if (state !== 'disposed') notice(state)
      })
      // Metering is independent of playback; WebRTC stats remain available.
      try {
        const an = audioCtx.createAnalyser(); an.fftSize = 256
        const src = audioCtx.createMediaStreamSource(binding.stream)
        const mute = audioCtx.createGain(); mute.gain.value = 0
        remoteMeterNodes = [src, an, mute]
        src.connect(an); an.connect(mute); mute.connect(audioCtx.destination)
        remoteAnalyser = an
      } catch {}
    }

    // cierra bubbles inactivos (2.6s) para separar intervenciones sin duplicar
    idleTimer = setInterval(() => {
      const now = Date.now()
      let changed = false
      for (let i = 0; i < transcript.length; i++) {
        const it = transcript[i]
        if (!it.done && now - (it.at || 0) > IDLE_MS) { it.done = true; changed = true }
      }
      if (changed) _bumpTranscript()
    }, 1000)
    // Mute del micrófono: alterna enabled en los tracks de audio del PC (robusto a fallback de device).
    let mutedNow = false
    ctl.toggleMute = () => {
      mutedNow = !mutedNow
      try {
        pc.getSenders().forEach(s => { if (s.track && s.track.kind === 'audio') s.track.enabled = !mutedNow })
      } catch {}
      bus.set({ muted: mutedNow })
      pushTranscript('sys', uiMessage(uiLocale, mutedNow ? 'call.micMuted' : 'call.micOn'))
      return mutedNow
    }

    pc.onconnectionstatechange = () => {
      if (closed) return
      log('rtc: ' + pc.connectionState)
      bus.set({ stage: pc.connectionState })
      if (pc.connectionState === 'connected') { playChime('connect'); if (!connectedAt) connectedAt = Date.now() }
      if (pc.connectionState === 'failed') {
        try { ctl.close && ctl.close() } catch {}
        bus.set({ err: uiMessage(uiLocale, 'call.disconnected'), widget: true, stage: 'error', live: false, micLevel: 0, remoteLevel: 0 })
      }
    }

    log('negociando…')
    const offer = await pc.createOffer()
    if (closed) return handle
    await pc.setLocalDescription(offer)
    if (closed) return handle
    if (codex) {
      openingId = crypto.randomUUID()
      let r2
      try {
        r2 = await endpoint.rest('/codexlive/session', {
          method: 'POST',
          body: { language: LANGUAGE, ...(bodyProfile ? { profile: bodyProfile } : {}), offer: offer.sdp, openingId, preferenceRevision: preference.revision, preferenceOwnerId: preference.ownerId },
          timeoutMs: 120000,
        })
      } catch (error) {
        const status = httpStatus(error)
        const code = voicePreferenceCode(error)
        if (status === 409 && code !== 'LIVE_BUSY' && !closed) {
          try { await readVoicePreference(endpoint) } catch {}
        }
        if (status === 409 || status === 400 || status === 422 || (status === 503 && code === 'PREFERENCES_UNAVAILABLE')) {
          throw new Error(uiMessage(uiLocale, voicePreferenceMessageKey(error, 'read')))
        }
        throw error
      }
      codexSession = r2
      if (closed) {
        stopCodexSession()
        return handle
      }
      if (!endpoint.isCurrent()) throw voiceRouteError()
      if (!r2 || !r2.answer) {
        throw new Error(uiMessage(uiLocale, 'call.noAnswer'))
      }
      if (r2.openingAck !== true || !validVoiceId(r2.threadId)) {
        throw new Error(uiMessage(uiLocale, 'call.noOpeningAck'))
      }
      if (r2.requestedVoiceId !== preference.desiredVoiceId) {
        throw new Error(uiMessage(uiLocale, 'call.noVoiceAck'))
      }
      if (r2.requestedModel) pushTranscript('sys', uiMessage(uiLocale, 'call.requestedModel', {model: r2.requestedModel}))
      pushTranscript('sys', uiMessage(uiLocale, 'call.requestedVoice', {
        voice: preference.desiredVoiceId ?? uiMessage(uiLocale, 'preferences.default'),
      }))
      pushTranscript('sys', uiMessage(uiLocale, 'call.effectiveUnknown'))
      call.handoff = (r2.handoff === 'server') ? 'server' : 'client'
      if (_liveRefs?.pc === pc) _liveRefs.threadId = r2.threadId
      bus.botName = r2.botName || bus.botName || ''
      await pc.setRemoteDescription({ type: 'answer', sdp: r2.answer })
      if (closed) return handle
      await confirmCodexOpening(endpoint, r2, openingId, uiLocale)
    } else {
      const res = await fetch(sess.offerUrl + '?model=' + encodeURIComponent(sess.model), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + sess.clientSecret, 'Content-Type': 'application/sdp' },
        body: offer.sdp
      })
      if (!res.ok) {
        const t = await res.text().catch(() => '')
        throw new Error('offer ' + res.status + ': ' + t.slice(0, 140))
      }
      const answer = await res.text()
      if (closed) return handle
      await pc.setRemoteDescription({ type: 'answer', sdp: answer })
    }
    if (closed) return handle
    log('en vivo')

    // Read RTP levels only from the active binding and don't replay older polls.
    let statsRequested = 0, statsApplied = 0
    statsTimer = setInterval(() => {
      const binding = remoteAudio
      if (!binding?.receiver?.getStats) return
      const request = ++statsRequested
      try {
        binding.receiver.getStats().then(report => {
          if (closed || binding !== remoteAudio || request <= statsApplied) return
          try {
            let peak = 0
            report.forEach(r => {
              const kind = r.kind || r.mediaType
              if (kind !== 'audio') return
              if (r.type === 'inbound-rtp' && Number.isFinite(r.audioLevel)) peak = Math.max(peak, r.audioLevel)
            })
            remoteRtpLevel = Math.max(peak, remoteRtpLevel * 0.8)
            statsApplied = request
          } catch {}
        }).catch(() => {})
      } catch {}
    }, 250)

    const buf = new Uint8Array(analyserMic.frequencyBinCount)
    const bufR = new Uint8Array(256)
    const tdM = new Uint8Array(analyserMic.fftSize)
    const tdR = new Uint8Array(256)
    const NB = 6
    const binOf = f => Math.min(buf.length - 1, Math.round(f / (audioCtx.sampleRate / 2) * buf.length))
    const edges = [100, 250, 500, 900, 1600, 2800, 4500].map(binOf)
    const bandAvg = (arr, a, b) => { let s = 0; const n = Math.max(1, b - a); for (let i = a; i < b; i++) s += arr[i]; return s / n / 255 }
    let lastPush = 0
    let lastEmit = 0
    const tick = () => {
      if (closed) return
      let m = 0, r = 0
      const bands = [0, 0, 0, 0, 0, 0]
      const remBands = [0, 0, 0, 0, 0, 0]
      let rmsM = 0, rmsR = 0
      try {
        analyserMic.getByteFrequencyData(buf)
        for (let i = 0; i < NB; i++) {
          bands[i] = bandAvg(buf, edges[i], edges[i + 1])
          if (bands[i] > m) m = bands[i]
        }
        analyserMic.getByteTimeDomainData(tdM)
        for (let i = 0; i < tdM.length; i++) { const v = (tdM[i] - 128) / 128; rmsM += v * v }
        rmsM = Math.sqrt(rmsM / tdM.length) * 3.2
        if (remoteAnalyser) {
          remoteAnalyser.getByteFrequencyData(bufR)
          for (let i = 0; i < NB; i++) {
            remBands[i] = bandAvg(bufR, edges[i], edges[i + 1])
            if (remBands[i] > r) r = remBands[i]
          }
          remoteAnalyser.getByteTimeDomainData(tdR)
          for (let i = 0; i < tdR.length; i++) { const v = (tdR[i] - 128) / 128; rmsR += v * v }
          rmsR = Math.sqrt(rmsR / tdR.length) * 3.2
        }
      } catch {}
      // combinar fuentes: RMS (time-domain) + espectro + stats del bot
      const micLevel = bus.muted ? 0 : Math.min(1, Math.max(m, rmsM))
      const botLevel = Math.min(1, Math.max(r, rmsR, remoteRtpLevel))
      const now = performance.now()
      if (now - lastPush > 55) {
        lastPush = now
        // escritura directa para las animaciones (rAF lee los campos);
        // emit a React solo ~5fps — evita el re-render storm que laggeaba el drag
        bus.micLevel = micLevel; bus.remoteLevel = botLevel; bus.bands = bands; bus.remBands = remBands
        const buffer = call.outputBuffer
        const playing = call.playingRemote
        if (buffer && !buffer.interrupted && playing && !playing.element.paused) {
          // A replacement must itself play, but does not restart this buffer's grace period.
          buffer.audibleSince ??= now
          if (now - buffer.audibleSince > 600 && micLevel > 0.11) {
            try { doBargeIn(buffer) } catch {}
          }
        }
        if (now - lastEmit > 200) { lastEmit = now; bus.emit() }
      }
    }
    meterLoop = makeLoop(tick, 24)

    return handle
  } catch (error) {
    if (closed) return handle
    try { ctl.close() } catch {}
    throw error
  } finally {
    startupPending = false
    if (closed) unlisten?.()
  }
}

function useLiveState() {
  const [s, setS] = useState(() => ({ live: bus.live, stage: bus.stage, micLevel: bus.micLevel, remoteLevel: bus.remoteLevel, widget: bus.widget, err: bus.err, transcriptRev: bus.transcriptRev, spkUser: bus.spkUser, spkBot: bus.spkBot, muted: bus.muted }))
  useEffect(() => {
    const h = e => setS({ ...e.detail })
    window.addEventListener('talk-desktop:state', h)
    return () => window.removeEventListener('talk-desktop:state', h)
  }, [])
  return s
}

// ── onda viva: barras por loop JS, reactivas a voz real ──────────────────────

function LiveBars({ size = 13, count = 5 }) {
  const refs = useRef([])
  useEffect(() => {
    const lvl = new Array(count).fill(0.25)
    const draw = () => {
      const now = performance.now()
      const live = bus.live && bus.stage === 'connected'
      const muted = bus.muted === true
      const botActive = (bus.remoteLevel || 0) > (bus.micLevel || 0)
      const spec = botActive ? bus.remBands : bus.bands
      const level = Math.max(bus.micLevel || 0, bus.remoteLevel || 0)
      let specAlive = false
      if (spec) { for (let i = 0; i < spec.length; i++) { if (spec[i] > 0.02) { specAlive = true; break } } }
      const mid = (count - 1) / 2
      for (let i = 0; i < count; i++) {
        const el = refs.current[i]
        if (!el) continue
        const w = 1 - (Math.abs(i - mid) / (mid + 1)) * 0.35
        let target
        if (!live) {
          target = 0.24 + 0.14 * Math.sin(now / 700 + i * 1.15)
        } else if (muted && !botActive) {
          // mic muteado: respiración calmada; si el bot habla, se ven sus ondas normales
          target = 0.20 + 0.08 * Math.sin(now / 900 + i * 1.1)
        } else if (specAlive && spec) {
          target = Math.max(0.10, Math.pow(Math.min(1, (spec[i] || 0) * 1.9), 0.72) * w)
        } else {
          const v = Math.pow(Math.min(1, level * 1.8), 0.72)
          target = Math.max(0.10, v * (0.55 + 0.45 * w) + 0.06 * Math.sin(now / 380 + i))
          const speakingNow = botActive ? bus.spkBot : bus.spkUser
          if (speakingNow && level < 0.03) {
            // el servidor confirmó habla (eventos) pero el medidor aún no da señal: patrón vivaz
            target = 0.22 + 0.50 * Math.abs(Math.sin(now / (150 + i * 25) + i * 1.7)) * w
          }
        }
        lvl[i] = target > lvl[i] ? lvl[i] + (target - lvl[i]) * 0.55 : lvl[i] + (target - lvl[i]) * 0.15
        const h = Math.max(2, Math.round(lvl[i] * size))
        el.style.height = h + 'px'
        el.style.opacity = live ? String(0.72 + Math.min(0.28, lvl[i] * 0.5)) : '0.5'
        el.style.background = !live ? '#a1a1aa' : (botActive ? '#a78bfa' : (muted ? '#9ca3af' : '#60a5fa'))
        el.style.boxShadow = 'none'
      }
    }
    const loop = makeLoop(draw, 24)
    return () => disposeLoop(loop)
  }, [])
  return jsx('span', {
    'aria-hidden': 'true',
    style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, height: size },
    children: Array.from({ length: count }, (_, i) => jsx('span', {
      ref: el => { refs.current[i] = el },
      style: { width: 2.5, height: 2, borderRadius: 2, background: '#a1a1aa', display: 'block' }
    }))
  })
}

function SpinnerRing({ inset = -3 }) {
  const ref = useRef(null)
  useEffect(() => {
    const loop = makeLoop(t => {
      const el = ref.current
      if (el) el.style.transform = 'rotate(' + Math.round(((t / 3.2) % 360)) + 'deg)'
    }, 30)
    return () => disposeLoop(loop)
  }, [])
  return jsx('span', {
    'aria-hidden': 'true',
    style: {
      position: 'absolute', inset, borderRadius: '50%',
      border: '2px solid rgba(59,130,246,0.18)', borderTopColor: '#3b82f6',
      borderRightColor: '#3b82f6', pointerEvents: 'none', display: 'block'
    },
    ref
  })
}

// ── formulario de configuración (Popover / widget / pane comparten esto) ────

const tryVoiceEndpoint = selection => { try { return voiceEndpoint(selection) } catch { return null } }
const sameVoiceOwner = (a, b) => a === b || (!!a && !!b && a.profile === b.profile && a.connectionId === b.connectionId &&
  a.gateway === b.gateway && a.gatewayState === b.gatewayState && (a.connectionId !== null || a.ambientProfile === b.ambientProfile))

function useVoiceScope(selection, version = 0) {
  const [scope, setScope] = useState(null)
  const ref = useRef(null)
  const blocked = useRef(false)
  useEffect(() => {
    blocked.current = false
    let active = true, current
    const update = () => {
      if (!active || blocked.current) return
      if (current?.endpoint && !current.endpoint.isCurrent()) current.endpoint.revoke()
      const endpoint = tryVoiceEndpoint(selection)
      if (current && ref.current === current && sameVoiceOwner(current.endpoint, endpoint)) return
      current = { endpoint, selection, version }
      ref.current = current
      setScope(current)
    }
    const unlisten = listenVoiceRouting(update)
    update()
    return () => { active = false; if (ref.current === current) ref.current = null; unlisten() }
  }, [selection, version])
  const isCurrent = value => !!value && ref.current === value && sameVoiceOwner(value.endpoint, tryVoiceEndpoint(value.selection))
  return { scope: scope?.selection === selection && scope.version === version && isCurrent(scope) ? scope : null,
    isCurrent, invalidate: () => { blocked.current = true; ref.current = null } }
}

function useVoiceCapabilities(enabled, { scope, isCurrent }) {
  const [view, setView] = useState(null)
  const [, redraw] = useState(0)
  const refreshRef = useRef(null)
  useEffect(() => {
    if (!enabled || !scope) return
    const endpoint = scope.endpoint
    let active = true, request = 0, snapshot = null
    const load = (refresh = false) => {
      if (!isCurrent(scope)) return
      const ticket = ++request
      refreshRef.current.loading = !!endpoint
      setView({ scope, snapshot, loading: !!endpoint, error: endpoint ? null : 'unavailable' })
      if (!endpoint) return
      const current = () => active && ticket === request && isCurrent(scope)
      Promise.resolve().then(async () => {
        if (!current()) return
        try {
          const r = await endpoint.rest(refresh ? '/v1/capabilities?refresh=true' : '/v1/capabilities', { method: 'GET', timeoutMs: 50000 })
          if (!current()) return
          if (r?.schemaVersion !== 1 || r.engine !== 'codex' || r.protocol !== 'v3' || typeof r.stale !== 'boolean' ||
              !Number.isFinite(Date.parse(r.observedAt)) || !Number.isFinite(Date.parse(r.expiresAt)) ||
              !Array.isArray(r.voices?.items)) throw new Error('Invalid voice capabilities')
          snapshot = r
          refreshRef.current.snapshot = r
          refreshRef.current.loading = false
          setView({ scope, snapshot })
        } catch (e) {
          if (!current()) return
          const denied = httpStatus(e) === 401
          const missing = bareRouteFailure(e)
          // A failed refresh cannot keep a previous menu selectable under a
          // possibly different account. The saved choice itself is not changed.
          snapshot = null
          refreshRef.current.snapshot = null
          refreshRef.current.loading = false
          setView({ scope, snapshot, error: denied ? 'auth_required' : missing ? 'missing' : 'unavailable' })
        }
      })
    }
    refreshRef.current = { scope, load }
    load()
    return () => { active = false; refreshRef.current = null }
  }, [enabled, scope])

  const current = enabled && scope && view?.scope === scope ? view : null
  const snapshot = current?.snapshot
  const expiresAt = Date.parse(snapshot?.expiresAt)
  const stale = !!snapshot && (snapshot.stale === true || Date.now() >= expiresAt)
  useEffect(() => {
    if (!snapshot || stale) return
    let timer
    const expire = () => {
      const delay = expiresAt - Date.now()
      if (delay <= 0) redraw(n => n + 1)
      else timer = setTimeout(expire, Math.min(delay, 2147483647))
    }
    expire()
    return () => clearTimeout(timer)
  }, [snapshot, stale, expiresAt])
  return { snapshot, stale, loading: !current || current.loading, error: current?.error,
    refresh: () => { if (refreshRef.current?.scope === scope) refreshRef.current.load(true) },
    canChoose: id => !!snapshot && isCurrent(scope) && refreshRef.current?.snapshot === snapshot && !refreshRef.current.loading &&
      !current.error && snapshot.voices.status !== 'auth_required' && (id === null || (!stale && Date.now() < expiresAt &&
        snapshot.features?.sessionVoice?.status === 'supported' && snapshot.voices.status === 'available' &&
        snapshot.voices.items.some(item => item?.id === id && item.catalogued === true && item.sessionSelectable === 'supported'))),
  }
}

function useVoiceBotStatus() {
  const { scope, isCurrent } = useVoiceScope(SENTINEL_HOST)
  const [view, setView] = useState(null)
  useEffect(() => {
    if (!scope?.endpoint) return
    let active = true
    Promise.resolve().then(async () => {
      if (!active || !isCurrent(scope)) return
      try {
        const bots = await readEligibleVoiceBots(scope.endpoint)
        if (active && isCurrent(scope)) setView({ scope, bots })
      } catch {
        if (active && isCurrent(scope)) setView({ scope, bots: [], error: true })
      }
    })
    return () => { active = false }
  }, [scope])
  return scope && view?.scope === scope ? view : null
}

// Keep only the state of the import in shared Desktop storage, not its voice
// or target. A lost reply or a closed window does not prove that the gateway
// rolled back. Leave a pending marker instead of trying on a second gateway.
const MIGRATION_STORAGE_KEY = 'talk-desktop:' + KEY_VOICE_MIGRATED
function voiceMigrationState(ctx) {
  try {
    if (typeof navigator.locks?.request !== 'function' || !window.localStorage) return 'unavailable'
    const marker = window.localStorage.getItem(MIGRATION_STORAGE_KEY)
    if (marker === 'pending') return 'pending'
    if (marker === '1' || ctx.storage.get(KEY_VOICE_MIGRATED) === '1') return 'done'
    return 'available'
  } catch { return 'unavailable' }
}
function setVoiceMigrationMarker(value) {
  const storage = window.localStorage
  storage.setItem(MIGRATION_STORAGE_KEY, value)
  if (storage.getItem(MIGRATION_STORAGE_KEY) !== value) throw new Error('Unconfirmed import marker')
}
function rejectedImport(error) {
  const code = error?.code ?? httpDetail(error)?.code
  return ({
    PREFERENCES_INVALID: 400, PROFILE_UNAVAILABLE: 400,
    PREFERENCE_REVISION_CONFLICT: 409, PREFERENCE_OWNER_MISMATCH: 409,
    VOICE_CATALOG_UNAVAILABLE: 422, VOICE_NOT_SELECTABLE: 422, VOICE_UNSUPPORTED: 422,
  })[code] === httpStatus(error)
}

function legacyCodexVoice(ctx) {
  let map = ctx.storage.get(KEY_VOICES)
  if (typeof map === 'string') {
    try { map = JSON.parse(map) } catch { map = null }
  }
  if (map && typeof map === 'object' && !Array.isArray(map) && Object.hasOwn(map, 'codex') && validVoiceId(map.codex)) {
    return { source: KEY_VOICES, id: map.codex }
  }
  const id = ctx.storage.get(KEY_VOICE)
  return validVoiceId(id) ? { source: KEY_VOICE, id } : null
}

function useVoicePreference(ctx, enabled, { scope, isCurrent }) {
  const [view, setView] = useState(null)
  const ref = useRef(null)
  const current = enabled && scope && view?.scope === scope ? view : null
  const publish = view => { ref.current = view; setView(view) }
  const load = async () => {
    if (!enabled || !isCurrent(scope) || ref.current?.busy) return
    const pending = { scope, loading: true }
    publish(pending)
    try {
      if (!scope.endpoint) throw voiceRouteError()
      const snapshot = await readVoicePreference(scope.endpoint)
      if (isCurrent(scope) && ref.current === pending) publish({ scope, snapshot })
    } catch (error) {
      if (isCurrent(scope) && ref.current === pending) publish({ scope, errorKey: voicePreferenceMessageKey(error, 'read') })
    }
  }
  useEffect(() => {
    if (enabled && scope) Promise.resolve().then(() => { if (isCurrent(scope)) return load() })
    return () => { ref.current = null }
  }, [enabled, scope])

  const save = async (selection, { reset, migrationSource, validate } = {}) => {
    const snapshot = current?.snapshot, endpoint = scope?.endpoint
    if (!snapshot || !isCurrent(scope) || ref.current !== current || current.busy || !validate?.()) return
    const pending = { scope, snapshot, busy: true }
    publish(pending)
    const unlisten = fenceImplicitVoiceRoute(endpoint)
    const stillCurrent = () => isCurrent(scope) && ref.current === pending
    const complete = patch => { if (stillCurrent()) publish({ scope, snapshot, ...patch }) }
    const put = async () => {
      if (!stillCurrent() || !validate() || (migrationSource && voiceMigrationState(ctx) !== 'available')) return
      const body = { ...(endpoint.confirmProfile ? { profile: endpoint.confirmProfile } : {}),
        expectedRevision: snapshot.revision, ownerId: snapshot.ownerId, ...selection,
        ...(reset ? { reset: true } : {}), ...(migrationSource ? { migrationSource } : {}) }
      if (migrationSource) setVoiceMigrationMarker('pending')
      let updated
      try {
        updated = validateVoicePreference(await endpoint.rest(PREFERENCES, { method: 'PUT', body, timeoutMs: 20000 }))
      } catch (error) {
        // Clear only on a structured rejection from the preferences endpoint.
        if (migrationSource && rejectedImport(error)) window.localStorage.removeItem(MIGRATION_STORAGE_KEY)
        throw error
      }
      if (updated.ownerId !== snapshot.ownerId || updated.revision <= snapshot.revision || !isSameSelection(updated, selection) ||
          (migrationSource && updated.migrationAvailable)) throw new Error('Unconfirmed voice preference change')
      if (migrationSource) setVoiceMigrationMarker('1')
      complete({ snapshot: updated })
    }
    try {
      if (migrationSource) await navigator.locks.request('talk-desktop:codex-voice-migration', put)
      else await put()
    } catch (error) {
      const errorKey = voicePreferenceMessageKey(error, 'write')
      if (httpStatus(error) === 409) {
        // Reread the captured route even if another form is already visible.
        // No repeated PUT, even if the returned revision is now usable.
        try {
          const updated = await readVoicePreference(endpoint)
          if (migrationSource && (error?.code === 'MIGRATION_UNAVAILABLE' || httpDetail(error)?.code === 'MIGRATION_UNAVAILABLE') &&
              updated.ownerId === snapshot.ownerId && !updated.migrationAvailable) setVoiceMigrationMarker('1')
          complete({ snapshot: updated, errorKey })
        }
        catch { complete({ snapshot: null, errorKey }) }
      } else complete({ errorKey })
    } finally { unlisten(); complete({}) }
  }
  return { snapshot: current?.snapshot, busy: current?.busy, loading: !current || current.loading, errorKey: current?.errorKey,
    load, save }
}

function ExpiredCapabilities({ snapshot, locale }) {
  const format = new Intl.DateTimeFormat(uiLocaleFor(locale), {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit',
    timeZone: 'UTC', timeZoneName: 'short',
  })
  const stamp = (key, value) => {
    const date = new Date(value)
    return jsxs('div', { children: [uiMessage(locale, key), ' ',
      jsx('time', { dateTime: date.toISOString(), children: format.format(date) })] })
  }
  return jsxs('div', { children: [
    jsx('div', { children: uiMessage(locale, 'catalog.expired') }),
    stamp('catalog.observedAt', snapshot.observedAt),
    stamp('catalog.expiresAt', snapshot.expiresAt),
  ] })
}

function voiceCapabilityNotes({ snapshot, loading, error }, locale) {
  const msg = (key, params) => uiMessage(locale, key, params)
  const status = snapshot?.voices.status
  const voice = ({
    __proto__: null,
    empty: 'catalog.empty',
    unsupported: 'catalog.unsupported',
    not_exposed: 'catalog.notExposed',
    unavailable: 'catalog.unavailable',
    auth_required: 'catalog.denied',
  })[status]
  const model = snapshot?.models
  const pagination = ({
    __proto__: null,
    incomplete: 'catalog.paginationIncomplete',
    unsupported: 'catalog.paginationUnsupported',
    unknown: 'catalog.paginationUnknown',
  })[model?.pagination]
  const keys = [
    loading && 'catalog.loading',
    error === 'auth_required' && 'catalog.denied',
    error === 'missing' && 'catalog.missingRoute',
    error === 'unavailable' && 'catalog.loadFailed',
    snapshot && status !== 'available' && (voice ?? 'catalog.notExposed'),
    typeof model?.requested === 'string' && model.requested && 'catalog.requestedModel',
    snapshot && 'catalog.modelNotExposed',
    pagination,
  ].filter(Boolean)
  return keys.map(key => ({ key, text: msg(key, {model: model?.requested}) }))
}

const PROVIDER_DEFAULT_VOICE = '__provider_default'
const codexVoiceValue = id => id ? 'id:' + id : PROVIDER_DEFAULT_VOICE
const voiceChoiceLabel = ({ label, sessionSelectable }, locale) => sessionSelectable === 'unsupported'
  ? uiMessage(locale, 'catalog.voiceUnsupported', {voice: label})
  : sessionSelectable === 'unknown' ? uiMessage(locale, 'catalog.voiceUnknown', {voice: label}) : label

let windowVoiceSettings
let hermesTemporaryVoice
function initialVoiceSettings(ctx) {
  return windowVoiceSettings ??= { profile: ctx.storage.get(KEY_PROFILE) || '',
    engine: ctx.storage.get(KEY_ENGINE) === 'hermes' ? 'hermes' : 'codex' }
}
const hermesVoiceFor = endpoint => effVoiceFor('hermes', sameVoiceOwner(hermesTemporaryVoice?.endpoint, endpoint) ? hermesTemporaryVoice?.id : null)

function micErrorKey(error) {
  return error?.name === 'NotAllowedError' ? 'audio.permissionDenied'
    : error?.name === 'NotFoundError' ? 'audio.notFound' : 'audio.unavailable'
}

function ConfigForm({ ctx, hostLocale, dense = false, onUiLocaleChange }) {
  const settings = initialVoiceSettings(ctx)
  const [, refreshLocale] = useState(0)
  const uiLocale = resolveUiLocale(ctx.storage, hostLocale)
  const msg = (key, params) => uiMessage(uiLocale, key, params)
  const chooseUiLocale = value => {
    if (saveUiLocaleChoice(ctx.storage, value)) { refreshLocale(n => n + 1); onUiLocaleChange?.() }
  }
  const [profile, setProfile] = useState(settings.profile)
  const [engine, setEngine] = useState(settings.engine)
  const [routeVersion, bumpRoute] = useState(0)
  const [draft, setDraft] = useState(null)
  const [migration, setMigration] = useState(null)
  const [, redraw] = useState(0)
  const [micId, setMicId] = useState(() => ctx.storage.get(KEY_MIC) || '')
  const [outId, setOutId] = useState(() => ctx.storage.get(KEY_OUT) || '')
  const [chatWork, setChatWork] = useState(() => (ctx.storage.get(KEY_CHAT) || '1') !== '0')
  const [micTest, setMicTest] = useState({ phase: 'idle' })
  const micBarRef = useRef(null)
  const micTestRef = useRef(null)
  const codex = engine === 'codex'
  const routing = useVoiceScope(profile, routeVersion)
  const { scope } = routing
  const endpoint = scope?.endpoint
  const autoName = profile === '' && endpoint?.profile
  const capabilities = useVoiceCapabilities(codex, routing)
  const preference = useVoicePreference(ctx, codex, routing)
  const stored = preference.snapshot
  const botStatus = useVoiceBotStatus()
  const bots = botStatus?.bots ?? []
  const fixedMissing = profile && profile !== SENTINEL_HOST && profile !== 'default' && !bots.includes(profile)
  const currentDraft = draft?.snapshot === stored && draft?.scope === scope ? draft : null
  const currentMigration = migration?.snapshot === stored && migration?.scope === scope ? migration : null
  const migrationState = stored?.migrationAvailable ? voiceMigrationState(ctx) : null
  const migrationAllowed = migrationState === 'available'
  const voiceGroups = voiceGroupsFor(engine, capabilities.snapshot?.voices.items, uiLocale)
  const voiceSelectValue = codex ? codexVoiceValue : id => id
  const options = new Map(voiceGroups.flatMap(group => group.voices).map(option => [voiceSelectValue(option.id), option]))
  const visibleVoice = codex ? (currentDraft ? currentDraft.id : stored?.desiredVoiceId) : hermesVoiceFor(endpoint)
  const selectedValue = voiceSelectValue(visibleVoice)
  const selectedOption = options.get(selectedValue)
  const missingVoice = codex && !!visibleVoice && !selectedOption
  const defaultLabel = msg('preferences.default')
  const selectedLabel = missingVoice ? msg('preferences.notCatalogued', {voice: visibleVoice})
    : selectedOption ? voiceChoiceLabel(selectedOption, uiLocale) : stored ? defaultLabel : msg('preferences.notLoaded')
  const storedLabel = stored?.desiredVoiceId && capabilities.snapshot && !options.has(codexVoiceValue(stored.desiredVoiceId))
    ? msg('preferences.notCatalogued', {voice: stored.desiredVoiceId}) : stored?.desiredVoiceId ?? defaultLabel
  const canEdit = !!stored && !preference.busy && !preference.loading && !fixedMissing
  const canSelectVoice = option => codex ? canEdit && option.sessionSelectable === 'supported' && capabilities.canChoose(option.id) : !!endpoint && !fixedMissing
  const canSelectDefault = canEdit && capabilities.canChoose(null)
  const selectVoice = value => {
    if (!routing.isCurrent(scope)) return
    const option = options.get(value)
    if (codex) {
      if (value === PROVIDER_DEFAULT_VOICE && canSelectDefault) setDraft({ scope, snapshot: stored, id: null })
      else if (option && canSelectVoice(option)) setDraft({ scope, snapshot: stored, id: option.id })
    } else if (option && canSelectVoice(option)) {
      hermesTemporaryVoice = { endpoint, id: option.id }
      redraw(n => n + 1)
    }
  }
  const [devs, setDevs] = useState({ mics: [], outs: [] })
  const showDevices = list => setDevs({
    mics: list.filter(d => d.deviceId && d.kind === 'audioinput'),
    outs: list.filter(d => d.deviceId && d.kind === 'audiooutput'),
  })

  const changeRoute = (key, value) => {
    if (settings[key] === value) return
    routing.invalidate()
    settings[key] = value
    if (key === 'profile') { setProfile(value); ctx.storage.set(KEY_PROFILE, value) }
    else { setEngine(value); ctx.storage.set(KEY_ENGINE, value) }
    bumpRoute(n => n + 1)
  }
  const chooseProfile = value => {
    if (value === '__auto') changeRoute('profile', '')
    else if (value === SENTINEL_HOST || (routing.isCurrent(scope) && bots.includes(value))) changeRoute('profile', value)
  }
  const chooseEngine = value => { if (value === 'hermes' || value === 'codex') changeRoute('engine', value) }
  const draftReady = !!currentDraft && canEdit && !isSameSelection(selectionValue(currentDraft.id), stored) && capabilities.canChoose(currentDraft.id)
  const saveDraft = () => draftReady && preference.save(selectionValue(currentDraft.id), { validate: () => capabilities.canChoose(currentDraft.id) })
  const resetPreference = () => canEdit && stored.selectionMode === 'explicit' &&
    preference.save(selectionValue(null), { reset: true, validate: () => true })
  const reviewImport = () => {
    if (!canEdit || !migrationAllowed || voiceMigrationState(ctx) !== 'available' || !routing.isCurrent(scope)) return
    const candidate = legacyCodexVoice(ctx)
    setMigration({ scope, snapshot: stored, candidate })
  }
  const confirmImport = () => {
    if (!currentMigration?.candidate || !canEdit || !migrationAllowed) return
    const { id, source } = currentMigration.candidate
    setMigration(null)
    return preference.save(selectionValue(id), { migrationSource: source, validate: () => capabilities.canChoose(id) })
  }

  useEffect(() => {
    let active = true
    navigator.mediaDevices?.enumerateDevices?.()
      .then(list => { if (active && !micTestRef.current) showDevices(list) })
      .catch(() => {})
    return () => { active = false }
  }, [])
  useEffect(() => {
    const update = event => { if (event.key === MIGRATION_STORAGE_KEY) redraw(n => n + 1) }
    window.addEventListener?.('storage', update)
    return () => window.removeEventListener?.('storage', update)
  }, [])
  useEffect(() => { ctx.storage.set(KEY_MIC, micId) }, [micId])
  useEffect(() => { ctx.storage.set(KEY_OUT, outId) }, [outId])
  useEffect(() => { ctx.storage.set(KEY_CHAT, chatWork ? '1' : '0') }, [chatWork])
  useEffect(() => () => { releaseMicTest() }, [])

  const field = { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: dense ? 6 : 8 }
  const label = { fontSize: 10.5, fontWeight: 600, color: 'var(--ui-text-tertiary, #71717a)', textTransform: 'uppercase', letterSpacing: '0.05em' }
  const trigStyle = { width: '100%', minWidth: 0, overflow: 'hidden' }
  const valStyle = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block', flex: '1 1 auto', minWidth: 0 }
  const opt = text => jsx('span', { title: text, style: { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 232 }, children: text })
  const voiceItem = (value, text, disabled) => jsx(SelectItem, {
    value, disabled,
    // The native SelectItem indicator supplies the check mark and aria-selected.
    ...(codex ? {
      textValue: text,
      style: { height: 30, minHeight: 30, paddingBlock: 0, fontSize: 13, fontWeight: value === selectedValue ? 600 : 400 },
    } : {}),
    children: codex ? opt(text) : text,
  }, value)

  const pick = set => v => { set(v === SENTINEL_DEFAULT ? '' : v) }

  const stopMicTracks = stream => {
    for (const track of stream?.getTracks() ?? []) { try { track.stop() } catch {} }
  }
  const releaseMicTest = () => {
    const t = micTestRef.current
    micTestRef.current = null
    if (t) {
      try { if (t.raf !== undefined) cancelAnimationFrame(t.raf) } catch {}
      stopMicTracks(t.stream)
      try { t.ctx?.close().catch(() => {}) } catch {}
    }
    if (micBarRef.current) micBarRef.current.style.width = '0%'
  }
  const stopMicTest = () => {
    releaseMicTest()
    setMicTest({ phase: 'idle' })
  }
  const micTestOn = micTest.phase === 'pending' || micTest.phase === 'running'
  const toggleMicTest = async () => {
    if (micTestRef.current) { stopMicTest(); return }
    const attempt = micTestRef.current = {}
    setMicTest({ phase: 'pending' })
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micId ? { deviceId: { exact: micId } } : true })
      if (micTestRef.current !== attempt) { stopMicTracks(stream); return }
      attempt.stream = stream
      const actx = attempt.ctx = new AudioContext()
      await actx.resume()
      if (micTestRef.current !== attempt) return
      const an = actx.createAnalyser(); an.fftSize = 512
      const mute = actx.createGain(); mute.gain.value = 0
      actx.createMediaStreamSource(stream).connect(an); an.connect(mute); mute.connect(actx.destination)
      const buf = new Uint8Array(an.fftSize)
      const loop = () => {
        if (micTestRef.current !== attempt) return
        try {
          an.getByteTimeDomainData(buf)
          let s = 0
          for (let i = 0; i < buf.length; i++) { const d = (buf[i] - 128) / 128; s += d * d }
          const rms = Math.sqrt(s / buf.length)
          if (micBarRef.current) micBarRef.current.style.width = Math.min(100, Math.round(rms * 340)) + '%'
        } catch {}
        attempt.raf = requestAnimationFrame(loop)
      }
      loop()
      setMicTest({ phase: 'running' })
      navigator.mediaDevices.enumerateDevices?.()
        .then(list => { if (micTestRef.current === attempt) showDevices(list) })
        .catch(() => {})
    } catch (e) {
      if (micTestRef.current !== attempt) return
      releaseMicTest()
      const errorKey = e?.name === 'NotAllowedError' ? 'audio.permissionDenied'
        : (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') ? 'audio.notFound' : 'audio.unavailable'
      setMicTest({ phase: 'idle', errorKey })
    }
  }

  const fieldLabel = (key, help) => jsxs('div', { style: { ...label, display: 'flex', alignItems: 'center', gap: 5 }, children: [
    jsx('span', { children: msg(key) }),
    help && jsx(VoiceHelp, { locale: uiLocale, topic: msg(key), text: help }),
  ] })
  const notes = voiceCapabilityNotes(capabilities, uiLocale)
  const modelNote = ({key}) => key.startsWith('catalog.model') || key.startsWith('catalog.pagination') || key === 'catalog.requestedModel'
  const voiceHelp = codex ? [
    voiceGroups.some(group => group.label !== null) && voiceLanguageHint(uiLocale),
    ...notes.filter(modelNote).map(({text}) => text),
  ].filter(Boolean).join('\n') : msg('preferences.temporary')

  return jsxs('div', { style: { display: 'flex', flexDirection: 'column', width: '100%' }, children: [
    jsxs('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }, children: [
      jsx('div', { style: { fontSize: 13, fontWeight: 700, color: 'var(--foreground, #18181b)' }, children: 'Live Voice' }),
      botStatus && jsx('div', {
        style: { fontSize: 10.5, fontWeight: 600, color: botStatus.error ? '#dc2626' : '#3b82f6' },
        children: msg(botStatus.error ? 'settings.noHost' : 'call.connected')
      })
    ] }),
    jsxs('div', { style: field, children: [
      fieldLabel('settings.uiLocale', msg('settings.uiLocaleHelp')),
      jsx(VoiceUiLocaleSelect, { choice: readUiLocaleChoice(ctx.storage), locale: uiLocale, onChange: chooseUiLocale, style: trigStyle }),
    ] }),
    jsxs('div', { style: field, children: [
      jsx('div', { style: label, children: msg('settings.agent') }),
      jsxs(Select, { value: profile === '' ? '__auto' : profile, onValueChange: chooseProfile, children: [
        jsx(SelectTrigger, { style: trigStyle, 'aria-label': msg('settings.agent'), children: jsx(SelectValue, { style: valStyle }) }),
        jsxs(SelectContent, { children: [
          jsx(SelectItem, { value: '__auto', children: msg('settings.autoAgent') }),
          jsx(SelectItem, { value: SENTINEL_HOST, children: msg('settings.hostAgent') }),
          profile === 'default' && !bots.includes(profile) && jsx(SelectItem, { value: profile, children: opt(profile) }, 'fixed-default'),
          fixedMissing && jsx(SelectItem, { value: profile, disabled: true, children: opt(profile) }, 'fixed-unavailable'),
          ...[...new Set(bots)].filter(b => b !== '__auto' && b !== SENTINEL_HOST).map(b => jsx(SelectItem, { value: b, children: opt(b) }, 'bot-' + b))
        ] })
      ] })
    ] }),
    jsx('div', { style: { fontSize: 10, color: 'var(--ui-text-tertiary, #a1a1aa)', marginTop: -4, marginBottom: 8 }, children: profile === ''
      ? (autoName
        ? msg('settings.activeAgent', {agent: autoName}) : msg('settings.unverifiedAgent'))
      : msg('settings.fixedAgent', {agent: profile === SENTINEL_HOST ? msg('settings.hostAgent') : profile}) }),
    fixedMissing && botStatus && jsx('div', { role: 'status', children: msg('settings.pinnedUnavailable') }),
    jsxs('div', { style: field, children: [
      fieldLabel('settings.engine', msg(codex ? 'settings.codexEngine' : 'settings.legacyEngine')),
      jsxs(Select, { value: engine, onValueChange: chooseEngine, children: [
        jsx(SelectTrigger, { style: trigStyle, 'aria-label': msg('settings.engine'), children: jsx(SelectValue, { style: valStyle }) }),
        jsxs(SelectContent, { children: [
          jsx(SelectItem, { value: 'codex', children: opt('GPT-Live (Codex / ChatGPT)') }),
          jsx(SelectItem, { value: 'hermes', children: opt('Hermes (gpt-realtime-2.1)') })
        ] })
      ] }),
    ] }),
    jsxs('div', { style: field, children: [
      fieldLabel('settings.voice', voiceHelp),
      jsxs(Select, { value: selectedValue, onValueChange: selectVoice, children: [
        jsx(SelectTrigger, { style: trigStyle, 'aria-label': msg('settings.voice'), children: jsx(SelectValue, { style: valStyle, children: codex ? opt(selectedLabel) : undefined }) }),
        jsxs(SelectContent, { ...(codex ? { 'data-live-voice-list': '', style: {
          maxHeight: 'min(264px, var(--radix-select-content-available-height, 264px))',
        } } : {}), children: [
          codex && capabilities.stale && jsx('div', { role: 'status', style: { padding: '6px 10px', fontSize: 10, color: 'var(--ui-text-tertiary)' },
            children: jsx(ExpiredCapabilities, { snapshot: capabilities.snapshot, locale: uiLocale }) }),
          codex && voiceItem(PROVIDER_DEFAULT_VOICE, defaultLabel, !canSelectDefault),
          missingVoice && voiceItem(selectedValue, selectedLabel, true),
          ...voiceGroups.flatMap(group => {
            const items = group.voices.map(option => voiceItem(voiceSelectValue(option.id), voiceChoiceLabel(option, uiLocale), !canSelectVoice(option)))
            return group.label === null ? items : jsxs('div', { role: 'group', 'aria-label': group.label,
              ...(codex ? { style: { marginTop: 8, paddingTop: 2, borderTop: '1px solid var(--ui-stroke-tertiary)' } } : {}), children: [
                jsx('div', { 'aria-hidden': 'true', style: codex
                  ? { padding: '3px 8px', fontSize: 14, fontWeight: 600, lineHeight: '20px', color: 'var(--ui-text-secondary)' }
                  : { padding: '6px 10px 3px', fontSize: 10, fontWeight: 700, color: 'var(--ui-text-tertiary)' },
                  children: group.label }, 'group-label-' + group.label),
                ...items,
              ] }, 'group-' + group.label)
          })
        ] })
      ] }),
      codex && jsx('div', { style: { fontSize: 11, color: 'var(--ui-text-tertiary)' }, children: [
        jsxs('div', { role: 'status', children: [
          stored && jsx('div', { children: msg('preferences.stored', {voice: storedLabel}) }),
          preference.loading && jsx('div', { children: msg('preferences.loading') }),
          preference.errorKey && jsx('div', { children: msg(preference.errorKey) }),
          migrationState === 'pending' && jsx('div', { children: msg('preferences.importPending') }),
          capabilities.snapshot?.features?.sessionVoice?.status === 'unsupported' && jsx('div', { children:
            msg('preferences.runtimeUnsupported') }),
          capabilities.stale && jsx(ExpiredCapabilities, { snapshot: capabilities.snapshot, locale: uiLocale }),
          ...notes.filter(note => !modelNote(note)).map(({key, text}) => jsx('div', { children: text }, key)),
        ] }),
        jsxs('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4, padding: '4px 0' }, children: [
          jsx(Button, { size: 'sm', disabled: !draftReady, onClick: saveDraft, children: msg('preferences.save') }),
          jsx(Button, { variant: 'secondary', size: 'sm', disabled: !canEdit || stored.selectionMode !== 'explicit', onClick: resetPreference,
            children: msg('preferences.reset') }),
          migrationAllowed && jsx(Button, { variant: 'secondary', size: 'sm', disabled: !canEdit, onClick: reviewImport,
            children: msg('preferences.import') }),
        ] }),
        currentMigration && migrationAllowed && jsx('div', { role: 'group', 'aria-label': msg('preferences.confirmImport'), children: [
          currentMigration.candidate
            ? jsx('div', { children: msg('preferences.importTarget', {
                agent: endpoint.profile + (endpoint.connectionId ? ' · ' + endpoint.connectionId : ''),
                voice: currentMigration.candidate.id, source: currentMigration.candidate.source,
              }) })
            : jsx('div', { children: msg('preferences.noLegacy') }),
          currentMigration.candidate && !capabilities.canChoose(currentMigration.candidate.id) &&
            jsx('div', { children: msg('preferences.legacyUnavailable') }),
          currentMigration.candidate && jsx(Button, { size: 'sm', disabled: !canEdit || !capabilities.canChoose(currentMigration.candidate.id), onClick: confirmImport,
            children: msg('preferences.confirmImport') }),
          jsx(Button, { variant: 'secondary', size: 'sm', onClick: () => setMigration(null), children: msg('preferences.cancel') }),
        ] }),
        jsx(Button, { variant: 'secondary', size: 'sm', disabled: preference.busy || preference.loading, onClick: preference.load,
          children: msg('preferences.reload') }),
        jsx(Button, { variant: 'secondary', size: 'sm', onClick: capabilities.refresh, children: msg('preferences.refresh') })
      ] }),
      jsx(VoicePreviewControl, { locale: uiLocale, endpoint, snapshot: stored, voice: visibleVoice, outputId: outId,
        enabled: !!(codex && endpoint && visibleVoice && selectedOption && canSelectVoice(selectedOption)),
        current: () => routing.isCurrent(scope) }),
    ] }),
    jsxs('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }, children: [
      jsx(Switch, { checked: chatWork, 'aria-label': msg('settings.workInChat'), onCheckedChange: v => setChatWork(!!v) }),
      jsx('span', { style: { fontSize: 11.5, lineHeight: 1.3 }, children: msg('settings.workInChat') }),
      jsx(VoiceHelp, { locale: uiLocale, topic: msg('settings.workInChat'), text: msg('settings.workHelp') }),
    ] }),
    jsx('div', { style: { ...label, marginTop: 6, marginBottom: 6, borderTop: '1px solid var(--ui-stroke-secondary, rgba(127,127,127,0.25))', paddingTop: 8 }, children: msg('settings.audio') }),
    jsxs('div', { style: field, children: [
      fieldLabel('audio.microphone', !devs.mics.some(d => d.label) ? msg('audio.devicesHelp') : null),
      jsxs(Select, { value: micId || SENTINEL_DEFAULT, onValueChange: value => {
        stopMicTest()
        pick(setMicId)(value)
      }, children: [
        jsx(SelectTrigger, { style: trigStyle, 'aria-label': msg('audio.microphone'), children: jsx(SelectValue, { style: valStyle }) }),
        jsxs(SelectContent, { children: [
          jsx(SelectItem, { value: SENTINEL_DEFAULT, children: msg('audio.systemDefault') }),
          ...devs.mics.map((d, i) => jsx(SelectItem, { value: String(d.deviceId), children: opt(d.label || msg('audio.microphoneNumber', {number: i + 1})) }, 'mic-' + i))
        ] })
      ] })
    ] }),
    jsxs('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: -4, marginBottom: 10 }, children: [
      jsx(Button, {
        variant: micTestOn ? 'destructive' : 'secondary', size: 'sm',
        onClick: toggleMicTest,
        style: { flexShrink: 0 },
        children: msg(micTestOn ? 'audio.stop' : 'audio.test')
      }),
      jsx('div', { 'aria-hidden': 'true', style: { flex: 1, height: 7, borderRadius: 4, background: 'rgba(127,127,127,0.22)', overflow: 'hidden' }, children:
        jsx('div', { ref: micBarRef, style: { height: '100%', width: '0%', background: micTest.errorKey ? '#dc2626' : '#22c55e' } })
      })
    ] }),
    micTestOn && jsx('div', { role: 'status', style: { fontSize: 10, marginTop: -6, marginBottom: 8 },
      children: msg(micTest.phase === 'pending' ? 'audio.waiting' : 'audio.speak') }),
    micTest.errorKey && jsx('div', { role: 'status', style: { fontSize: 10.5, color: '#dc2626', marginTop: -6, marginBottom: 8, lineHeight: 1.4 }, children: msg(micTest.errorKey) }),
    jsxs('div', { style: { ...field, marginBottom: 4 }, children: [
      jsx('div', { style: label, children: msg('audio.output') }),
      jsxs(Select, { value: outId || SENTINEL_DEFAULT, onValueChange: pick(setOutId), children: [
        jsx(SelectTrigger, { style: trigStyle, 'aria-label': msg('audio.output'), children: jsx(SelectValue, { style: valStyle }) }),
        jsxs(SelectContent, { children: [
          jsx(SelectItem, { value: SENTINEL_DEFAULT, children: msg('audio.systemDefault') }),
          ...devs.outs.map((d, i) => jsx(SelectItem, { value: String(d.deviceId), children: opt(d.label || msg('audio.outputNumber', {number: i + 1})) }, 'out-' + i))
        ] })
      ] })
    ] }),
    jsx('div', { style: { borderTop: '1px solid var(--ui-stroke-secondary, rgba(127,127,127,0.25))', marginTop: 6, paddingTop: 8 }, children: jsx(CodexSection, { ctx, locale: uiLocale }) })
  ] })
}

// ── íconos ───────────────────────────────────────────────────────────────────

function CodexSection({ ctx, locale }) {
  const msg = (key, params) => uiMessage(locale, key, params)
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [localMsg, setLocalMsg] = useState('')
  const [usage, setUsage] = useState(null)
  const [usageBusy, setUsageBusy] = useState(false)
  const usageBusyRef = useRef(false)

  const loadUsage = () => {
    if (usageBusyRef.current) return
    usageBusyRef.current = true
    setUsageBusy(true)
    const codexP = ctx.rest('/codex/usage', { timeoutMs: 30000 }).catch(e => ({ ok: false, error: String(e?.message || e).slice(0, 100) }))
    const voiceP = ctx.rest('/voice/usage', { timeoutMs: 15000 }).catch(() => ({ ok: false }))
    Promise.all([codexP, voiceP]).then(pair => {
      const cx = pair[0] && typeof pair[0] === 'object' ? pair[0] : { ok: false }
      setUsage(Object.assign({}, cx, { voice: pair[1] || null }))
    }).finally(() => { usageBusyRef.current = false; setUsageBusy(false) })
  }
  const load = () => {
    ctx.rest('/codex/status', { timeoutMs: 20000 })
      .then(r => setSt(r))
      .catch(e => setSt({ error: httpMessage(e).slice(0, 240), backendMissing: bareRouteFailure(e) }))
  }
  useEffect(() => { load() }, [])
  const loginStatus = st && st.login ? st.login.status : null
  useEffect(() => {
    if (loginStatus !== 'pending') return
    const t = setInterval(load, 2500)
    return () => clearInterval(t)
  }, [loginStatus])

  const refreshSoon = () => { setTimeout(load, 700); setTimeout(load, 3000) }
  const start = async () => {
    if (busy) return
    setBusy(true); setLocalMsg('')
    try { await ctx.rest('/codex/login/start', { method: 'POST' }); refreshSoon() }
    catch (e) { setLocalMsg(String(e?.message || e).slice(0, 140)) }
    finally { setBusy(false) }
  }
  const cancel = async () => {
    try { await ctx.rest('/codex/login/cancel', { method: 'POST' }) } catch {}
    refreshSoon()
  }
  // The sign-in belongs to Hermes: the plugin never deletes ~/.codex/auth.json.
  const HERMES_LOGOUT = 'hermes auth logout openai-codex'
  const logout = () => {
    setLocalMsg('sign-out-help')
  }
  const copy = text => { try { navigator.clipboard?.writeText(text) } catch {} }

  let chip = { text: '…', color: 'var(--ui-text-tertiary, #71717a)' }
  if (st && st.error) chip = { text: msg('settings.noHost'), color: '#dc2626' }
  else if (st) {
    const oauth = st.codexOauth
    const lane = st.lane
    if (st.login && st.login.status === 'pending') chip = { text: msg('session.pending'), color: '#ca8a04' }
    else if (lane === 'codex-oauth' && (oauth === 'valid' || oauth === 'expired')) chip = { text: msg(oauth === 'valid' ? 'session.active' : 'session.renew'), color: '#16a34a' }
    else if (lane === 'configured' || lane === 'env') chip = { text: msg('session.apiKey'), color: '#ca8a04' }
    else chip = { text: msg('session.none'), color: '#dc2626' }
  }
  const pending = st && st.login && st.login.status === 'pending'
  const loginErr = st && st.login && st.login.status === 'error'
    ? msg(({timeout: 'session.timeout', codex_missing: 'session.codexMissing'})[st.login.message_code] ?? 'session.failed') : ''
  const doneMsg = st && st.login && st.login.status === 'done' ? msg('session.signedIn') : ''
  const active = st && st.lane === 'codex-oauth' && (st.codexOauth === 'valid' || st.codexOauth === 'expired')

  const cbtn = (label, onClick, tone) => jsx('button', {
    type: 'button', onClick, disabled: busy,
    style: {
      flex: 1, padding: '6px 0', borderRadius: 8, fontSize: 11.5, fontWeight: 600,
      cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1,
      border: '1px solid ' + (tone === 'danger' ? 'rgba(220,38,38,0.45)' : tone === 'muted' ? 'rgba(127,127,127,0.4)' : 'rgba(59,130,246,0.45)'),
      background: tone === 'danger' ? 'rgba(220,38,38,0.08)' : tone === 'muted' ? 'transparent' : 'rgba(59,130,246,0.10)',
      color: tone === 'danger' ? '#dc2626' : tone === 'muted' ? 'var(--ui-text-tertiary, #71717a)' : '#3b82f6'
    },
    children: label
  })

  return jsxs('div', { style: { display: 'flex', flexDirection: 'column' }, children: [
    jsxs('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }, children: [
      jsx('div', { style: { flex: 1, fontSize: 10.5, fontWeight: 600, color: 'var(--ui-text-tertiary, #71717a)', textTransform: 'uppercase', letterSpacing: '0.05em' }, children: msg('session.title') }),
      jsx('button', {
        type: 'button', title: msg('session.info'),
        onClick: () => setShowInfo(x => !x),
        style: {
          width: 16, height: 16, borderRadius: '50%', padding: 0, lineHeight: 1,
          border: '1px solid rgba(127,127,127,0.45)', cursor: 'pointer',
          background: showInfo ? '#3b82f6' : 'transparent',
          color: showInfo ? '#ffffff' : 'var(--ui-text-tertiary, #71717a)',
          fontSize: 10, fontWeight: 700
        },
        children: 'i'
      }),
      jsx('div', { style: { fontSize: 11, fontWeight: 700, color: chip.color }, children: chip.text })
    ] }),
    showInfo && jsx('div', {
      style: { fontSize: 11, lineHeight: 1.5, color: 'var(--ui-text-tertiary, #71717a)', background: 'rgba(127,127,127,0.08)', borderRadius: 8, padding: '8px 10px', marginBottom: 8 },
      children: msg('session.help', {command: HERMES_LOGOUT})
    }),
    pending && jsxs('div', { style: { fontSize: 11.5, marginBottom: 8, lineHeight: 1.7 }, children: [
      jsxs('div', { children: [
        msg('session.openLink') + ' ',
        jsx('span', { style: { fontWeight: 600 }, children: 'auth.openai.com/codex/device' }),
        ' ',
        jsx('button', { type: 'button', onClick: () => copy(st.login.url || 'https://auth.openai.com/codex/device'), title: msg('session.copyLink'), style: { border: 'none', background: 'none', color: '#3b82f6', cursor: 'pointer', fontSize: 11, padding: 0 }, children: msg('session.copy') })
      ] }),
      jsxs('div', { children: [
        msg('session.enterCode') + ' ',
        jsx('span', { style: { fontFamily: 'ui-monospace, monospace', fontWeight: 700, fontSize: 13, letterSpacing: '0.06em' }, children: st.login.code || '…' }),
        ' ',
        jsx('button', { type: 'button', onClick: () => copy(st.login.code || ''), title: msg('session.copyCode'), style: { border: 'none', background: 'none', color: '#3b82f6', cursor: 'pointer', fontSize: 11, padding: 0 }, children: msg('session.copy') })
      ] }),
      jsx('div', { style: { color: '#ca8a04' }, children: msg('session.pending') })
    ] }),
    doneMsg && jsx('div', { style: { fontSize: 11, color: '#16a34a', marginBottom: 6 }, children: doneMsg }),
    loginErr && jsx('div', { style: { fontSize: 11, color: '#dc2626', marginBottom: 6, whiteSpace: 'pre-wrap' }, children: loginErr }),
    localMsg && jsx('div', { style: { fontSize: 11, color: '#dc2626', marginBottom: 6 }, children: localMsg === 'sign-out-help' ? msg('session.help', {command: HERMES_LOGOUT}) : localMsg }),
    st?.backendMissing && jsx('div', { role: 'status', children: msg('call.backendMissing') }),
    // Account usage is independent of discovery; only read it on request.
    jsxs('div', { style: { marginBottom: 8 }, children: [
      jsxs('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }, children: [
        jsx('div', { style: { fontSize: 10, fontWeight: 700, color: 'var(--ui-text-tertiary, #71717a)', textTransform: 'uppercase', letterSpacing: '0.05em' }, children: msg('usage.title') }),
        jsxs('button', { type: 'button', title: msg('usage.refresh'), onClick: loadUsage, style: { display: 'inline-flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', color: usageBusy ? 'var(--ui-text-tertiary, #71717a)' : '#3b82f6', cursor: usageBusy ? 'default' : 'pointer', fontSize: 11, padding: 0 }, children: [
          usageBusy
            ? jsx('span', { style: { position: 'relative', width: 11, height: 11, display: 'inline-block' }, children: jsx(SpinnerRing, { inset: 0 }) })
            : jsx('svg', { width: 11, height: 11, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', children: [jsx('path', { d: 'M21 12a9 9 0 1 1-3-6.7' }), jsx('path', { d: 'M21 3v6h-6' })] }),
          msg('usage.refresh')
        ] })
      ] }),
    ] }),
    (usage && usage.ok) && jsxs('div', { style: { marginBottom: 8 }, children: [
      (usage.voice && usage.voice.ok) && (function () {
        const v = usage.voice
        const r5 = v.rolling5h || {}
        const r5min = Number((r5.audioMinutes != null && r5.audioMinutes > 0) ? r5.audioMinutes : (r5.minutes || 0))
        const cap = VOICE_CAP_MIN(usage.plan)
        const lo = cap ? cap[0] : 0
        const pct = lo ? Math.max(0, Math.min(100, Math.round(r5min / lo * 100))) : 0
        const color = pct >= 80 ? '#dc2626' : pct >= 50 ? '#ca8a04' : '#16a34a'
        const capTxt = cap ? ('~' + cap[0] + (cap[1] !== cap[0] ? '-' + cap[1] : '') + ' min') : ''
        const used = r5min >= 1 ? new Intl.NumberFormat(locale, {maximumFractionDigits: 1}).format(r5min) + ' min' : Math.round(r5min * 60) + ' s'
        const r24 = v.rolling24h || {}
        const r24min = Math.round(Number(r24.audioMinutes > 0 ? r24.audioMinutes : (r24.minutes || 0)))
        return jsxs('div', { style: { marginBottom: 8 }, children: [
          jsxs('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--ui-text-tertiary, #71717a)' }, children: [
            jsx('span', { children: msg('usage.rolling') }),
            jsx('span', { style: { fontWeight: 700, color: cap ? color : 'var(--ui-text-tertiary, #71717a)' }, children: used + (capTxt ? ' / ' + capTxt : '') })
          ] }),
          cap && jsx('div', { style: { height: 4, borderRadius: 2, background: 'rgba(127,127,127,0.18)', marginTop: 2, overflow: 'hidden' }, children:
            jsx('div', { style: { height: 4, width: pct + '%', background: color } }) }),
          jsxs('div', { style: { fontSize: 10, color: 'var(--ui-text-tertiary, #71717a)', marginTop: 2, display: 'flex', justifyContent: 'space-between' }, children: [
            jsx('span', { children: msg('usage.day', {minutes: r24min}) }),
            jsx('span', { children: msg('usage.week', {calls: v.week?.sessions ?? 0, minutes: Math.round(v.week?.minutes ?? 0)}) })
          ] }),
          jsx('div', { style: { fontSize: 9.5, color: 'var(--ui-text-tertiary, #71717a)', marginTop: 1 }, children: msg('usage.measured') })
        ] })
      })(),
      (usage.windows && Object.keys(usage.windows).length > 0) && jsx('div', { style: { fontSize: 10, fontWeight: 700, color: 'var(--ui-text-tertiary, #71717a)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }, children: 'Codex' + (usage.plan ? ' · ' + usage.plan : '') }),
      ...Object.keys(usage.windows || {}).map(label => {
        const w = usage.windows[label] || {}
        const pct = Math.max(0, Math.min(100, Number(w.usedPercent) || 0))
        const color = pct >= 85 ? '#dc2626' : pct >= 60 ? '#ca8a04' : '#16a34a'
        let reset = ''
        if (w.resetsAt) {
          try {
            const num = Number(w.resetsAt)
            const ms = num > 1e12 ? num : num * 1000
            const dt = new Date(ms)
            reset = msg('usage.reset', {time: dt.toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })})
          } catch {}
        }
        return jsxs('div', { style: { fontSize: 10.5, color: 'var(--ui-text-tertiary, #71717a)', marginBottom: 5 }, children: [
          jsxs('div', { style: { display: 'flex', justifyContent: 'space-between' }, children: [
            jsx('span', { children: usageWindowLabel(label, locale) }),
            jsx('span', { style: { fontWeight: 700, color }, children: msg('usage.used', {percent: new Intl.NumberFormat(locale, {style: 'percent'}).format(pct / 100)}) + (pct >= 90 ? ' · ' + msg('usage.nearLimit') : '') })
          ] }),
          jsx('div', { style: { height: 4, borderRadius: 2, background: 'rgba(127,127,127,0.18)', marginTop: 2, overflow: 'hidden' }, children:
            jsx('div', { style: { height: 4, width: pct + '%', background: color } }) }),
          reset && jsx('div', { style: { marginTop: 1 }, children: reset })
        ] }, 'ux-' + label)
      })
    ] }),
    jsxs('div', { style: { display: 'flex', gap: 6 }, children: [
          pending ? cbtn(msg('session.restart'), start) : cbtn(active ? msg('session.restart') : msg('session.signIn'), start),
          pending ? cbtn(msg('preferences.cancel'), cancel, 'danger') : (active ? cbtn(msg('session.signOut'), logout, 'danger') : null)
        ] })
  ] })
}

function HangupIcon({ size = 15, color = 'currentColor' }) {
  return jsx('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
    style: { transform: 'rotate(133deg)' },
    children: jsx('path', { d: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z' })
  })
}

function MicIcon({ size = 15, color = 'currentColor' }) {
  return jsx('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
    children: [
      jsx('path', { d: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z' }),
      jsx('path', { d: 'M19 10v2a7 7 0 0 1-14 0v-2' }),
      jsx('line', { x1: 12, y1: 19, x2: 12, y2: 22 })
    ]
  })
}

function MicOffIcon({ size = 15, color = 'currentColor' }) {
  return jsxs('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
    children: [
      jsx('line', { x1: 2, y1: 2, x2: 22, y2: 22 }),
      jsx('path', { d: 'M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V5a3 3 0 0 0-5.94-.6' }),
      jsx('path', { d: 'M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23' }),
      jsx('line', { x1: 12, y1: 19, x2: 12, y2: 22 })
    ]
  })
}

function GearIcon({ size = 12, color = 'currentColor' }) {
  return jsx('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
    children: [
      jsx('circle', { cx: 12, cy: 12, r: 3 }),
      jsx('path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' })
    ]
  })
}

// ── botón del composer ───────────────────────────────────────────────────────

function TrIcon({ size = 13, color = 'currentColor' }) {
  return jsx('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: 2.2, strokeLinecap: 'round', children: [
    jsx('line', { x1: 4, y1: 7, x2: 20, y2: 7 }),
    jsx('line', { x1: 4, y1: 12, x2: 20, y2: 12 }),
    jsx('line', { x1: 4, y1: 17, x2: 13, y2: 17 })
  ] })
}

// Panel de transcripción: popover anclado al botón (transitorio, se cierra solo).
function callStatusKey({ err, spkBot, spkUser, stage }) {
  if (err) return 'call.error'
  if (spkBot) return 'call.speaking'
  if (spkUser) return 'call.listening'
  if (stage === 'connected') return 'call.live'
  if (stage === 'idle') return null
  if (stage === 'disconnected' || stage === 'failed' || stage === 'closed' || stage === 'error') return `call.${stage}`
  return 'call.connecting'
}

function LivePanel({ locale }) {
  const s = useLiveState()
  const stop = () => { try { window.__talkLiveHandle?.close() } catch {} }
  const dot = s.err ? '#dc2626' : (s.stage === 'connected' ? '#22c55e' : '#f59e0b')
  const statusKey = callStatusKey(s)
  const status = statusKey ? uiMessage(locale, statusKey) : ''
  return jsxs('div', { style: { display: 'flex', flexDirection: 'column' }, children: [
    jsxs('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '10px 14px 6px' }, children: [
      jsxs('div', { style: { display: 'flex', alignItems: 'center', minWidth: 0 }, children: [
        jsx('span', { style: { width: 7, height: 7, borderRadius: '50%', flexShrink: 0, marginRight: 7, background: dot } }),
        jsx('div', { style: { fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: bus.botName || 'Live Voice' })
      ] }),
      jsx('div', { style: { fontSize: 10.5, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', flexShrink: 0, color: s.err ? '#dc2626' : (s.spkBot ? '#7c3aed' : '#3b82f6') }, children: status })
    ] }),
    jsx(TranscriptView, { max: 240, locale }),
    jsx('div', { style: { padding: '6px 14px 12px' }, children: jsx(Button, {
      variant: 'destructive',
      onClick: stop,
      style: { width: '100%' },
      children: uiMessage(locale, 'call.hangUp')
    }) })
  ] })
}

function ComposerLiveButton({ ctx }) {
  const settings = initialVoiceSettings(ctx)
  const hostLocale = useHostUiLocale()?.locale
  const [, refreshLocale] = useState(0)
  const uiLocale = resolveUiLocale(ctx.storage, hostLocale)
  const msg = (key, params) => uiMessage(uiLocale, key, params)
  const s = useLiveState()
  const [busy, setBusy] = useState(false)
  const [cfg, setCfg] = useState(false)
  const [micHover, setMicHover] = useState(false)
  const [muteHover, setMuteHover] = useState(false)
  const [gearHover, setGearHover] = useState(false)
  const [trHover, setTrHover] = useState(false)
  const [showTr, setShowTr] = useState(false)
  const btnRef = useRef(null)

  // click derecho: bonus (la app lo intercepta más arriba; si llega, abre config)
  useEffect(() => {
    const h = e => {
      const el = btnRef.current
      if (!el) return
      const wrap = el.parentElement
      if (!wrap || !wrap.contains(e.target)) return
      e.preventDefault(); e.stopPropagation()
      setCfg(x => !x)
    }
    document.addEventListener('contextmenu', h, true)
    return () => document.removeEventListener('contextmenu', h, true)
  }, [])

  const toggle = async () => {
    if (_localCall || s.live) { try { window.__talkLiveHandle?.close() } catch {}; return }
    if (busy || bus.live) return
    try { window.__talkLiveHandle?.close() } catch {}
    setBusy(true)
    try {
      const { profile, engine } = settings
      const endpoint = voiceEndpoint(profile)
      const micId = ctx.storage.get(KEY_MIC) || ''
      const outId = ctx.storage.get(KEY_OUT) || ''
      await startLive(ctx, { endpoint, profileSelection: profile, scopedVoice: engine === 'hermes' ? hermesVoiceFor(endpoint) : undefined,
        micId, outId, engine, uiLocale, log: () => {},
        onHandle: handle => { window.__talkLiveHandle = handle } })
    } catch (e) {
      let m = e?.cause === 'voice-route' ? msg('call.gatewayLost') : backendHint(e, uiLocale)
      if (m.includes('LIVE_SIN_QUOTA')) m = msg('call.quota')
      else if (m.includes('LIVE_HANDOFF_NO_SOPORTADO')) m = msg('call.noHandoff')
      m = m.slice(0, 240)
      bus.set({ err: m, live: false, stage: 'error', widget: true, micLevel: 0, remoteLevel: 0 })
      try { if (sdk.host && sdk.host.notifyError) sdk.host.notifyError(String(m), 'Live Voice') } catch {}
    } finally { setBusy(false) }
  }

  const live = s.live && s.stage === 'connected'
  useEffect(() => { if (!s.live && showTr) setShowTr(false) }, [s.live, showTr])
  const connecting = busy || (s.live && s.stage !== 'connected' && s.stage !== 'error' && s.stage !== 'failed')
  const cs = 'var(--composer-control-size, 30px)'

  return jsxs('span', {
    'data-context-menu-skip': 'true',
    style: { display: 'inline-flex', alignItems: 'center', gap: 3 },
    children: [
      jsx('button', {
        ref: btnRef,
        type: 'button',
        'data-live-voice-call': '',
        'data-context-menu-skip': 'true',
        title: msg(live || connecting ? 'call.hangUp' : 'call.start'),
        onClick: toggle,
        onMouseEnter: () => setMicHover(true),
        onMouseLeave: () => setMicHover(false),
        style: {
          width: cs, height: cs, borderRadius: '50%', padding: 0, position: 'relative',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          border: 'none', cursor: 'pointer', overflow: 'visible',
          background: live
            ? (micHover ? '#1e293b' : '#0f172a')
            : (micHover ? 'var(--chrome-action-hover, rgba(0,0,0,0.06))' : 'transparent'),
          color: live ? '#ffffff' : (micHover ? 'var(--foreground, #18181b)' : 'var(--ui-text-tertiary, #71717a)'),
          boxShadow: live
            ? (micHover
              ? '0 0 0 1.5px rgba(239,68,68,0.55), 0 2px 12px rgba(239,68,68,0.28)'
              : '0 0 0 1.5px rgba(96,165,250,0.5), 0 2px 10px rgba(37,99,235,0.22)')
            : (micHover ? '0 0 0 1px var(--border, rgba(0,0,0,0.12))' : 'none'),
          transform: micHover ? 'scale(1.05)' : 'scale(1)',
          transition: 'background 160ms, color 160ms, box-shadow 160ms, transform 160ms'
        },
        children: [
          connecting && jsx(SpinnerRing, {}),
          (live && !connecting)
            ? (micHover ? jsx(HangupIcon, { size: 15 }) : jsx(LiveBars, { size: 10, count: 5 }))
            : jsx(MicIcon, { size: 15 })
        ]
      }),
      live && jsx('button', {
        type: 'button',
        'data-context-menu-skip': 'true',
        title: msg(s.muted ? 'call.unmute' : 'call.mute'),
        onClick: () => { try { window.__talkLiveHandle && window.__talkLiveHandle.toggleMute() } catch {} },
        onMouseEnter: () => setMuteHover(true),
        onMouseLeave: () => setMuteHover(false),
        style: {
          width: 24, height: 24, borderRadius: '50%', padding: 0, border: 'none', cursor: 'pointer',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          background: s.muted ? 'rgba(245,158,11,0.22)' : (muteHover ? 'var(--chrome-action-hover, rgba(0,0,0,0.09))' : 'transparent'),
          color: s.muted ? '#f59e0b' : (muteHover ? 'var(--foreground, #18181b)' : 'var(--ui-text-tertiary, #71717a)'),
          boxShadow: s.muted
            ? '0 0 0 1.5px rgba(245,158,11,0.55)'
            : (muteHover ? '0 0 0 1px var(--border, rgba(0,0,0,0.14))' : 'none'),
          opacity: (s.muted || muteHover) ? 1 : 0.8,
          transform: muteHover ? 'scale(1.1)' : 'scale(1)',
          transition: 'background 140ms, color 140ms, box-shadow 140ms, transform 140ms'
        },
        children: s.muted ? jsx(MicOffIcon, { size: 14 }) : jsx(MicIcon, { size: 14 })
      }),
      live && jsx('span', {
        'data-context-menu-skip': 'true',
        style: { display: 'inline-flex', alignItems: 'center' },
        children: jsx(Popover, {
          open: showTr,
          onOpenChange: setShowTr,
          children: [
            jsx(PopoverTrigger, { asChild: true, children: jsx('button', {
              type: 'button',
              'data-context-menu-skip': 'true',
              title: msg('call.transcript'),
              onMouseEnter: () => setTrHover(true),
              onMouseLeave: () => setTrHover(false),
              style: {
                width: 22, height: 22, borderRadius: '50%', padding: 0, border: 'none', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: (showTr || trHover) ? 'var(--chrome-action-hover, rgba(0,0,0,0.08))' : 'transparent',
                color: showTr ? '#3b82f6' : (trHover ? 'var(--foreground, #18181b)' : 'var(--ui-text-tertiary, #71717a)'),
                opacity: (showTr || trHover) ? 1 : 0.85,
                transition: 'background 140ms, color 140ms'
              },
              children: jsx(TrIcon, { size: 13 })
            }) }),
            jsx(PopoverContent, { side: 'top', align: 'end', sideOffset: 8, style: { width: 320 },
              onFocusOutside: e => { try { e.preventDefault() } catch {} },
              children: jsx(LivePanel, { locale: uiLocale }) })
          ]
        })
      }),
      jsx('span', {
        'data-context-menu-skip': 'true',
        style: { display: 'inline-flex', alignItems: 'center' },
        children: jsx(Popover, {
          open: cfg,
          onOpenChange: setCfg,
          children: [
            jsx(PopoverTrigger, { asChild: true, children: jsx('button', {
              type: 'button',
              'data-context-menu-skip': 'true',
              title: msg('call.configure'),
              onMouseEnter: () => setGearHover(true),
              onMouseLeave: () => setGearHover(false),
              style: {
                width: 22, height: 22, borderRadius: '50%', padding: 0, border: 'none', cursor: 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: (gearHover || cfg) ? 'var(--chrome-action-hover, rgba(0,0,0,0.08))' : 'transparent',
                color: (gearHover || cfg) ? '#3b82f6' : 'var(--ui-text-tertiary, #71717a)',
                opacity: (gearHover || cfg) ? 1 : 0.6,
                transform: gearHover ? 'scale(1.12)' : 'scale(1)',
                transition: 'opacity 140ms, background 140ms, color 140ms, transform 140ms'
              },
              children: jsx(GearIcon, { size: 12 })
            }) }),
            jsx(PopoverContent, {
              side: 'top', align: 'end', sideOffset: 8,
              style: { width: 300 },
              onFocusOutside: e => { try { e.preventDefault() } catch {} },
              children: jsx(ConfigForm, { ctx, hostLocale, onUiLocaleChange: () => refreshLocale(n => n + 1) })
            })
          ]
        })
      }),
      jsx('span', { style: { display: 'none' } })
    ]
  })
}

// ── transcripción en vivo (estilo codex live) ────────────────────────────────

function renderBubble(m, key, locale) {
  if (m.role === 'sys') return jsx('div', { style: { textAlign: 'center', fontSize: 10.5, color: '#8e8e93', lineHeight: 1.4, padding: '0 8px' }, children: m.text }, 'tr-' + key)
  if (m.role === 'tool') return jsx('div', { style: { display: 'flex', justifyContent: 'center' }, children: jsxs('span', {
    style: { display: 'inline-flex', alignItems: 'flex-start', gap: 5, fontSize: 10, color: '#b0b0b6', background: 'rgba(127,127,127,0.14)', border: '1px solid rgba(127,127,127,0.18)', borderRadius: 10, padding: '3px 9px', maxWidth: '92%', lineHeight: 1.45, textAlign: 'left' }, children: [
      jsx('span', { style: { flexShrink: 0, opacity: 0.9 }, children: '⚙︎' }),
      jsx('span', { style: { wordBreak: 'break-word' }, children: m.text })
    ] }) }, 'tr-' + key)
  const isUser = m.role === 'user'
  return jsxs('div', {
    style: { display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start' },
    children: [
      jsx('div', { style: { fontSize: 10, fontWeight: 600, color: '#8e8e93', margin: isUser ? '0 7px 1px 0' : '0 0 1px 7px' }, children: isUser ? uiMessage(locale, 'call.you') : (bus.botName || 'Live Voice') }),
      jsx('div', {
        style: {
          maxWidth: '84%', padding: '6px 11px', borderRadius: 15, fontSize: 12, lineHeight: 1.35,
          background: isUser ? '#0a84ff' : '#2c2c2e', color: '#ffffff',
          borderBottomRightRadius: isUser ? 5 : 15, borderBottomLeftRadius: isUser ? 15 : 5,
          opacity: m.done === false ? 0.72 : 1, whiteSpace: 'pre-wrap', wordBreak: 'break-word'
        },
        children: m.text
      })
    ]
  }, 'tr-' + key)
}

function useTranscriptRev() {
  const [rev, setRev] = useState(bus.transcriptRev)
  useEffect(() => {
    const h = () => setRev(bus.transcriptRev)
    window.addEventListener('talk-desktop:state', h)
    return () => window.removeEventListener('talk-desktop:state', h)
  }, [])
  return rev
}

function TranscriptView({ expanded, onToggle, max = 66, locale }) {
  const rev = useTranscriptRev()
  const boxRef = useRef(null)
  const atBottomRef = useRef(true)
  const [more, setMore] = useState(false)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    if (atBottomRef.current) { el.scrollTop = el.scrollHeight; if (more) setMore(false) }
    else setMore(true)
  }, [rev, expanded])
  const onScroll = () => {
    const el = boxRef.current
    if (!el) return
    const at = el.scrollHeight - el.scrollTop - el.clientHeight < 26
    atBottomRef.current = at
    if (at && more) setMore(false)
  }
  const scrollDown = () => {
    const el = boxRef.current
    if (el) el.scrollTop = el.scrollHeight
    atBottomRef.current = true
    setMore(false)
  }
  const items = transcript.slice(-60)
  return jsxs('div', { style: { padding: '0 12px 8px' }, children: [
    jsxs('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4, cursor: onToggle ? 'pointer' : 'default' },
      onClick: onToggle || undefined, children: [
        jsx('div', { style: { fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', color: '#a1a1aa', textTransform: 'uppercase' }, children: uiMessage(locale, 'call.conversation') }),
        onToggle && jsx('div', { style: { fontSize: 10, color: '#a1a1aa' }, children: uiMessage(locale, expanded ? 'call.hide' : 'call.showAll') })
      ]
    }),
    jsx('div', { style: { position: 'relative' }, children: [
      jsx('div', { ref: boxRef, onScroll, style: { maxHeight: max, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 2, paddingBottom: 4 }, children:
        items.length === 0
          ? jsxs('div', { style: { padding: '22px 10px 18px', textAlign: 'center', color: '#8e8e93' }, children: [
              jsx(TrIcon, { size: 18, color: '#8e8e93' }),
              jsx('div', { style: { fontSize: 10.5, marginTop: 7, lineHeight: 1.4 }, children: uiMessage(locale, 'call.noTranscript') })
            ] })
          : items.map((m, i) => renderBubble(m, i, locale))
      }),
      more && jsx('button', {
        type: 'button', onClick: scrollDown,
        style: { position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)', border: 'none', borderRadius: 999, padding: '3px 10px', fontSize: 10, fontWeight: 700, cursor: 'pointer', background: '#3b82f6', color: '#ffffff', boxShadow: '0 2px 8px rgba(0,0,0,0.3)', zIndex: 2 },
        children: uiMessage(locale, 'call.newMessages')
      })
    ] })
  ] })
}

// ── registro de contribuciones ───────────────────────────────────────────────

export default {
  id: 'talk-desktop',
  name: 'Live Voice',
  register(ctx) {
    ctx.register({
      id: 'composer-live',
      area: 'composer.leading',
      render: () => jsx(ComposerLiveButton, { ctx })
    })
  }
}


