import { describe, it, expect } from 'vitest'
import {
  en, es, WIDGET_STRINGS, WIDGET_LANGS, t, resolveWidgetLang, speechLangFor,
  localizeDefaultCopy, localizeServerText, normalizeLanguageSetting,
  type WidgetStringKey,
} from './i18n'

const placeholders = (s: string) => (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort()

describe('widget i18n string tables', () => {
  const enKeys = Object.keys(en).sort()

  for (const lang of WIDGET_LANGS) {
    const table = WIDGET_STRINGS[lang]

    it(`${lang} has every key en has, and no extras`, () => {
      expect(Object.keys(table).sort()).toEqual(enKeys)
    })

    it(`${lang} has no empty values`, () => {
      const empty = Object.entries(table).filter(([, v]) => typeof v !== 'string' || v.trim() === '')
      expect(empty).toEqual([])
    })

    it(`${lang} keeps the same {placeholders} as en`, () => {
      for (const key of enKeys as WidgetStringKey[]) {
        expect({ key, vars: placeholders(table[key]) }).toEqual({ key, vars: placeholders(en[key]) })
      }
    })
  }

  it('es is actually translated (not a copy of en) for visible UI strings', () => {
    const same = (Object.keys(en) as WidgetStringKey[])
      .filter(k => es[k] === en[k])
      // Language-neutral by nature.
      .filter(k => k !== 'queueWait')
    expect(same).toEqual([])
  })
})

describe('t()', () => {
  it('fills placeholders', () => {
    expect(t('es', 'humanJoined', { name: 'Ana' })).toBe('Ana de nuestro equipo se unió al chat.')
    expect(t('en', 'queuePosition', { position: 3 })).toBe('You’re #3 in line')
  })

  it('falls back to en for an unknown language', () => {
    expect(t('fr', 'startChat')).toBe(en.startChat)
    expect(t(null, 'startChat')).toBe(en.startChat)
  })
})

describe('language resolution', () => {
  it('explicit setting wins over the browser', () => {
    expect(resolveWidgetLang('es', ['en-US'])).toBe('es')
    expect(resolveWidgetLang('en', ['es-MX'])).toBe('en')
  })

  it("'auto' follows the browser, defaulting to en", () => {
    expect(resolveWidgetLang('auto', ['es-AR', 'en'])).toBe('es')
    expect(resolveWidgetLang('auto', ['fr-FR', 'es'])).toBe('es')
    expect(resolveWidgetLang('auto', ['fr-FR'])).toBe('en')
    expect(resolveWidgetLang(undefined, [])).toBe('en')
  })

  it('normalizes stored settings', () => {
    expect(normalizeLanguageSetting('es')).toBe('es')
    expect(normalizeLanguageSetting('klingon')).toBe('auto')
    expect(normalizeLanguageSetting(null)).toBe('auto')
  })

  it('picks a speech-recognition locale', () => {
    expect(speechLangFor('es', ['es-AR'])).toBe('es-AR')
    expect(speechLangFor('es', ['en-US'])).toBe('es-MX')
    expect(speechLangFor('es', ['es'])).toBe('es-MX')
    expect(speechLangFor('en', ['en-GB'])).toBe('en-GB')
    expect(speechLangFor('en', [])).toBe('en-US')
  })
})

describe('localizeDefaultCopy', () => {
  it('swaps only the untouched stock defaults', () => {
    const out = localizeDefaultCopy('es', {
      title: 'Chat with us',
      subtitle: 'Respondemos rápido',
      welcomeMessage: 'Hi! How can we help?',
      poweredBy: 'Powered by Growthable',
    })
    expect(out.title).toBe(es.defaultTitle)
    expect(out.subtitle).toBe('Respondemos rápido')
    expect(out.welcomeMessage).toBe(es.defaultWelcome)
    expect(out.poweredBy).toBe(es.poweredByDefault)
  })

  it('leaves admin copy alone and is a no-op in en', () => {
    const copy = { title: 'Acme Support', subtitle: null, welcomeMessage: 'Hello there', poweredBy: '' }
    expect(localizeDefaultCopy('es', copy)).toEqual(copy)
    expect(localizeDefaultCopy('en', { title: 'Chat with us' }).title).toBe('Chat with us')
  })
})

describe('localizeServerText', () => {
  it('translates known server lines and hides unknown English', () => {
    expect(localizeServerText('es', en.agentFallbackHandoff, 'genericError')).toBe(es.agentFallbackHandoff)
    expect(localizeServerText('es', 'File too large — max 10 MB. Yours was 12.0 MB.', 'uploadFailed')).toBe(es.fileTooLarge)
    expect(localizeServerText('es', 'Upload failed: ECONNRESET', 'uploadFailed')).toBe(es.uploadFailed)
  })

  it('passes English through unchanged', () => {
    expect(localizeServerText('en', 'Upload failed: ECONNRESET', 'uploadFailed')).toBe('Upload failed: ECONNRESET')
    expect(localizeServerText('en', '', 'uploadFailed')).toBe(en.uploadFailed)
  })
})
