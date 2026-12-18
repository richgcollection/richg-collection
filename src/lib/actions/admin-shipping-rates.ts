'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/auth/dal'
import { prisma } from '@/lib/prisma'
import type { ActionResult } from '@/lib/actions/cart'

const shippingRateSchema = z.object({
  town: z.string().trim().min(2, 'Zone name is required.'),
  areas: z.string().trim().max(2000, 'Areas list is too long.').optional(),
  rateKes: z.coerce.number().int().min(0, 'Rate must be zero or more.'),
})

export async function upsertShippingRateAction(
  _prevState: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin()

  const parsed = shippingRateSchema.safeParse({
    town: formData.get('town'),
    areas: formData.get('areas') ?? undefined,
    rateKes: formData.get('rateKes'),
  })
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const { town, rateKes } = parsed.data
  // A blank areas box leaves an existing zone's areas as they are.
  const areas = parsed.data.areas || undefined
  await prisma.shippingRate.upsert({
    where: { town },
    update: { rateKes, ...(areas ? { areas } : {}) },
    create: { town, rateKes, areas: areas ?? null },
  })

  revalidatePath('/admin/shipping-rates')
  return { success: true }
}

/** Quick inline edit of an existing rate's amount (no town-name change). */
export async function updateShippingRateAmountAction(town: string, rateKes: number): Promise<ActionResult> {
  await requireAdmin()

  if (!Number.isInteger(rateKes) || rateKes < 0) {
    return { success: false, error: 'Rate must be zero or more.' }
  }

  await prisma.shippingRate.update({ where: { town }, data: { rateKes } })
  revalidatePath('/admin/shipping-rates')
  return { success: true }
}

/** Saves the areas a zone covers (shown at checkout, searched by the WhatsApp bot). */
export async function updateShippingAreasAction(town: string, areas: string): Promise<ActionResult> {
  await requireAdmin()

  const value = areas.trim()
  if (value.length > 2000) {
    return { success: false, error: 'Areas list is too long.' }
  }

  await prisma.shippingRate.update({ where: { town }, data: { areas: value || null } })
  revalidatePath('/admin/shipping-rates')
  return { success: true }
}

/** Bulk edit: sets the same rate on every selected town. */
export async function bulkUpdateShippingRatesAction(
  towns: string[],
  rateKes: number,
): Promise<ActionResult & { updated?: number }> {
  await requireAdmin()

  if (!Number.isInteger(rateKes) || rateKes < 0) {
    return { success: false, error: 'Rate must be zero or more.' }
  }
  const unique = [...new Set(towns.filter((t) => typeof t === 'string' && t.length > 0))]
  if (unique.length === 0) {
    return { success: false, error: 'Select at least one town.' }
  }

  const { count } = await prisma.shippingRate.updateMany({ where: { town: { in: unique } }, data: { rateKes } })
  revalidatePath('/admin/shipping-rates')
  return { success: true, updated: count }
}

export async function deleteShippingRateAction(town: string): Promise<ActionResult> {
  await requireAdmin()

  if (town === 'DEFAULT') {
    return { success: false, error: 'The DEFAULT rate cannot be deleted.' }
  }

  await prisma.shippingRate.delete({ where: { town } })
  revalidatePath('/admin/shipping-rates')
  return { success: true }
}
