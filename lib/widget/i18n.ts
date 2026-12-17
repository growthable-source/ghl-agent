/**
 * Visitor-facing strings for the chat widget (app/widget/[id]/embed and
 * the components it renders), in every language the widget ships.
 *
 * Pure module — no React, no DB — so it runs in the embed (client), the
 * dashboard preview, and vitest alike.
 *
 * Rules:
 *   - `en` is the source of truth. Every other locale must have every
 *     key (lib/widget/i18n.test.ts enforces it), and `t()` falls back to
 *     `en` for anything missing at runtime anyway.
 *   - `{name}` placeholders are filled by `t(lang, key, { name })`.
 *   - Admin-authored copy (title, subtitle, welcome message, queue
 *     message, "Powered by" text, launcher labels) always wins. Only the
 *     stock English DEFAULTS stored on ChatWidget are swapped for the
 *     visitor's language — see localizeDefaultCopy().
 */

export const WIDGET_LANGS = ['en', 'es'] as const
export type WidgetLang = (typeof WIDGET_LANGS)[number]

/** What the operator picks in settings. 'auto' = match the visitor's browser. */
export const WIDGET_LANGUAGE_SETTINGS = ['auto', 'en', 'es'] as const
export type WidgetLanguageSetting = (typeof WIDGET_LANGUAGE_SETTINGS)[number]

