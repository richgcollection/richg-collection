import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { SHEET_NAMES, SHEET_TYPE_BY_REASON, SITE_ID_COLUMN, dayKey, sheetProduct, str } from '@/lib/stock-tracker/mapping'

/**
 * Site → sheet. Three kinds of work for the Apps Script, each acknowledged
 * once done:
 *   - rows: stock entries made on the site (paid online orders, admin stock
 *     in/out) not in the sheet yet, appended with their SITE ID; the ack
 *     stamps `sheetExportedAt` so they aren't sent again;
 *   - updates: entries edited in the admin whose row (found by SITE ID) must
 *     be rewritten; the ack clears `sheetDirtyAt`, unless the entry was edited
 *     again after the list was made;
 *   - deletions: SITE IDs of entries deleted in the admin whose row must be
 *     removed; the ack drops the SheetRowDeletion record.
 */

export type OutboxRow = { id: string; sheet: string; values: Record<string, string | number | null> }
export type Outbox = { asOf: string; rows: OutboxRow[]; updates: OutboxRow[]; deletions: { id: string; sheet: string }[] }

const OUTBOX_WHERE: Prisma.StockMovementWhereInput = {
  sheetExportedAt: null,
  reason: { in: ['RESTOCK', 'MANUAL_SALE', 'ONLINE_SALE', 'INFLUENCER_SALE', 'INFLUENCER', 'REWARD', 'DAMAGE'] },
  OR: [{ orderId: { not: null } }, { createdById: { not: null } }],
}

function orderBuyer(order: { orderNumber: string; shippingAddress: unknown; customer: { firstName: string; lastName: string | null } | null }) {
  const address = order.shippingAddress as { fullName?: unknown } | null
  const name = order.customer ? `${order.customer.firstName} ${order.customer.lastName ?? ''}` : str(address?.fullName)
  return `${name.trim().toUpperCase() || 'ONLINE CUSTOMER'} (#${order.orderNumber})`
}

const ENTRY_SELECT = {
  id: true, direction: true, reason: true, quantity: true, unitCostKes: true, unitPriceKes: true,
  discountKes: true, supplier: true, counterparty: true, createdAt: true, createdById: true,
  product: { select: { name: true, basePriceKes: true } },
  variant: { select: { optionValues: { select: { optionValue: { select: { value: true, option: { select: { name: true } } } } } } } },
  order: { select: { orderNumber: true, shippingAddress: true, customer: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.StockMovementSelect

type OutboxEntry = Prisma.StockMovementGetPayload<{ select: typeof ENTRY_SELECT }>

/**
 * The sheet columns for an entry. `forUpdate` rewrites an existing row: its
 * SELLING COST (a snapshot of the list price when stocked) is left alone, and
 * a sale that came from the sheet keeps its list price there, since the
 * sheet records its discount on the PROFIT tab.
 */
function sheetRow(e: OutboxEntry, { forUpdate }: { forUpdate: boolean }): OutboxRow {
  const p = sheetProduct(e.product.name)
  const size = e.variant?.optionValues.find((o) => o.optionValue.option.name === 'Size')?.optionValue.value ?? ''
  const common = {
    DATE: dayKey(e.createdAt),
    ITEM: p?.item ?? '',
    CATEGORY: p?.category ?? e.product.name.toUpperCase(),
    SIZE: size,
    COLOR: p?.color ?? '',
    [SITE_ID_COLUMN]: e.id,
  }
  if (e.direction === 'IN')
    return {
      id: e.id,
      sheet: SHEET_NAMES.in,
      values: {
        ...common,
        'QUANTITY IN': e.quantity,
        'COST PER UNIT': e.unitCostKes,
        SUPPIER: e.supplier?.toUpperCase() ?? null,
        ...(forUpdate ? {} : { 'SELLING COST': e.product.basePriceKes }),
      },
    }
  // Site-made sales show what the buyer actually paid per unit, after any discount.
  const siteMade = e.order != null || e.createdById != null
  const discount = siteMade ? (e.discountKes ?? 0) : 0
  const price = e.unitPriceKes == null ? 0 : Math.round((e.unitPriceKes * e.quantity - discount) / e.quantity)
  return {
    id: e.id,
    sheet: SHEET_NAMES.out,
    values: {
      ...common,
      'QUANTITY OUT': e.quantity,
      TYPE: SHEET_TYPE_BY_REASON[e.reason] ?? e.reason,
      'CUSTOMER/ INFLUENCER': e.order ? orderBuyer(e.order) : (e.counterparty?.toUpperCase() ?? ''),
      'PRICE PER UNIT': price,
    },
  }
}

export async function listOutbox(): Promise<Outbox> {
  const asOf = new Date()
  const [fresh, edited, deletions] = await Promise.all([
    prisma.stockMovement.findMany({ where: OUTBOX_WHERE, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 200, select: ENTRY_SELECT }),
    // Not-yet-exported entries go out as new rows with their current values.
    prisma.stockMovement.findMany({
      where: { sheetDirtyAt: { not: null }, sheetExportedAt: { not: null } },
      orderBy: { sheetDirtyAt: 'asc' },
      take: 200,
      select: ENTRY_SELECT,
    }),
    prisma.sheetRowDeletion.findMany({ orderBy: { createdAt: 'asc' }, take: 200, select: { id: true, sheet: true } }),
  ])
  return {
    asOf: asOf.toISOString(),
    rows: fresh.map((e) => sheetRow(e, { forUpdate: false })),
    updates: edited.map((e) => sheetRow(e, { forUpdate: true })),
    deletions,
  }
}

/**
 * Records what the Apps Script finished: `ids` appended, `updated` rewritten
 * (edits made after `asOf` stay pending), `deleted` removed.
 */
export async function ackOutbox({ ids, updated, deleted, asOf }: { ids: string[]; updated: string[]; deleted: string[]; asOf: Date | null }) {
  const [appended, rewritten, removed] = await Promise.all([
    ids.length
      ? prisma.stockMovement.updateMany({ where: { ...OUTBOX_WHERE, id: { in: ids } }, data: { sheetExportedAt: new Date() } })
      : { count: 0 },
    updated.length && asOf
      ? prisma.stockMovement.updateMany({ where: { id: { in: updated }, sheetDirtyAt: { lte: asOf } }, data: { sheetDirtyAt: null } })
      : { count: 0 },
    deleted.length ? prisma.sheetRowDeletion.deleteMany({ where: { id: { in: deleted } } }) : { count: 0 },
  ])
  return { appended: appended.count, updated: rewritten.count, deleted: removed.count }
}
