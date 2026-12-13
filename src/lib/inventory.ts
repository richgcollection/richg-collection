import 'server-only'
import type { Prisma, StockDirection, StockMovementReason } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { sortVariantsBySize } from '@/lib/sizes'

export const DEFAULT_LOW_STOCK_THRESHOLD = 5

export function effectiveLowStockThreshold(product: { lowStockThreshold: number | null }): number {
  return product.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD
}

type TxClient = Prisma.TransactionClient

/** Money actually received for a sale line: price × quantity, less any discount given on the line. */
export function saleRevenueKes(m: { unitPriceKes: number | null; quantity: number; discountKes?: number | null }): number {
  return Math.max(0, (m.unitPriceKes ?? 0) * m.quantity - (m.discountKes ?? 0))
}

/**
 * Decrements stock for a paid order and records one ONLINE_SALE StockMovement
 * per line item, snapshotting the product's cost price so profit can be
 * computed later even if the cost price changes afterwards. Shared by the
 * Paystack webhook and the "mark paid manually" admin action so stock is
 * never decremented without a matching ledger entry. Does nothing if the
 * order already has OUT movements, so it never deducts twice.
 */
export async function applyOrderStockOut(tx: TxClient, orderId: string) {
  if ((await tx.stockMovement.count({ where: { orderId, direction: 'OUT' } })) > 0) return

  const items = await tx.orderItem.findMany({
    where: { orderId },
    include: { product: { select: { costPriceKes: true } } },
  })

  for (const item of items) {
    if (item.variantId) {
      await tx.productVariant.update({
        where: { id: item.variantId },
        data: { stockQty: { decrement: item.quantity } },
      })
    } else {
      await tx.product.update({
        where: { id: item.productId },
        data: { stockQty: { decrement: item.quantity } },
      })
    }

    await tx.stockMovement.create({
      data: {
        productId: item.productId,
        variantId: item.variantId,
        direction: 'OUT',
        reason: 'ONLINE_SALE',
        quantity: item.quantity,
        unitCostKes: item.product.costPriceKes,
        unitPriceKes: item.unitPriceKes,
        // Bundle deals price a line below unit price × quantity; record the difference.
        discountKes: item.unitPriceKes * item.quantity - item.lineTotalKes || null,
        orderId,
      },
    })
  }
}

/**
 * Reverses every StockMovement linked to an order: stockQty counters are put
 * back and the movements deleted, so analytics no longer count the sale. Used
 * when an order is cancelled/refunded/failed and when deleting with restore.
 */
export async function restoreOrderStock(tx: TxClient, orderId: string) {
  const movements = await tx.stockMovement.findMany({
    where: { orderId },
    select: { productId: true, variantId: true, direction: true, quantity: true },
  })
  for (const m of movements) {
    const delta = m.direction === 'OUT' ? { increment: m.quantity } : { decrement: m.quantity }
    if (m.variantId) {
      await tx.productVariant.update({ where: { id: m.variantId }, data: { stockQty: delta } })
    } else {
      await tx.product.update({ where: { id: m.productId }, data: { stockQty: delta } })
    }
  }
  await tx.stockMovement.deleteMany({ where: { orderId } })
}

export type StockActionResult ={ success: true } | { success: false; error: string }

class InsufficientStockError extends Error {}

export async function recordStockIn(input: {
  productId: string
  variantId?: string | null
  quantity: number
  unitCostKes?: number | null
  supplier?: string | null
  note?: string | null
  createdById?: string | null
}): Promise<StockActionResult> {
  if (input.quantity <= 0) {
    return { success: false, error: 'Quantity must be greater than zero.' }
  }

  await prisma.$transaction(async (tx) => {
    if (input.variantId) {
      await tx.productVariant.update({
        where: { id: input.variantId },
        data: { stockQty: { increment: input.quantity } },
      })
    } else {
      await tx.product.update({
        where: { id: input.productId },
        data: { stockQty: { increment: input.quantity } },
      })
    }

    await tx.stockMovement.create({
      data: {
        productId: input.productId,
        variantId: input.variantId ?? null,
        direction: 'IN',
        reason: 'RESTOCK',
        quantity: input.quantity,
        unitCostKes: input.unitCostKes ?? null,
        supplier: input.supplier ?? null,
        note: input.note ?? null,
        createdById: input.createdById ?? null,
      },
    })
  })

  return { success: true }
}