export const en = {
  // ── Load / fatal ───────────────────────────────────────────────
  chatUnavailable: 'Chat unavailable',
  genericError: 'Something went wrong.',

  // ── Header ─────────────────────────────────────────────────────
  liveHelpTitle: 'Get live help on a screen share',
  startVoiceCall: 'Start voice call',
  moreOptions: 'More options',
  menuNewConversation: 'Start new conversation',
  menuClearChat: 'Clear chat (local only)',
  menuEmailTranscript: 'Email me a transcript',
  menuRateChat: 'Rate this chat',

  // ── Human handoff / assignee banner ────────────────────────────
  assigneeSuffix: ' from the team is here to help',
  liveBadge: 'live',
  passedToTeam: "You've been passed to our team — someone will be with you shortly.",
  humanJoined: '{name} from our team joined the chat.',
  chatClosedByTeam: 'This chat has been closed by our team. Thanks for reaching out!',

  // ── Queue (team at capacity / offline) ─────────────────────────
  queuePosition: 'You’re #{position} in line',
  queueWait: ' · ~{minutes} min',
  queueDefaultMessage: 'Our assistant can keep helping while you wait.',
  hideGame: 'Hide game',
  playWhileWaiting: '🎮 Play while you wait',
  followupPlaceholder: 'Email me a follow-up',
  send: 'Send',
  followupDone: '✓ We’ll follow up by email.',

  // ── Queue game (2048) ──────────────────────────────────────────
  gameReset: 'Reset',
  gameOver: 'Game over',
  gamePlayAgain: 'play again',
  gameHint: 'Arrow keys or swipe',

  // ── Recovery / offline banners ─────────────────────────────────
  recoveryEmailed: 'We sent you a link to resume your previous chat. Check your email to pick up where you left off.',
  gotIt: 'Got it',
  dismiss: 'Dismiss',
  offlineBanner: 'You’re offline. Your messages will send once you’re back online.',
  tryAgain: 'Try again',

  // ── Launcher chooser ───────────────────────────────────────────
  chooserTitle: 'What do you need help with?',
  chooserSubtitle: 'Pick an option and we’ll get you to the right place.',

  // ── Identity gate ──────────────────────────────────────────────
  identityTitle: 'Let’s get started',
  identitySubtitle: 'Leave your details and we’ll reply right here.',
  namePlaceholder: 'Your name (optional)',
  emailPlaceholder: 'Email *',
  starting: 'Starting…',
  startChat: 'Start chat',
  startChatFailed: 'Failed to start chat',

  // ── Messages ───────────────────────────────────────────────────
  dropToAttach: 'Drop to attach',
  attachmentAlt: 'attachment',
  viewProduct: 'View product',

  // ── Closure ────────────────────────────────────────────────────
  ticketCreatedPrefix: 'We’ve created ticket',
  ticketFollowupPrefix: 'We’ll follow up via email at',
  chatEnded: 'This chat has ended',
  chatEndedSubtitle: 'Thanks for reaching out. Need more help?',
  rateChat: 'Rate this chat',
  startNewChat: 'Start new chat',

  // ── Composer ───────────────────────────────────────────────────
  uploading: 'Uploading…',
  attachFile: 'Attach a file',
  voiceTyping: 'Voice typing',
  stopDictation: 'Stop dictation',
  emoji: 'Emoji',
  listening: 'Listening…',
  typeMessage: 'Type a message…',
  sendMessage: 'Send message',
  poweredByDefault: 'Powered by Growthable',
  dictationUnsupported: 'Voice typing isn’t supported in this browser. Try Chrome or Edge.',
  sendFailed: 'Failed to send — check your connection',
  newChatFailed: 'Could not start a new chat — check your connection',
  uploadFailed: 'Upload failed',
  fileTooLarge: 'That file is too large. Please try a smaller one.',
  unsupportedFileType: 'That file type isn’t supported. Try an image, PDF, text, CSV, Word or Excel file.',
  chatClosedError: 'This chat has been closed.',
  conversationNotFound: 'We couldn’t find this conversation.',

  // ── Voice modal ────────────────────────────────────────────────
  voiceReadyTitle: 'Ready to call',
  voiceConnectingTitle: 'Connecting…',
  voiceLiveTitle: 'On the call',
  voiceErrorTitle: 'Call error',
  voiceReadyBody: 'You’ll talk with our AI voice assistant. You can hang up any time.',
  voiceConnectingBody: 'Starting a secure connection…',
  voiceLiveBody: 'Speak naturally. The assistant is listening.',
  voiceErrorBody: 'Something went wrong. Please try again.',
  voiceStartFailed: 'Could not start the call',
  retry: 'Retry',
  startCall: 'Start call',
  backToChat: 'Back to chat',
  cancel: 'Cancel',
  hangUp: 'Hang up',

  // ── CSAT ───────────────────────────────────────────────────────
  csatTitle: 'How was this chat?',
  csatSubtitle: 'Your feedback helps us train the agent.',
  csatStarOne: '{n} star',
  csatStarMany: '{n} stars',
  csatPlaceholder: 'Anything we could do better? (optional)',
  csatThanks: 'Thanks — your feedback was sent.',
  csatSaveFailed: 'Could not save rating',
  close: 'Close',
  sending: 'Sending…',
  sendFeedback: 'Send feedback',

  // ── Transcript ─────────────────────────────────────────────────
  transcriptTitle: 'Email me a transcript',
  transcriptSubtitle: 'We’ll send a copy of this conversation so you have a record.',
  transcriptEmailPlaceholder: 'you@example.com',
  transcriptSentTo: 'Sent to {email}',
  transcriptSendFailed: 'Send failed',
  transcriptEmpty: 'Nothing to send yet — start a chat first.',
  validEmailRequired: 'Please enter a valid email.',

  // ── Stock defaults stored on ChatWidget (swapped only when unedited) ──
  defaultTitle: 'Chat with us',
  defaultSubtitle: 'We typically reply within a minute',
  defaultWelcome: 'Hi! How can we help?',

  // ── Server-sent visitor lines (lib/widget-entitlements noAgentFallback) ──
  agentFallbackHandoff: 'Thanks for reaching out — someone from our team will reply here shortly.',
  agentFallbackNoHandoff: 'Thanks for reaching out — I can’t take questions right now. Please try again a little later.',

  // ── Dashboard preview ──────────────────────────────────────────
  previewVisitorSample: 'Hi! What times are you available for a demo?',
} as const

export type WidgetStringKey = keyof typeof en

