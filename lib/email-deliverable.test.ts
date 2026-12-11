import { describe, expect, it } from 'vitest'
import { deliverableRecipients, isUndeliverableEmail } from './email-deliverable'

describe('isUndeliverableEmail', () => {
  it('flags synthetic kiosk operator addresses', () => {
    expect(isUndeliverableEmail('kiosk_ab12cd34ef56@live-chat-widget-b72okg.kiosk.invalid')).toBe(true)
  })

  it('flags other reserved TLDs and malformed input', () => {
    expect(isUndeliverableEmail('a@foo.test')).toBe(true)
    expect(isUndeliverableEmail('a@example')).toBe(true)
    expect(isUndeliverableEmail('a@host.localhost')).toBe(true)
    expect(isUndeliverableEmail('no-at-sign')).toBe(true)
    expect(isUndeliverableEmail('@foo.com')).toBe(true)
    expect(isUndeliverableEmail('a@')).toBe(true)
    expect(isUndeliverableEmail('')).toBe(true)
    expect(isUndeliverableEmail(null)).toBe(true)
  })

  it('allows normal addresses', () => {
    expect(isUndeliverableEmail('jacque@growthable.io')).toBe(false)
    expect(isUndeliverableEmail('Someone@Example.co.uk')).toBe(false)
    expect(isUndeliverableEmail('person@invalid.com')).toBe(false)
  })
})

describe('deliverableRecipients', () => {
  it('drops undeliverable recipients from a list', () => {
    expect(
      deliverableRecipients(['jacque@growthable.io', 'kiosk_1@x.kiosk.invalid']),
    ).toEqual(['jacque@growthable.io'])
  })

  it('accepts a single string', () => {
    expect(deliverableRecipients('kiosk_1@x.kiosk.invalid')).toEqual([])
    expect(deliverableRecipients('a@b.com')).toEqual(['a@b.com'])
  })
})
