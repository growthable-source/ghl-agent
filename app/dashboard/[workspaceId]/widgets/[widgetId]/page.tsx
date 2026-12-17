'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Toggle from '@/components/ui/Toggle'
import { Pill } from '@/components/ui/primitives'
import { buttonClass } from '@/lib/ui-classes'
import NewBadge from '@/components/NewBadge'
import { useWorkspacePublicOrigin } from '@/lib/domains/use-public-origin'
import { useWhitelabelAccess } from '@/lib/whitelabel/use-whitelabel-access'
import {
  WidgetAppearanceFields, Section, Field, LauncherBubblePreview, ChatPreview,
} from '@/components/widget/WidgetAppearance'

interface Widget {
  id: string
  name: string
  publicKey: string
  type: 'chat' | 'click_to_call'
  slug: string | null
  embedMode: 'floating' | 'inline'
  primaryColor: string
  backgroundColor?: string | null
  textColor?: string | null
  logoUrl: string | null
  title: string
  subtitle: string
  welcomeMessage: string
  position: string
  buttonLabel: string
  buttonShape: 'pill' | 'rounded' | 'square'
  buttonSize: 'sm' | 'md' | 'lg'
  buttonIcon: 'phone' | 'mic' | 'none'
  buttonTextColor: string
  hostedPageHeadline: string | null
  hostedPageSubtext: string | null
  requireEmail: boolean
  askForNameEmail: boolean
  voiceEnabled: boolean
  voiceAgentId: string | null
  defaultAgentId: string | null
  aiEnabled?: boolean
  humanEnabled?: boolean
  allowedDomains: string[]
  isActive: boolean
  routingMode?: 'manual' | 'round_robin' | 'first_available'
  routingTargetUserIds?: string[]
  routingFallbackUserId?: string | null
  brandId?: string | null
  agencyUrl?: string | null
  poweredByText?: string | null
  autoIdentify?: boolean
  launcherAgents?: { kind: 'chat' | 'voice' | 'copilot'; agentId: string | null; label: string }[] | null
  launcherIcon?: 'chat' | 'question' | 'letter' | 'logo'
  launcherLetter?: string | null
  language?: 'auto' | 'en' | 'es'
}

interface MemberOption {
  id: string
  role?: string
  user: { id: string; name: string | null; email: string | null; image: string | null }
}

interface BrandOption {
  id: string
  name: string
  slug: string
  logoUrl: string | null
  primaryColor: string | null
}

type CopyKey = 'embed' | 'hostedUrl' | 'emailSig' | 'inline' | 'crmInstall' | 'crmPerLocation'