/** Latin-American Spanish (neutral "tú"). */
export const es: Record<WidgetStringKey, string> = {
  chatUnavailable: 'Chat no disponible',
  genericError: 'Algo salió mal.',

  liveHelpTitle: 'Recibe ayuda en vivo compartiendo tu pantalla',
  startVoiceCall: 'Iniciar llamada de voz',
  moreOptions: 'Más opciones',
  menuNewConversation: 'Iniciar nueva conversación',
  menuClearChat: 'Borrar chat (solo en este dispositivo)',
  menuEmailTranscript: 'Enviarme la conversación por correo',
  menuRateChat: 'Calificar este chat',

  assigneeSuffix: ' del equipo está aquí para ayudarte',
  liveBadge: 'en vivo',
  passedToTeam: 'Te transferimos con nuestro equipo; alguien te atenderá en breve.',
  humanJoined: '{name} de nuestro equipo se unió al chat.',
  chatClosedByTeam: 'Nuestro equipo cerró este chat. ¡Gracias por escribirnos!',

  queuePosition: 'Eres el #{position} en la fila',
  queueWait: ' · ~{minutes} min',
  queueDefaultMessage: 'Nuestro asistente puede seguir ayudándote mientras esperas.',
  hideGame: 'Ocultar juego',
  playWhileWaiting: '🎮 Juega mientras esperas',
  followupPlaceholder: 'Escríbeme por correo',
  send: 'Enviar',
  followupDone: '✓ Te escribiremos por correo.',

  gameReset: 'Reiniciar',
  gameOver: 'Fin del juego',
  gamePlayAgain: 'jugar de nuevo',
  gameHint: 'Usa las flechas o desliza',

  recoveryEmailed: 'Te enviamos un enlace para retomar tu chat anterior. Revisa tu correo para continuar donde lo dejaste.',
  gotIt: 'Entendido',
  dismiss: 'Cerrar aviso',
  offlineBanner: 'Estás sin conexión. Tus mensajes se enviarán cuando vuelvas a conectarte.',
  tryAgain: 'Reintentar',

  chooserTitle: '¿Con qué necesitas ayuda?',
  chooserSubtitle: 'Elige una opción y te llevaremos al lugar indicado.',

  identityTitle: 'Comencemos',
  identitySubtitle: 'Déjanos tus datos y te responderemos aquí mismo.',
  namePlaceholder: 'Tu nombre (opcional)',
  emailPlaceholder: 'Correo electrónico *',
  starting: 'Iniciando…',
  startChat: 'Iniciar chat',
  startChatFailed: 'No se pudo iniciar el chat',

  dropToAttach: 'Suelta el archivo para adjuntarlo',
  attachmentAlt: 'archivo adjunto',
  viewProduct: 'Ver producto',

  ticketCreatedPrefix: 'Creamos el ticket',
  ticketFollowupPrefix: 'Te daremos seguimiento por correo en',
  chatEnded: 'Este chat terminó',
  chatEndedSubtitle: 'Gracias por escribirnos. ¿Necesitas más ayuda?',
  rateChat: 'Calificar este chat',
  startNewChat: 'Iniciar nuevo chat',

  uploading: 'Subiendo…',
  attachFile: 'Adjuntar un archivo',
  voiceTyping: 'Dictado por voz',
  stopDictation: 'Detener dictado',
  emoji: 'Emojis',
  listening: 'Escuchando…',
  typeMessage: 'Escribe un mensaje…',
  sendMessage: 'Enviar mensaje',
  poweredByDefault: 'Con tecnología de Growthable',
  dictationUnsupported: 'El dictado por voz no es compatible con este navegador. Prueba con Chrome o Edge.',
  sendFailed: 'No se pudo enviar; revisa tu conexión',
  newChatFailed: 'No se pudo iniciar un nuevo chat; revisa tu conexión',
  uploadFailed: 'No se pudo subir el archivo',
  fileTooLarge: 'El archivo es demasiado grande. Intenta con uno más pequeño.',
  unsupportedFileType: 'Ese tipo de archivo no es compatible. Prueba con una imagen, PDF, texto, CSV, Word o Excel.',
  chatClosedError: 'Este chat está cerrado.',
  conversationNotFound: 'No encontramos esta conversación.',

  voiceReadyTitle: 'Listo para llamar',
  voiceConnectingTitle: 'Conectando…',
  voiceLiveTitle: 'En llamada',
  voiceErrorTitle: 'Error en la llamada',
  voiceReadyBody: 'Hablarás con nuestro asistente de voz con IA. Puedes colgar en cualquier momento.',
  voiceConnectingBody: 'Estableciendo una conexión segura…',
  voiceLiveBody: 'Habla con naturalidad. El asistente te está escuchando.',
  voiceErrorBody: 'Algo salió mal. Inténtalo de nuevo.',
  voiceStartFailed: 'No se pudo iniciar la llamada',
  retry: 'Reintentar',
  startCall: 'Iniciar llamada',
  backToChat: 'Volver al chat',
  cancel: 'Cancelar',
  hangUp: 'Colgar',

  csatTitle: '¿Qué tal estuvo este chat?',
  csatSubtitle: 'Tus comentarios nos ayudan a mejorar al asistente.',
  csatStarOne: '{n} estrella',
  csatStarMany: '{n} estrellas',
  csatPlaceholder: '¿Algo que podamos mejorar? (opcional)',
  csatThanks: 'Gracias, recibimos tus comentarios.',
  csatSaveFailed: 'No se pudo guardar tu calificación',
  close: 'Cerrar',
  sending: 'Enviando…',
  sendFeedback: 'Enviar comentarios',

  transcriptTitle: 'Enviarme la conversación por correo',
  transcriptSubtitle: 'Te enviaremos una copia de esta conversación para que la tengas a mano.',
  transcriptEmailPlaceholder: 'tu@ejemplo.com',
  transcriptSentTo: 'Enviado a {email}',
  transcriptSendFailed: 'No se pudo enviar',
  transcriptEmpty: 'Aún no hay nada que enviar; primero inicia un chat.',
  validEmailRequired: 'Ingresa un correo electrónico válido.',

  defaultTitle: 'Chatea con nosotros',
  defaultSubtitle: 'Normalmente respondemos en menos de un minuto',
  defaultWelcome: '¡Hola! ¿En qué podemos ayudarte?',

  agentFallbackHandoff: 'Gracias por escribirnos. Alguien de nuestro equipo te responderá aquí en breve.',
  agentFallbackNoHandoff: 'Gracias por escribirnos. En este momento no puedo responder preguntas; inténtalo de nuevo un poco más tarde.',

  previewVisitorSample: '¡Hola! ¿Qué horarios tienen disponibles para una demostración?',
}

