/**
 * Recipient filter for outbound email.
 *
 * Some User rows carry addresses that can never receive mail — most
 * notably the synthetic kiosk operator users minted by
 * `syntheticOperatorEmail()` in lib/kiosk-auth.ts
 * (`kiosk_<hex>@<slug>.kiosk.invalid`). Those users are real workspace
 * members, so notification fan-out was emailing them on every alert.
 * Each send hard-bounced, which dragged the sending domain's bounce rate
 * past 50% and puts the domain at risk with SES/Resend.
 *
 * Keep this module dependency-free so it can be unit-tested and used
 * from any sender.
 */

// RFC 2606 / RFC 6761 reserved TLDs that never resolve to a real mailbox.
const RESERVED_TLDS = ['invalid', 'test', 'example', 'localhost']

export function isUndeliverableEmail(email: string | null | undefined): boolean {
  if (!email) return true
  const trimmed = email.trim().toLowerCase()
  const at = trimmed.lastIndexOf('@')
  if (at <= 0 || at === trimmed.length - 1) return true
  const domain = trimmed.slice(at + 1).replace(/\.$/, '')
  const tld = domain.slice(domain.lastIndexOf('.') + 1)
  return RESERVED_TLDS.includes(tld)
}

/** Returns only the recipients that could actually receive mail. */
export function deliverableRecipients(to: string | string[]): string[] {
  const list = Array.isArray(to) ? to : [to]
  return list.filter((addr) => !isUndeliverableEmail(addr))
}
