import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireWorkspaceAccess } from '@/lib/require-workspace-access'

type Params = { params: Promise<{ workspaceId: string }> }

/**
 * Read-only list of a workspace's knowledge domains, for the pickers in the
 * agent, voice and Copilot editors.
 *
 * Lives under /api/workspaces/ because white-label custom hosts only allow
 * that prefix: the old picker fetch to /api/admin/knowledge-domains was
 * 404'd by middleware on those hosts, so the picker showed "No knowledge
 * domains yet" and a filled knowledge base could not be linked (ERR-02).
 * Writes stay on /api/admin/knowledge-domains.
 */
export async function GET(_req: NextRequest, { params }: Params) {
  const { workspaceId } = await params
  const access = await requireWorkspaceAccess(workspaceId)
  if (access instanceof NextResponse) return access

  try {
    const domains = await (db as any).knowledgeDomain.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { taxonomies: true, sources: true, chunks: true } } },
    })
    return NextResponse.json({
      domains: domains.map((d: any) => ({
        id: d.id,
        name: d.name,
        description: d.description,
        defaultIntentTags: d.defaultIntentTags,
        createdAt: d.createdAt.toISOString(),
        taxonomyCount: d._count.taxonomies,
        sourceCount: d._count.sources,
        chunkCount: d._count.chunks,
      })),
    })
  } catch (err: any) {
    if (err?.code === 'P2021' || /relation .* does not exist/i.test(err?.message ?? '')) {
      return NextResponse.json({ domains: [], notMigrated: true })
    }
    throw err
  }
}