export default function WidgetEditorPage() {
  const params = useParams()
  const router = useRouter()
  const workspaceId = params.workspaceId as string
  const origin = useWorkspacePublicOrigin(workspaceId)
  const { canEditBranding } = useWhitelabelAccess(workspaceId)
  const widgetId = params.widgetId as string

  const [widget, setWidget] = useState<Widget | null>(null)
  const [agents, setAgents] = useState<Array<{ id: string; name: string; agentType?: string }>>([])
  // Whether this widget has an active agency connection — gates the
  // auto-identify option (it only means something in the CRM dashboard).
  const [agencyConnected, setAgencyConnected] = useState(false)
  const [members, setMembers] = useState<MemberOption[]>([])
  const [brands, setBrands] = useState<BrandOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [copied, setCopied] = useState<CopyKey | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  const fetchWidget = useCallback(async () => {
    const [w, loc, a, m, b] = await Promise.all([
      fetch(`/api/workspaces/${workspaceId}/widgets/${widgetId}`).then(r => r.json()),
      fetch(`/api/workspaces/${workspaceId}/widgets/${widgetId}/locations`).then(r => r.json()).catch(() => null),
      fetch(`/api/workspaces/${workspaceId}/agents`).then(r => r.json()),
      fetch(`/api/workspaces/${workspaceId}/members`).then(r => r.json()),
      fetch(`/api/workspaces/${workspaceId}/brands`).then(r => r.json()),
    ])
    if (w.widget) setWidget(w.widget)
    setAgencyConnected(!!loc?.connected)
    setAgents(a.agents || [])
    setMembers(m.members || [])
    setBrands(b.brands || [])
    setLoading(false)
  }, [workspaceId, widgetId])

  useEffect(() => { fetchWidget() }, [fetchWidget])

  function update<K extends keyof Widget>(key: K, val: Widget[K]) {
    if (!widget) return
    setWidget({ ...widget, [key]: val })
    setDirty(true)
  }

  async function save() {
    if (!widget) return
    setSaving(true)
    setSaveError(null)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/widgets/${widgetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(widget),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSaveError(data.error || 'Failed to save')
        return
      }
      // PATCH may return a warning when click-to-call columns aren't migrated.
      // Show it as a soft warning so the operator knows what to run.
      if (data.warning) setSaveError(data.warning)
      if (data.widget) setWidget(data.widget)
      setDirty(false)
    } finally { setSaving(false) }
  }

  async function uploadLogo(file: File) {
    setUploadingLogo(true)
    setLogoError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const res = await fetch(`/api/workspaces/${workspaceId}/widgets/upload-logo`, {
        method: 'POST',
        body: form,
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setLogoError(data.error || 'Upload failed')
        return
      }
      update('logoUrl', data.logoUrl)
    } catch {
      setLogoError('Upload failed — check your connection and try again.')
    } finally {
      setUploadingLogo(false)
    }
  }

  async function deleteWidget() {
    if (!confirm('Delete this widget? All conversations will be removed.')) return
    await fetch(`/api/workspaces/${workspaceId}/widgets/${widgetId}`, { method: 'DELETE' })
    router.push(`/dashboard/${workspaceId}/widgets`)
  }

  function copy(key: CopyKey, value: string) {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(key)
      setTimeout(() => setCopied(null), 2000)
    })
  }

  if (loading) return <div className="p-8"><div className="h-8 w-48 bg-zinc-800 rounded animate-pulse" /></div>
  if (!widget) return <div className="p-8 text-zinc-500">Widget not found</div>

  const isCallType = widget.type === 'click_to_call'
  const isInline = widget.embedMode === 'inline'

  const scriptSnippet = `<script src="${origin}/widget.js" data-widget-id="${widget.id}" data-public-key="${widget.publicKey}" async></script>`
  const inlineSnippet = `<div id="xovera-call"></div>\n<script src="${origin}/widget.js" data-widget-id="${widget.id}" data-public-key="${widget.publicKey}" data-mount="#xovera-call" async></script>`
  // CRM-dashboard variant: widget + the hosted sidebar switch that lets
  // staff hide/show the widget per-browser while they work.
  const crmInstallSnippet = `${scriptSnippet}\n<script src="${origin}/leadconnector-widget-toggle.js" async></script>`
  // Agency-level variant: the {{location.id}} merge tag is resolved per
  // sub-account by the CRM when the snippet is added via agency custom
  // code, which is what lets the per-location widget toggle (Locations
  // page) target each site. On non-CRM sites the tag stays literal and
  // widget.js ignores it.
  const crmPerLocationSnippet = `<script src="${origin}/widget.js" data-widget-id="${widget.id}" data-public-key="${widget.publicKey}" data-location-id="{{location.id}}" async></script>`
  const hostedUrl = widget.slug ? `${origin}/c/${widget.slug}` : ''
  const emailSigSnippet = hostedUrl
    ? `<a href="${hostedUrl}" style="display:inline-block;padding:8px 14px;border-radius:999px;background:${widget.primaryColor};color:${widget.buttonTextColor};font:600 13px -apple-system,Segoe UI,sans-serif;text-decoration:none">📞 ${widget.buttonLabel}</a>`
    : ''

  return (
    <div className="flex-1 p-6 overflow-y-auto">
      <div className="max-w-5xl mx-auto">
        <Link href={`/dashboard/${workspaceId}/widgets`} className="text-[13px] text-text-tertiary hover:text-text-primary mb-3 inline-block">
          ← Widgets
        </Link>

        {/* TODO(redesign-followup): split into Appearance / Install / Routing / Behaviour / Analytics tabs with a side-by-side live preview (and a Desktop/Mobile switch) — the editor is currently one long page, and it has no analytics source for the "153 live · 162 visitors · 7d" header meta. */}
        <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="h-12 w-12 shrink-0 rounded-xl flex items-center justify-center text-on-brand"
              style={{ background: widget.primaryColor }}
              aria-hidden
            >
              {isCallType ? '📞' : '💬'}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  value={widget.name}
                  onChange={e => update('name', e.target.value)}
                  aria-label="Widget name"
                  className="text-[22px] leading-tight font-semibold tracking-tight text-text-primary bg-transparent border-0 p-0 outline-none focus:ring-0 min-w-[200px]"
                />
                <Pill tone={widget.isActive ? 'success' : 'neutral'}>{widget.isActive ? '● Live' : 'Paused'}</Pill>
                <Pill>{isCallType ? 'Click-to-call' : 'Chat'}</Pill>
              </div>
              <p className="text-[12px] text-text-tertiary font-mono mt-0.5 truncate">{widget.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-[12.5px] text-text-secondary">
              <Toggle checked={widget.isActive} onChange={v => update('isActive', v)} />
              {widget.isActive ? 'Live' : 'Paused'}
            </label>
            <button
              onClick={save}
              disabled={!dirty || saving}
              className={buttonClass(dirty ? 'primary' : 'secondary', 'md', 'disabled:opacity-60')}
            >
              {saving ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
            </button>
          </div>
        </div>

        {saveError && (
          <div className="p-3 mb-4 rounded-lg border border-red-500/30 bg-red-500/5 text-xs text-red-300">
            {saveError}
          </div>
        )}

        {/* Install / share section */}
        <div className="xv-card p-5 mb-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">📦 Install</p>
            {isCallType && (
              <div className="inline-flex rounded-lg border border-zinc-800 p-0.5">
                <button
                  onClick={() => update('embedMode', 'floating')}
                  className={`text-[11px] px-3 py-1 rounded ${!isInline ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                >Floating button</button>
                <button
                  onClick={() => update('embedMode', 'inline')}
                  className={`text-[11px] px-3 py-1 rounded ${isInline ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`}
                >Inline (in-page)</button>
              </div>
            )}
          </div>

          <SnippetRow
            label={isInline ? 'Inline embed' : 'Script tag'}
            help={isInline
              ? 'Place the div where you want the button to appear, and the script anywhere on the page.'
              : <>Paste into the <code className="text-orange-400">{'<head>'}</code> or before <code className="text-orange-400">{'</body>'}</code> of any site.</>}
            value={isInline ? inlineSnippet : scriptSnippet}
            copied={copied === (isInline ? 'inline' : 'embed')}
            onCopy={() => copy(isInline ? 'inline' : 'embed', isInline ? inlineSnippet : scriptSnippet)}
          />

          <div className="border-t border-zinc-800 pt-4">
            <SnippetRow
              label="🖥️ CRM dashboard install (with hide/show switch)"
              help="Loads the widget inside your CRM's dashboard and adds a small on/off switch to the sidebar menu, so your team can hide the widget while they work. Paste into your CRM's custom JavaScript / custom code settings — switch state is remembered per browser."
              value={crmInstallSnippet}
              copied={copied === 'crmInstall'}
              onCopy={() => copy('crmInstall', crmInstallSnippet)}
            />
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <SnippetRow
              label="📍 CRM agency install (per-location control)"
              help="Use this version when installing through your CRM's agency-level custom code — the location tag lets you turn the widget on or off per location from the Locations page. On sites outside your CRM the tag is ignored."
              value={crmPerLocationSnippet}
              copied={copied === 'crmPerLocation'}
              onCopy={() => copy('crmPerLocation', crmPerLocationSnippet)}
            />
            <div className="mt-3 flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  📍 Per-location control <NewBadge since="2026-07-02" className="ml-1" />
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Connect this widget to your CRM agency, then turn it on or off for each location.
                </p>
              </div>
              <Link
                href={`/dashboard/${workspaceId}/widgets/${widgetId}/locations`}
                className="shrink-0 text-xs font-semibold px-3 py-2 rounded-lg text-white hover:opacity-90"
                style={{ background: '#fa4d2e' }}
              >
                Manage locations →
              </Link>
            </div>
          </div>

          <div className="border-t border-zinc-800 pt-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-white">🌐 Hosted call page</p>
              <span className="text-[10px] text-zinc-500">Share as a link — no website needed</span>
            </div>
            <div className="flex items-stretch gap-2 mb-2">
              <div className="flex items-stretch flex-1 bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden">
                <span className="text-[11px] text-zinc-500 px-3 self-center font-mono">{origin}/c/</span>
                <input
                  type="text"
                  value={widget.slug || ''}
                  onChange={e => update('slug', e.target.value as any)}
                  placeholder="your-brand"
                  className="flex-1 bg-transparent text-[11px] text-zinc-300 font-mono py-2 pr-3 focus:outline-none"
                />
              </div>
              <button
                onClick={() => hostedUrl && copy('hostedUrl', hostedUrl)}
                disabled={!hostedUrl}
                className="text-xs font-semibold px-4 py-2 rounded-lg text-white hover:opacity-90 transition-colors disabled:opacity-30"
                style={{ background: copied === 'hostedUrl' ? '#22c55e' : '#fa4d2e' }}
              >
                {copied === 'hostedUrl' ? '✓ Copied' : 'Copy link'}
              </button>
            </div>
            {hostedUrl && (
              <a href={hostedUrl} target="_blank" rel="noopener" className="text-[11px] text-orange-400 hover:text-orange-300">
                Open hosted page ↗
              </a>
            )}
          </div>

          {hostedUrl && (
            <div className="border-t border-zinc-800 pt-4">
              <p className="text-xs font-semibold text-white mb-2">✉️ Email signature snippet</p>
              <p className="text-[11px] text-zinc-500 mb-2">Paste this HTML into your email signature editor (Gmail, Outlook, Superhuman).</p>
              <SnippetRow
                value={emailSigSnippet}
                copied={copied === 'emailSig'}
                onCopy={() => copy('emailSig', emailSigSnippet)}
                preview={
                  <a href={hostedUrl} target="_blank" rel="noopener"
                    style={{ display: 'inline-block', padding: '8px 14px', borderRadius: 999, background: widget.primaryColor, color: widget.buttonTextColor, fontWeight: 600, fontSize: 13, textDecoration: 'none' }}>
                    📞 {widget.buttonLabel}
                  </a>
                }
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          {/* Form */}
          <div className="space-y-4">
            <Section title="Routing">
              <Field
                label="Brand"
                helper="Whitelabel client this widget represents. Tagging it lets the inbox filter by brand and lets you export transcripts per brand. Leave blank if you don't run a multi-brand setup."
              >
                <div className="flex gap-2">
                  <select
                    value={widget.brandId || ''}
                    onChange={e => update('brandId', (e.target.value || null) as any)}
                    className="flex-1 bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white"
                  >
                    <option value="">— Untagged —</option>
                    {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                  <Link
                    href={`/dashboard/${workspaceId}/brands`}
                    className="px-3 py-2 rounded border border-zinc-700 text-zinc-300 hover:text-white hover:border-zinc-500 text-xs whitespace-nowrap"
                  >
                    Manage brands
                  </Link>
                </div>
              </Field>
              <Field
                label="Whitelabel / agency URL"
                helper="The client's site or dashboard. Shown to your team in the inbox as a one-click 'open client site' link next to each chat — handy when you support many whitelabel brands. Not shown to visitors."
              >
                <input
                  type="url"
                  value={widget.agencyUrl || ''}
                  onChange={e => update('agencyUrl', (e.target.value || null) as any)}
                  placeholder="https://client-brand.com"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white"
                />
              </Field>
              {/* Owner-only on a white-label workspace (the API ignores it
                  from anyone else), so it isn't shown to admins at all. */}
              {canEditBranding && (
              <Field
                label="Footer “Powered by” text"
                helper="Shown to visitors in the widget footer. Set your own on any paid plan; the free plan always shows “Powered by Growthable”. Leave blank for the default."
              >
                <input
                  type="text"
                  maxLength={60}
                  value={widget.poweredByText ?? ''}
                  onChange={e => update('poweredByText', (e.target.value || null) as any)}
                  placeholder="Powered by Growthable"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white"
                />
              </Field>
              )}
              {!isCallType && (
                // Explicit AI on/off. When off the widget is a pure
                // human inbox — visitor messages arrive for operators
                // but the AI never replies, even with a default agent
                // set. This is the reliable "human support only" switch
                // (the earlier "just leave the agent blank" trick was
                // ambiguous and could still trigger the AI).
                <Field label="AI replies" helper="Turn off to run this widget as human-only support — messages reach your inbox but the AI never replies.">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={widget.aiEnabled !== false}
                    onClick={() => update('aiEnabled', (widget.aiEnabled === false) as any)}
                    className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                    style={{ background: widget.aiEnabled !== false ? 'var(--accent-emerald, #10b981)' : '#3f3f46' }}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${widget.aiEnabled !== false ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                  <span className="ml-3 text-xs align-middle" style={{ color: 'var(--text-secondary)' }}>
                    {widget.aiEnabled !== false ? 'AI answers visitors' : 'Human-only — AI is off'}
                  </span>
                </Field>
              )}
              {!isCallType && (
                // Mirror of "AI replies" for AI-only clients. Off = the
                // AI never offers or promises a person, and escalations
                // (stop conditions, transfer tool) don't hand the chat to
                // an operator. The inbox still shows every conversation.
                <Field label="Human support" helper="Turn off to run this widget as AI-only — the AI never offers a person or promises a follow-up, and chats are never handed to your team.">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={widget.humanEnabled !== false}
                    onClick={() => update('humanEnabled', (widget.humanEnabled === false) as any)}
                    className="relative inline-flex h-6 w-11 items-center rounded-full transition-colors"
                    style={{ background: widget.humanEnabled !== false ? 'var(--accent-emerald, #10b981)' : '#3f3f46' }}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${widget.humanEnabled !== false ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                  <span className="ml-3 text-xs align-middle" style={{ color: 'var(--text-secondary)' }}>
                    {widget.humanEnabled !== false ? 'Team can take over chats' : 'AI-only — no human handoff'}
                  </span>
                </Field>
              )}
              <Field
                label={isCallType ? 'Voice agent' : 'Default agent'}
                helper={
                  isCallType
                    ? 'Which agent answers calls placed through this widget.'
                    : 'This agent handles every visitor message — no routing rules required. The widget works as a dedicated channel for whichever agent you pick, with no GHL connection needed.'
                }
              >
                <select value={widget.defaultAgentId || ''} onChange={e => update('defaultAgentId', e.target.value || null as any)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white">
                  <option value="">— select an agent —</option>
                  {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                {!widget.defaultAgentId && !isCallType && widget.aiEnabled !== false && (
                  // No default agent set. This is NOT the same as
                  // human-only: with no default, replies fall back to
                  // whichever of your other agents' routing rules match
                  // this widget — which may be none. Pick one for a
                  // dedicated AI, or use the "AI replies" toggle for a
                  // deliberate human-only widget.
                  <div
                    className="mt-2 rounded-lg border px-3 py-2 text-xs"
                    style={{ borderColor: 'var(--accent-amber)', background: 'var(--accent-amber-bg)', color: 'var(--accent-amber)' }}
                  >
                    <p className="font-semibold mb-0.5">No default agent</p>
                    <p style={{ color: 'var(--text-secondary)' }}>
                      Pick an agent so a specific AI handles this widget. Without one, replies depend on your other agents&apos; routing rules — which may not match. For a deliberate human-only widget, switch off &ldquo;AI replies&rdquo; above instead.{' '}
                      {agents.length === 0 && (
                        <>
                          You don&apos;t have any agents yet —{' '}
                          <Link href={`/dashboard/${workspaceId}/agents`} className="underline">create one first</Link>.
                        </>
                      )}
                    </p>
                  </div>
                )}
              </Field>
              <Field label="Allowed domains" helper="One per line. Use *.example.com for subdomains. Leave blank to allow all (the hosted page works regardless).">
                <textarea
                  value={widget.allowedDomains.join('\n')}
                  onChange={e => update('allowedDomains', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
                  rows={3}
                  placeholder="example.com&#10;*.myapp.com"
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-xs text-white font-mono"
                />
              </Field>

              {!isCallType && widget.humanEnabled !== false && (
                <>
                  <Field
                    label="Operator routing"
                    helper="What happens when a chat needs a human — either the AI hands off, or someone escalates from the inbox."
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {([
                        { id: 'manual', title: 'Manual', desc: 'Chats sit unassigned until someone claims them from the inbox.' },
                        { id: 'round_robin', title: 'Round-robin', desc: 'Cycle through available teammates so load is even.' },
                        { id: 'first_available', title: 'Lightest load', desc: 'Send to the available teammate with the fewest open chats.' },
                      ] as Array<{ id: 'manual' | 'round_robin' | 'first_available'; title: string; desc: string }>).map(opt => {
                        const active = (widget.routingMode || 'manual') === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => update('routingMode', opt.id)}
                            className={`text-left p-3 rounded-lg border transition-colors ${
                              active
                                ? 'border-orange-500 bg-orange-500/10 text-white'
                                : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-500'
                            }`}
                          >
                            <p className="text-xs font-semibold mb-1">{opt.title}</p>
                            <p className="text-[10px] text-zinc-500 leading-snug">{opt.desc}</p>
                          </button>
                        )
                      })}
                    </div>
                  </Field>

                  {(widget.routingMode === 'round_robin' || widget.routingMode === 'first_available') && (
                    <Field
                      label="Eligible teammates"
                      helper="Pick who can be auto-routed to. Leave all unchecked to include everyone who can work chat. Viewers are excluded — they can't reply, so the router never sends chats to them."
                    >
                      {(() => {
                        // Only roles that can actually reply are eligible.
                        // Viewers are read-only, so routing a chat to one
                        // would strand it. Owners/admins/members/agents stay.
                        const eligible = members.filter(m => m.role !== 'viewer')
                        return eligible.length === 0 ? (
                        <p className="text-xs text-zinc-500">No eligible teammates yet — invite a member or support agent from Members.</p>
                      ) : (
                        <div className="space-y-1.5 border border-zinc-800 rounded-lg p-2 max-h-48 overflow-y-auto bg-zinc-950">
                          {eligible.map(m => {
                            const targetIds = widget.routingTargetUserIds || []
                            const checked = targetIds.includes(m.user.id)
                            return (
                              <label key={m.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-zinc-900 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={e => {
                                    const next = e.target.checked
                                      ? [...targetIds, m.user.id]
                                      : targetIds.filter(id => id !== m.user.id)
                                    update('routingTargetUserIds', next)
                                  }}
                                  className="accent-orange-500"
                                />
                                {m.user.image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={m.user.image} alt="" className="w-5 h-5 rounded-full" />
                                ) : (
                                  <span className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center text-[9px] font-semibold text-white">
                                    {(m.user.name || m.user.email || '?').charAt(0).toUpperCase()}
                                  </span>
                                )}
                                <span className="text-xs text-zinc-200 flex-1 min-w-0 truncate">
                                  {m.user.name || m.user.email || 'Unnamed'}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      )
                      })()}
                    </Field>
                  )}

                  <Field
                    label="Fallback owner"
                    helper="When a customer explicitly asks for a human but routing finds nobody (manual mode, or everyone's away), the chat is force-assigned here so it's never left unassigned. Defaults to the workspace owner."
                  >
                    <select
                      value={widget.routingFallbackUserId || ''}
                      onChange={e => update('routingFallbackUserId', e.target.value || null)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none"
                    >
                      <option value="">Workspace owner (default)</option>
                      {members.filter(m => m.role !== 'viewer').map(m => (
                        <option key={m.id} value={m.user.id}>
                          {m.user.name || m.user.email || 'Unnamed'}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              )}
            </Section>

            <Section title="Appearance">
              <WidgetAppearanceFields
                widget={widget}
                update={update}
                uploadLogo={uploadLogo}
                uploadingLogo={uploadingLogo}
                logoError={logoError}
              />
            </Section>

            {isCallType && (
              <Section title="Button styling">
                <Field label="Button label">
                  <input type="text" value={widget.buttonLabel} onChange={e => update('buttonLabel', e.target.value)}
                    placeholder="Talk to us"
                    className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white" />
                </Field>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Shape">
                    <select value={widget.buttonShape} onChange={e => update('buttonShape', e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white">
                      <option value="pill">Pill</option>
                      <option value="rounded">Rounded</option>
                      <option value="square">Square</option>
                    </select>
                  </Field>
                  <Field label="Size">
                    <select value={widget.buttonSize} onChange={e => update('buttonSize', e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white">
                      <option value="sm">Small</option>
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                    </select>
                  </Field>
                  <Field label="Icon">
                    <select value={widget.buttonIcon} onChange={e => update('buttonIcon', e.target.value as any)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white">
                      <option value="phone">Phone</option>
                      <option value="mic">Mic</option>
                      <option value="none">None</option>
                    </select>
                  </Field>
                </div>
                <Field label="Text color">
                  <div className="flex gap-2">
                    <input type="color" value={widget.buttonTextColor} onChange={e => update('buttonTextColor', e.target.value)}
                      className="w-10 h-10 bg-transparent border border-zinc-700 rounded cursor-pointer" />
                    <input type="text" value={widget.buttonTextColor} onChange={e => update('buttonTextColor', e.target.value)}
                      className="flex-1 bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-xs text-white font-mono" />
                  </div>
                </Field>
              </Section>
            )}

            <Section title="Hosted page">
              <Field label="Headline (optional)" helper="Shown on the hosted call page above the button.">
                <input type="text" value={widget.hostedPageHeadline || ''} onChange={e => update('hostedPageHeadline', e.target.value || null as any)}
                  placeholder={isCallType ? 'Talk to our team in 30 seconds' : 'Chat with us'}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white" />
              </Field>
              <Field label="Subtext (optional)">
                <input type="text" value={widget.hostedPageSubtext || ''} onChange={e => update('hostedPageSubtext', e.target.value || null as any)}
                  placeholder="No phone tag. Pick up and we&#39;ll handle it."
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white" />
              </Field>
            </Section>

            {!isCallType && (
              <Section title="Visitor identity">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={widget.requireEmail} onChange={e => update('requireEmail', e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-orange-500" />
                  <div>
                    <p className="text-sm text-white">Require email before chat starts</p>
                    <p className="text-xs text-zinc-500">Blocks the chat until the visitor provides their email.</p>
                  </div>
                </label>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={widget.askForNameEmail} onChange={e => update('askForNameEmail', e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-orange-500" />
                  <div>
                    <p className="text-sm text-white">Ask for name + email when helpful</p>
                    <p className="text-xs text-zinc-500">Agent can ask during conversation if needed (e.g. before booking).</p>
                  </div>
                </label>
                {/* Only meaningful once an agency is connected: the
                    marketplace app's injected JS reads the logged-in CRM
                    user and pre-identifies the chat. */}
                {agencyConnected && (
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input type="checkbox" checked={widget.autoIdentify !== false} onChange={e => update('autoIdentify', e.target.checked)}
                      className="mt-0.5 w-4 h-4 accent-orange-500" />
                    <div>
                      <p className="text-sm text-white">Auto-identify CRM users <NewBadge since="2026-07-03" className="ml-1" /></p>
                      <p className="text-xs text-zinc-500">Inside the CRM dashboard, visitors are recognized from their login — no name/email form. Applies wherever the widget is installed via your marketplace app.</p>
                    </div>
                  </label>
                )}
              </Section>
            )}

            {!isCallType && (
              <Section title="Launcher options">
                <p className="text-xs text-zinc-500 -mt-1">
                  Offer up to two kinds of help when the chat opens — e.g. a support agent and an
                  onboarding agent, or a voice line. Visitors pick before the conversation starts.
                  Leave both empty for the classic single-agent launcher. Two is the max on purpose —
                  more would crowd the widget.
                </p>
                {[0, 1].map(slot => {
                  const entries = widget.launcherAgents ?? []
                  const entry = entries[slot] ?? null
                  const setEntry = (next: { kind: 'chat' | 'voice' | 'copilot'; agentId: string | null; label: string } | null) => {
                    const copy = [...entries]
                    if (next === null) copy.splice(slot, 1)
                    else copy[slot] = next
                    update('launcherAgents', copy.length ? copy.slice(0, 2) : null)
                  }
                  const selectValue = entry ? (entry.kind === 'copilot' ? 'copilot' : `${entry.kind}:${entry.agentId}`) : ''
                  return (
                    <div key={slot} className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectValue}
                        onChange={e => {
                          const v = e.target.value
                          if (!v) { setEntry(null); return }
                          if (v === 'copilot') {
                            setEntry({ kind: 'copilot', agentId: null, label: entry?.label || 'Live screen-share help' })
                            return
                          }
                          const [kind, agentId] = v.split(':') as ['chat' | 'voice', string]
                          const agent = agents.find(x => x.id === agentId)
                          setEntry({ kind, agentId, label: entry?.label || agent?.name || 'Chat with us' })
                        }}
                        className="bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white min-w-[220px]"
                      >
                        <option value="">— empty slot —</option>
                        {agents.map(x => (
                          <option key={x.id} value={`${x.agentType === 'VOICE' ? 'voice' : 'chat'}:${x.id}`}>
                            {x.agentType === 'VOICE' ? '🎤 ' : ''}{x.name}
                          </option>
                        ))}
                        <option value="copilot">Live screen-share help (Co-Pilot)</option>
                      </select>
                      <input
                        type="text"
                        value={entry?.label ?? ''}
                        disabled={!entry}
                        onChange={e => entry && setEntry({ ...entry, label: e.target.value })}
                        placeholder="Button label, e.g. Support"
                        maxLength={60}
                        className="flex-1 min-w-[180px] bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white disabled:opacity-40"
                      />
                    </div>
                  )
                })}
              </Section>
            )}

            {!isCallType && (
              <Section title="Voice">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={widget.voiceEnabled} onChange={e => update('voiceEnabled', e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-orange-500" />
                  <div>
                    <p className="text-sm text-white">Enable voice calls (WebRTC)</p>
                    <p className="text-xs text-zinc-500">Visitors can click a mic button to talk to the AI voice agent.</p>
                  </div>
                </label>
                {widget.voiceEnabled && (
                  <Field label="Voice agent (optional — defaults to text agent)">
                    <select value={widget.voiceAgentId || ''} onChange={e => update('voiceAgentId', e.target.value || null as any)}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-sm text-white">
                      <option value="">— same agent as text —</option>
                      {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </Field>
                )}
              </Section>
            )}

            <button onClick={deleteWidget} className="text-xs text-red-400 hover:text-red-300 transition-colors">
              Delete widget
            </button>
          </div>

          {/* Preview */}
          <div className="sticky top-8 self-start">
            <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold mb-2">Preview</p>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 overflow-hidden" style={{ height: 520 }}>
              {isCallType ? <CallButtonPreview widget={widget} /> : <ChatPreview widget={widget} />}
            </div>
            {!isCallType && (
              <div className={`mt-3 flex items-center gap-2.5 ${widget.position === 'bottom-left' ? 'flex-row-reverse justify-end' : 'justify-end'}`}>
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">Closed bubble</span>
                <LauncherBubblePreview widget={widget} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}



function SnippetRow({
  label, help, value, copied, onCopy, preview,
}: {
  label?: string
  help?: React.ReactNode
  value: string
  copied: boolean
  onCopy: () => void
  preview?: React.ReactNode
}) {
  return (
    <div>
      {label && <p className="text-xs font-semibold text-zinc-200 mb-1">{label}</p>}
      {help && <p className="text-xs text-zinc-500 mb-2">{help}</p>}
      <div className="flex items-stretch gap-2">
        <code className="flex-1 text-[11px] text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 font-mono overflow-x-auto whitespace-pre">
          {value}
        </code>
        <button onClick={onCopy}
          className="text-xs font-semibold px-4 py-2 rounded-lg text-white hover:opacity-90 transition-colors flex-shrink-0"
          style={{ background: copied ? '#22c55e' : '#fa4d2e' }}
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      {preview && (
        <div className="mt-3 p-4 rounded-lg bg-white flex items-center justify-center">
          {preview}
        </div>
      )}
    </div>
  )
}



function CallButtonPreview({ widget }: { widget: Widget }) {
  const radii: Record<string, string> = { pill: '999px', rounded: '12px', square: '4px' }
  const pads: Record<string, string> = { sm: '8px 14px', md: '12px 20px', lg: '16px 28px' }
  const fonts: Record<string, string> = { sm: '13px', md: '15px', lg: '17px' }
  const iconSize: Record<string, number> = { sm: 14, md: 16, lg: 20 }
  const isInline = widget.embedMode === 'inline'

  const button = (
    <button
      type="button"
      style={{
        background: widget.primaryColor,
        color: widget.buttonTextColor,
        borderRadius: radii[widget.buttonShape],
        padding: pads[widget.buttonSize],
        fontSize: fonts[widget.buttonSize],
        fontWeight: 600,
        border: 'none',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
      }}
    >
      {widget.buttonIcon === 'phone' && (
        <svg width={iconSize[widget.buttonSize]} height={iconSize[widget.buttonSize]} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
      )}
      {widget.buttonIcon === 'mic' && (
        <svg width={iconSize[widget.buttonSize]} height={iconSize[widget.buttonSize]} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
      )}
      {widget.buttonLabel}
    </button>
  )

  if (isInline) {
    return (
      <div className="h-full bg-white p-6 overflow-auto">
        <div className="max-w-md mx-auto">
          <div className="h-3 w-32 bg-zinc-200 rounded mb-2" />
          <div className="h-3 w-48 bg-zinc-200 rounded mb-6" />
          <div className="h-2 w-full bg-zinc-100 rounded mb-1.5" />
          <div className="h-2 w-5/6 bg-zinc-100 rounded mb-1.5" />
          <div className="h-2 w-4/6 bg-zinc-100 rounded mb-4" />
          <div className="my-4">{button}</div>
          <div className="h-2 w-full bg-zinc-100 rounded mb-1.5" />
          <div className="h-2 w-3/4 bg-zinc-100 rounded" />
        </div>
      </div>
    )
  }
  return (
    <div className="h-full bg-zinc-100 relative">
      <div className="p-6">
        <div className="h-3 w-24 bg-zinc-300 rounded mb-2" />
        <div className="h-3 w-40 bg-zinc-300 rounded" />
      </div>
      <div className={`absolute bottom-5 ${widget.position === 'bottom-left' ? 'left-5' : 'right-5'}`}>
        {button}
      </div>
    </div>
  )
}