export const NON_SALE_OUT_REASONS = ['MANUAL_SALE', 'DAMAGE', 'REWARD', 'INFLUENCER', 'ADJUSTMENT'] as const
export type ManualStockOutReason = (typeof NON_SALE_OUT_REASONS)[number]

export type StockOutItem = {
  productId: string
  variantId?: string | null
  quantity: number
  unitPriceKes?: number | null
  /** Total discount on the line, in KES. */
  discountKes?: number | null
}

/**
 * Records one or more manual stock-out lines that share a reason, date and
 * counterparty. All lines are written in one transaction, so if any line is
 * short on stock nothing is recorded.
 */
export async function recordStockOut(input: {
  items: StockOutItem[]
  reason: ManualStockOutReason
  counterparty?: string | null
  note?: string | null
  createdById?: string | null
  /** When the stock actually left (defaults to now). Stored as the movement's `createdAt` so history and profit ranges use it. */
  occurredAt?: Date | null
}): Promise<StockActionResult> {
  if (input.items.length === 0) {
    return { success: false, error: 'Select at least one product.' }
  }
  if (input.items.some((item) => item.quantity <= 0)) {
    return { success: false, error: 'Quantity must be greater than zero.' }
  }
  if (input.items.some((item) => item.discountKes && item.unitPriceKes == null)) {
    return { success: false, error: 'Enter the price per unit for lines with a discount.' }
  }
  if (input.items.some((item) => (item.discountKes ?? 0) > (item.unitPriceKes ?? 0) * item.quantity)) {
    return { success: false, error: 'A discount cannot be more than the line total.' }
  }

  try {
    await prisma.$transaction(async (tx) => {
      for (const item of input.items) {
        const product = await tx.product.findUniqueOrThrow({
          where: { id: item.productId },
          select: { name: true, stockQty: true, costPriceKes: true },
        })
        const current = item.variantId
          ? await tx.productVariant.findUniqueOrThrow({
              where: { id: item.variantId },
              select: { stockQty: true },
            })
          : product

        if (current.stockQty < item.quantity) {
          throw new InsufficientStockError(product.name)
        }

        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stockQty: { decrement: item.quantity } },
          })
        } else {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQty: { decrement: item.quantity } },
          })
        }

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            variantId: item.variantId ?? null,
            direction: 'OUT',
            reason: input.reason,
            quantity: item.quantity,
            unitPriceKes: item.unitPriceKes ?? null,
            discountKes: item.discountKes || null,
            unitCostKes: product.costPriceKes,
            counterparty: input.counterparty ?? null,
            note: input.note ?? null,
            createdById: input.createdById ?? null,
            createdAt: input.occurredAt ?? undefined,
          },
        })
      }
    })
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return { success: false, error: `Not enough stock available for ${err.message}. Nothing was recorded.` }
    }
    throw err
  }

  return { success: true }
}

function variantLabel(optionValues: { optionValue: { value: string; option: { name: string } } }[]): string | null {
  if (optionValues.length === 0) return null
  return optionValues.map((ov) => `${ov.optionValue.option.name}: ${ov.optionValue.value}`).join(' / ')
}

export type StockSummaryRow = {
  productId: string
  productName: string
  variantId: string | null
  variantLabel: string | null
  stockQty: number
  threshold: number
  lowStock: boolean
}