export const WIDGET_STRINGS: Record<WidgetLang, Record<WidgetStringKey, string>> = { en, es }

export function isWidgetLang(v: unknown): v is WidgetLang {
  return typeof v === 'string' && (WIDGET_LANGS as readonly string[]).includes(v)
}

/** Coerce a stored/posted value to a valid setting; unknown → 'auto'. */
export function normalizeLanguageSetting(v: unknown): WidgetLanguageSetting {
  return typeof v === 'string' && (WIDGET_LANGUAGE_SETTINGS as readonly string[]).includes(v)
    ? (v as WidgetLanguageSetting)
    : 'auto'
}

/**
 * Translate `key` into `lang`, filling `{var}` placeholders. Missing or
 * empty translations fall back to English, then to the key itself.
 */
export function t(
  lang: WidgetLang | string | null | undefined,
  key: WidgetStringKey,
  vars?: Record<string, string | number>,
): string {
  const table = isWidgetLang(lang) ? WIDGET_STRINGS[lang] : en
  let s = table[key] || en[key] || key
  if (vars) {
    for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  }
  return s
}

/** Pick the first supported language from the browser's preference list. */
export function langFromBrowser(languages: readonly string[] | null | undefined): WidgetLang {
  for (const raw of languages ?? []) {
    const base = String(raw || '').toLowerCase().split(/[-_]/)[0]
    if (isWidgetLang(base)) return base
  }
  return 'en'
}

/**
 * The widget's effective language: an explicit setting wins; 'auto' (or
 * anything unrecognised) follows the visitor's browser.
 */
