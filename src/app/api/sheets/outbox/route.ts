import { z } from 'zod'
import { isSheetSyncAuthorized } from '@/lib/stock-tracker/auth'
import { ackOutbox, listOutbox } from '@/lib/stock-tracker/outbox'

// Site → sheet. GET lists what the sheet has to catch up on: new site entries
// to append, admin edits to rewrite and admin deletions to remove. POST
// confirms which of them the sheet has done.
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!isSheetSyncAuthorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  return Response.json(await listOutbox())
}

const ids = z.array(z.string().min(1)).max(500).default([])
const ackSchema = z.object({
  ids,
  updated: ids,
  deleted: ids,
  asOf: z.iso.datetime().optional(),
})

export async function POST(request: Request) {
  if (!isSheetSyncAuthorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = ackSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: 'Expected { ids, updated?, deleted?, asOf? }' }, { status: 400 })
  const { asOf, ...rest } = parsed.data
  const result = await ackOutbox({ ...rest, asOf: asOf ? new Date(asOf) : null })
  return Response.json({ acknowledged: result.appended, ...result })
}