export async function getStockSummary(): Promise<StockSummaryRow[]> {
  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      stockQty: true,
      lowStockThreshold: true,
      variants: {
        select: {
          id: true,
          stockQty: true,
          optionValues: {
            select: { optionValue: { select: { value: true, option: { select: { name: true } } } } },
          },
        },
      },
    },
    orderBy: { name: 'asc' },
  })

  const rows: StockSummaryRow[] = []
  for (const product of products) {
    const threshold = effectiveLowStockThreshold(product)
    if (product.variants.length > 0) {
      for (const variant of sortVariantsBySize(product.variants)) {
        rows.push({
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          variantLabel: variantLabel(variant.optionValues),
          stockQty: variant.stockQty,
          threshold,
          lowStock: variant.stockQty <= threshold,
        })
      }
    } else {
      rows.push({
        productId: product.id,
        productName: product.name,
        variantId: null,
        variantLabel: null,
        stockQty: product.stockQty,
        threshold,
        lowStock: product.stockQty <= threshold,
      })
    }
  }
  return rows
}

export type ProfitSummary = {
  revenueKes: number
  costKes: number
  profitKes: number
  marginPct: number
  byCategory: Array<{ categoryId: string; categoryName: string; revenueKes: number; profitKes: number }>
}

export async function getProfitSummary(range?: { from?: Date; to?: Date }): Promise<ProfitSummary> {
  const movements = await prisma.stockMovement.findMany({
    where: {
      direction: 'OUT',
      unitPriceKes: { not: null },
      unitCostKes: { not: null },
      createdAt: range ? { gte: range.from, lte: range.to } : undefined,
    },
    select: {
      quantity: true,
      unitPriceKes: true,
      discountKes: true,
      unitCostKes: true,
      product: { select: { categories: { select: { category: { select: { id: true, name: true } } } } } },
    },
  })

  let revenueKes = 0
  let costKes = 0
  const byCategoryMap = new Map<string, { categoryName: string; revenueKes: number; profitKes: number }>()

  for (const m of movements) {
    const revenue = saleRevenueKes(m)
    const cost = (m.unitCostKes ?? 0) * m.quantity
    revenueKes += revenue
    costKes += cost

    const categories = m.product.categories.map((pc) => pc.category)
    const targets = categories.length > 0 ? categories : [{ id: 'uncategorized', name: 'Uncategorized' }]
    for (const cat of targets) {
      const entry = byCategoryMap.get(cat.id) ?? { categoryName: cat.name, revenueKes: 0, profitKes: 0 }
      entry.revenueKes += revenue
      entry.profitKes += revenue - cost
      byCategoryMap.set(cat.id, entry)
    }
  }

  const profitKes = revenueKes - costKes
  const marginPct = revenueKes > 0 ? (profitKes / revenueKes) * 100 : 0

  return {
    revenueKes,
    costKes,
    profitKes,
    marginPct,
    byCategory: Array.from(byCategoryMap.entries())
      .map(([categoryId, v]) => ({ categoryId, ...v }))
      .sort((a, b) => b.profitKes - a.profitKes),
  }
}

/** Movements whose note starts with this are flagged for an admin to check (see MovementNoteEditor). */
export const NEEDS_REVIEW_PREFIX = 'Needs review:'

export type MovementFilter = {
  productId?: string
  reason?: StockMovementReason
  direction?: StockDirection
  needsReview?: boolean
}

export async function listStockMovements(filter: MovementFilter = {}, take = 100) {
  return prisma.stockMovement.findMany({
    where: {
      productId: filter.productId,
      reason: filter.reason,
      direction: filter.direction,
      note: filter.needsReview ? { startsWith: NEEDS_REVIEW_PREFIX } : undefined,
    },
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      product: { select: { name: true } },
      variant: {
        select: {
          optionValues: {
            select: { optionValue: { select: { value: true, option: { select: { name: true } } } } },
          },
        },
      },
      createdBy: { select: { name: true, email: true } },
    },
  })
}