export function resolveWidgetLang(
  setting: unknown,
  browserLanguages?: readonly string[] | null,
): WidgetLang {
  if (isWidgetLang(setting)) return setting
  return langFromBrowser(browserLanguages)
}

/** Browser language list, safe on the server (returns []). */
export function navigatorLanguages(): string[] {
  if (typeof navigator === 'undefined') return []
  const list = Array.isArray(navigator.languages) ? [...navigator.languages] : []
  if (navigator.language && !list.includes(navigator.language)) list.push(navigator.language)
  return list
}

/**
 * BCP-47 tag for SpeechRecognition. Keeps the visitor's own regional
 * variant when it matches (es-AR, en-GB…); otherwise Latin-American
 * Spanish (es-MX) or US English.
 */
export function speechLangFor(lang: WidgetLang, browserLanguages?: readonly string[] | null): string {
  const match = (browserLanguages ?? []).find(l => String(l).toLowerCase().split(/[-_]/)[0] === lang)
  if (match && /^[a-z]{2}[-_][a-z0-9]{2,3}$/i.test(match)) return match.replace('_', '-')
  return lang === 'es' ? 'es-MX' : 'en-US'
}

/** Text direction for the document. Both shipped languages are LTR. */
export function dirFor(_lang: WidgetLang): 'ltr' | 'rtl' {
  return 'ltr'
}

/**
 * Swap the stock English defaults stored on ChatWidget (title, subtitle,
 * welcome, "Powered by") for the visitor's language. Anything the admin
 * actually typed is returned untouched — their copy always wins.
 */
export function localizeDefaultCopy<T extends {
  title?: string | null
  subtitle?: string | null
  welcomeMessage?: string | null
  poweredBy?: string | null
}>(lang: WidgetLang, copy: T): T {
  if (lang === 'en') return copy
  const swap = (v: string | null | undefined, enKey: WidgetStringKey) =>
    typeof v === 'string' && v.trim() === en[enKey] ? t(lang, enKey) : v
  const out: Record<string, unknown> = { ...copy }
  // Only touch keys the caller actually passed, so the shape is preserved.
  if ('title' in copy) out.title = swap(copy.title, 'defaultTitle')
  if ('subtitle' in copy) out.subtitle = swap(copy.subtitle, 'defaultSubtitle')
  if ('welcomeMessage' in copy) out.welcomeMessage = swap(copy.welcomeMessage, 'defaultWelcome')
  if ('poweredBy' in copy) out.poweredBy = swap(copy.poweredBy, 'poweredByDefault')
  return out as T
}

// Exact English lines the server sends to visitors → their key.
const KNOWN_SERVER_TEXT: Record<string, WidgetStringKey> = {
  [en.agentFallbackHandoff]: 'agentFallbackHandoff',
  [en.agentFallbackNoHandoff]: 'agentFallbackNoHandoff',
  'This chat has been closed.': 'chatClosedError',
  'Conversation not found': 'conversationNotFound',
  'Nothing to send yet — start a chat first.': 'transcriptEmpty',
  'Valid email required': 'validEmailRequired',
  'Could not save rating': 'csatSaveFailed',
  'Something went wrong.': 'genericError',
}

/**
 * Localize a visitor-visible message that came from the server (SSE
 * system line or an API `error`). English passes through unchanged (or
 * the fallback when empty). For other languages a known line is
 * translated; an unknown one (raw server/diagnostic English) is replaced
 * by the localized `fallback` so the visitor never sees mixed languages.
 */
export function localizeServerText(
  lang: WidgetLang,
  text: string | null | undefined,
  fallback: WidgetStringKey,
): string {
  const raw = typeof text === 'string' ? text.trim() : ''
  if (lang === 'en') return raw || t('en', fallback)
  if (!raw) return t(lang, fallback)
  const known = KNOWN_SERVER_TEXT[raw]
  if (known) return t(lang, known)
  if (/^File too large/i.test(raw)) return t(lang, 'fileTooLarge')
  if (/^Unsupported file type/i.test(raw)) return t(lang, 'unsupportedFileType')
  return t(lang, fallback)
}
