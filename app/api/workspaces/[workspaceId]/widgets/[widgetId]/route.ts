import { NextRequest, NextResponse } from 'next/server'
import { brandingLockedFor } from '@/lib/whitelabel/manager'
import { db } from '@/lib/db'
import { requireWorkspaceAccess } from '@/lib/require-workspace-access'
import { isMissingColumn } from '@/lib/migration-error'
import { invalidateWidgetAuthCache } from '@/lib/widget-auth'

type Params = { params: Promise<{ workspaceId: string; widgetId: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  const { workspaceId, widgetId } = await params
  const access = await requireWorkspaceAccess(workspaceId)
  if (access instanceof NextResponse) return access

  const widget = await db.chatWidget.findFirst({
    where: { id: widgetId, workspaceId },
    include: {
      _count: { select: { conversations: true, visitors: true } },
    },
  })
  if (!widget) return NextResponse.json({ error: 'Widget not found' }, { status: 404 })
  return NextResponse.json({ widget })
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const { workspaceId, widgetId } = await params
  const access = await requireWorkspaceAccess(workspaceId)
  if (access instanceof NextResponse) return access

  let body: any = {}
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  const allowed = [
    'name', 'type', 'slug', 'embedMode', 'folderId',
    'primaryColor', 'backgroundColor', 'textColor', 'logoUrl', 'title', 'subtitle', 'welcomeMessage',
    'position', 'buttonLabel', 'buttonShape', 'buttonSize', 'buttonIcon', 'buttonTextColor',
    'hostedPageHeadline', 'hostedPageSubtext',
    'requireEmail', 'askForNameEmail', 'voiceEnabled', 'voiceAgentId',
    'defaultAgentId', 'aiEnabled', 'humanEnabled', 'allowedDomains', 'isActive',
    'routingMode', 'routingTargetUserIds', 'routingFallbackUserId',
    'brandId', 'agencyUrl', 'poweredByText',
    'autoIdentify', 'launcherAgents',
    'launcherIcon', 'launcherLetter',
    'language',
  ]
  const data: Record<string, unknown> = {}
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key]
  }
  // Conversation colours: a blank value means "reset" — store null so
  // the widget falls back to the default dark theme / auto text.
  for (const k of ['backgroundColor', 'textColor']) {
    if (data[k] !== undefined && (data[k] === '' || data[k] === null)) data[k] = null
  }
  // Powered-by branding: cap length, keep '' (means "remove branding") and
  // null (means "use the default") distinct. Plan enforcement happens at
  // render time in the widget config route, so a free plan setting this is
  // simply ignored there.
  if (typeof data.poweredByText === 'string') {
    data.poweredByText = data.poweredByText.slice(0, 60)
  }
  // On a white-label workspace the "Powered by" line is owner-only
  // (lib/whitelabel/manage-policy.ts). Dropped silently rather than
  // refused: the builder sends every field on save, and an admin must be
  // able to save the rest without learning the setting exists.
  if (data.poweredByText !== undefined && (await brandingLockedFor(workspaceId))) {
    delete data.poweredByText
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'No valid fields' }, { status: 400 })
  }

  // launcherAgents: enforce shape server-side — array of ≤2 entries with
  // a known kind and a non-empty label; anything else is rejected.
  if (data.launcherAgents !== undefined && data.launcherAgents !== null) {
    const raw = data.launcherAgents
    const valid = Array.isArray(raw) && raw.length <= 2 && raw.every((e: any) =>
      e && typeof e === 'object'
      && (e.kind === 'chat' || e.kind === 'voice' || e.kind === 'copilot')
      && typeof e.label === 'string' && e.label.trim().length > 0
      && (e.kind === 'copilot' ? true : typeof e.agentId === 'string' && e.agentId))
    if (!valid) {
      return NextResponse.json({ error: 'launcherAgents must be up to 2 entries of {kind, agentId, label}' }, { status: 400 })
    }
    data.launcherAgents = (raw as any[]).map(e => ({
      kind: e.kind, agentId: e.kind === 'copilot' ? null : e.agentId, label: String(e.label).slice(0, 60),
    }))
  }

  // Widget UI language: known values only.
  if (data.language !== undefined
    && !['auto', 'en', 'es'].includes(data.language as string)) {
    return NextResponse.json({ error: 'language must be one of auto | en | es' }, { status: 400 })
  }

  // Launcher icon: known values only; the letter is normalized to a single
  // uppercase A–Z/0–9 character (empty/invalid -> null, which falls back to
  // the title initial at render time).
  if (data.launcherIcon !== undefined
    && !['chat', 'question', 'letter', 'logo'].includes(data.launcherIcon as string)) {
    return NextResponse.json({ error: 'launcherIcon must be one of chat | question | letter | logo' }, { status: 400 })
  }
  if (data.launcherLetter !== undefined && data.launcherLetter !== null) {
    const ch = String(data.launcherLetter).trim().toUpperCase().slice(0, 1)
    data.launcherLetter = /^[A-Z0-9]$/.test(ch) ? ch : null
  }

  // Slug normalization: lowercase, alphanumeric + dash, empty string -> null
  if (typeof data.slug === 'string') {
    const cleaned = data.slug.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
    data.slug = cleaned || null
  }

  // Columns that may not exist pre-migration. If the update touches any
  // of these and the DB is on the old schema, retry without them and
  // warn the operator. Click-to-call and routing/assignment landed in
  // separate migrations, so they're handled together as "newish columns
  // that we're tolerant about" — the legacy fields still save either way.
  const ctcKeys = ['type', 'slug', 'embedMode', 'buttonLabel', 'buttonShape', 'buttonSize', 'buttonIcon', 'buttonTextColor', 'hostedPageHeadline', 'hostedPageSubtext']
  const routingKeys = ['routingMode', 'routingTargetUserIds', 'routingFallbackUserId']
  const brandKeys = ['brandId']
  // agencyUrl ships in its own migration — tolerate it being absent so
  // the rest of the form still saves on a pre-migration DB.
  const whitelabelKeys = ['agencyUrl', 'poweredByText']
  // Auto-identify + launcher ship in their own migration.
  const launcherKeys = ['autoIdentify', 'launcherAgents']
  // Launcher icon customization ships in its own migration too.
  const launcherIconKeys = ['launcherIcon', 'launcherLetter']
  // Conversation colours ship in their own migration.
  const conversationColorKeys = ['backgroundColor', 'textColor']
  // Per-widget AI on/off ships in its own migration.
  const aiToggleKeys = ['aiEnabled', 'humanEnabled']
  // Widget UI language ships in its own migration.
  const languageKeys = ['language']
  const tolerantKeys = [...ctcKeys, ...routingKeys, ...brandKeys, ...whitelabelKeys, ...launcherKeys, ...launcherIconKeys, ...conversationColorKeys, ...aiToggleKeys, ...languageKeys]
  const touchesTolerant = tolerantKeys.some(k => data[k] !== undefined)

  try {
    const widget = await db.chatWidget.update({ where: { id: widgetId }, data })
    invalidateWidgetAuthCache(widgetId)
    return NextResponse.json({ widget })
  } catch (err: any) {
    if (err.code === 'P2002') {
      return NextResponse.json({ error: 'That slug is already taken' }, { status: 409 })
    }
    if (isMissingColumn(err) && touchesTolerant) {
      // Retry without the new columns so the legacy fields still save.
      const legacyData = { ...data }
      for (const k of tolerantKeys) delete legacyData[k]
      try {
        const widget = await db.chatWidget.update({ where: { id: widgetId }, data: legacyData })
        invalidateWidgetAuthCache(widgetId)
        const skipped = tolerantKeys.filter(k => data[k] !== undefined)
        return NextResponse.json({
          widget,
          warning: `Some fields skipped (${skipped.join(', ')}) — run pending widget migrations to enable them.`,
          code: 'WIDGET_MIGRATION_PENDING',
        })
      } catch (err2: any) {
        return NextResponse.json({ error: err2.message || 'Failed to update widget' }, { status: 500 })
      }
    }
    if (isMissingColumn(err)) {
      return NextResponse.json({
        error: 'Widget table is missing columns — check pending migrations.',
        code: 'MIGRATION_PENDING',
      }, { status: 503 })
    }
    return NextResponse.json({ error: err.message || 'Failed to update widget' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { workspaceId, widgetId } = await params
  const access = await requireWorkspaceAccess(workspaceId)
  if (access instanceof NextResponse) return access

  // Block delete when there's an active conversation behind it. The
  // dashboard surfaces the count so the operator can either take those
  // chats over and resolve them first, or pass `?force=1` to override
  // (which we still warn about — last-resort).
  const force = new URL(req.url).searchParams.get('force') === '1'
  const widget = await db.chatWidget.findFirst({
    where: { id: widgetId, workspaceId },
    include: {
      conversations: {
        where: { status: 'active' },
        select: { id: true },
      },
    },
  })
  if (!widget) return NextResponse.json({ error: 'Widget not found' }, { status: 404 })

  if (widget.conversations.length > 0 && !force) {
    return NextResponse.json({
      error: `This widget has ${widget.conversations.length} active conversation${widget.conversations.length === 1 ? '' : 's'}. End or take over the chat${widget.conversations.length === 1 ? '' : 's'} first, or pass force=1 to delete anyway.`,
      activeCount: widget.conversations.length,
      code: 'ACTIVE_CONVERSATIONS',
    }, { status: 409 })
  }

  await db.chatWidget.delete({ where: { id: widgetId } })
  invalidateWidgetAuthCache(widgetId)
  return NextResponse.json({ success: true, forced: force && widget.conversations.length > 0 })
}
