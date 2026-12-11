/**
 * Shared Resend POST + error humanizer.
 *
 * Before this module every transactional sender (notifications.ts,
 * workspace-invite-email.ts, portal-email.ts, widget-recovery-email.ts,
 * digest-email.ts) hand-rolled its own fetch() to api.resend.com, its
 * own RESEND_API_KEY check, and threw a raw `Resend ${status}: ${body}`
 * on failure that meant nothing to the operator looking at server logs.
 *
 * This collapses that to one place. Callers pass { to, subject, html,
 * text } and get either a successful send or an Error with a
 * humanised message ("Your sender domain isn't verified in Resend.
 * Verify it at https://resend.com/domains, then try again.").
 *
 * humaniseResendError was lifted from lib/ticketing-send.ts — that
 * module remains the canonical source for ticketing's send path, but
 * the function is re-exported here so the rest of the platform can
 * benefit too.
 */

import { humaniseResendError } from '@/lib/ticketing-send'
import { sanitizeEmailSubject } from '@/lib/email-subject'
import { deliverableRecipients } from '@/lib/email-deliverable'

export { humaniseResendError }

export interface SendEmailParams {
  to: string | string[]
  subject: string
  html: string
  text: string
  from?: string
  /** Resend `reply_to` — replies land here instead of `from`. Used e.g. by
   *  the demo-purchase magic-link email so a stranger-email griefing case
   *  ("this purchase used my email but I never bought anything") reaches
   *  a human via a plain reply, not a dead notifications@ mailbox. */
  replyTo?: string | string[]
  /** Identifier the sender uses in log messages — appears in skipped/error logs. */
  context?: string
}

/**
 * Sends a single email through Resend. Returns the Resend message id on
 * success. Throws on configuration problems (no API key) only when the
 * caller explicitly opts in via `throwOnMissingKey: true` — by default
 * the function logs and returns null, matching the pre-existing
 * dev-friendly behaviour where dev environments without a Resend key
 * still get to exercise the rest of the flow.
 */
export async function sendEmail(
  params: SendEmailParams,
  opts: { throwOnMissingKey?: boolean } = {},
): Promise<string | null> {
  const apiKey = process.env.RESEND_API_KEY
  const from = params.from || process.env.NOTIFICATION_FROM_EMAIL || 'Xovera <notifications@xovera.io>'
  const ctx = params.context ? `[${params.context}] ` : ''

  // Drop recipients that can never receive mail (e.g. synthetic kiosk
  // users at *.kiosk.invalid). Sending to them only produces bounces that
  // hurt the sender domain's reputation.
  const recipients = deliverableRecipients(params.to)
  if (recipients.length === 0) {
    console.info(`${ctx}No deliverable recipients — email skipped:`, params.subject)
    return null
  }

  if (!apiKey) {
    if (opts.throwOnMissingKey) {
      throw new Error('RESEND_API_KEY is not set on this deployment.')
    }
    console.warn(`${ctx}RESEND_API_KEY not set — email skipped:`, params.subject)
    return null
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: sanitizeEmailSubject(params.subject),
      html: params.html,
      text: params.text,
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
    }),
  })

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(humaniseResendError(res.status, body, from))
  }

  const data = (await res.json().catch(() => ({}))) as { id?: string }
  return data?.id ?? null
}
