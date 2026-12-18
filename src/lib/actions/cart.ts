'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getBundle, pieceTypeOf } from '@/lib/bundles'
import { getCurrentCartId, getOrCreateCartId } from '@/lib/cart'
import { prisma } from '@/lib/prisma'

const addToCartSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
})

export type ActionResult = { success: true } | { success: false; error: string }

export async function addToCartAction(input: {
  productId: string
  variantId?: string
  quantity?: number
}): Promise<ActionResult> {
  const parsed = addToCartSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: 'Invalid item.' }
  }
  const { productId, variantId, quantity } = parsed.data

  if (variantId) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } })
    if (!variant || variant.stockQty < quantity) {
      return { success: false, error: 'That option is out of stock.' }
    }
  }

  const cartId = await getOrCreateCartId()
  await addLine(cartId, productId, variantId, quantity)

  revalidatePath('/', 'layout') // also refreshes the cart count in the nav
  return { success: true }
}

async function addLine(cartId: string, productId: string, variantId: string | undefined, quantity: number) {
  // Not using Prisma's upsert here: Postgres treats NULL as distinct in unique
  // constraints, so ON CONFLICT never matches existing rows where variantId
  // is NULL (non-variant products), silently creating duplicate line items.
  const existing = await prisma.cartItem.findFirst({
    where: { cartId, productId, variantId: variantId ?? null },
  })

  if (existing) {
    await prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + quantity },
    })
  } else {
    await prisma.cartItem.create({ data: { cartId, productId, variantId, quantity } })
  }
}

const addBundleSchema = z.object({
  slug: z.string().min(1),
  picks: z
    .array(z.object({ slotKey: z.string().min(1), productId: z.string().min(1), variantId: z.string().optional() }))
    .min(1)
    .max(10),
})

/**
 * Adds every piece of a bundle in one go. The bundle price itself comes from
 * `applyBundles` when the cart is priced, so nothing bundle-specific is stored.
 */
export async function addBundleToCartAction(input: {
  slug: string
  picks: { slotKey: string; productId: string; variantId?: string }[]
}): Promise<ActionResult> {
  const parsed = addBundleSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: 'Invalid bundle.' }

  const bundle = getBundle(parsed.data.slug)
  if (!bundle) return { success: false, error: 'That bundle is no longer available.' }

  const picks = bundle.slots.map((slot) => parsed.data.picks.find((p) => p.slotKey === slot.key))
  if (picks.some((p) => !p)) return { success: false, error: 'Choose every piece of the bundle first.' }

  const products = await prisma.product.findMany({
    where: { id: { in: picks.map((p) => p!.productId) }, status: 'published' },
    select: {
      id: true,
      name: true,
      manageStock: true,
      stockQty: true,
      variants: { select: { id: true, stockQty: true } },
    },
  })

  // Units wanted per stock bucket, so a 3-pack of one size checks for 3 in stock.
  const wanted = new Map<string, { needed: number; available: number }>()

  for (const [i, slot] of bundle.slots.entries()) {
    const pick = picks[i]!
    const product = products.find((p) => p.id === pick.productId)
    if (!product || pieceTypeOf(product.name) !== slot.type) {
      return { success: false, error: `Choose a ${slot.label.toLowerCase()} for this bundle.` }
    }
    if (product.variants.length > 0) {
      const variant = product.variants.find((v) => v.id === pick.variantId)
      if (!variant) return { success: false, error: `Choose a size for the ${product.name}.` }
      const bucket = wanted.get(variant.id) ?? { needed: 0, available: variant.stockQty }
      wanted.set(variant.id, { ...bucket, needed: bucket.needed + 1 })
    } else if (pick.variantId) {
      return { success: false, error: 'Invalid item.' }
    } else if (product.manageStock) {
      const bucket = wanted.get(product.id) ?? { needed: 0, available: product.stockQty }
      wanted.set(product.id, { ...bucket, needed: bucket.needed + 1 })
    }
  }

  if ([...wanted.values()].some((b) => b.needed > b.available)) {
    return { success: false, error: 'One of your picks is out of stock in that size.' }
  }

  const cartId = await getOrCreateCartId()
  for (const pick of picks) {
    await addLine(cartId, pick!.productId, pick!.variantId, 1)
  }

  revalidatePath('/', 'layout') // also refreshes the cart count in the nav
  return { success: true }
}

export async function updateCartItemAction(itemId: string, quantity: number): Promise<ActionResult> {
  const cartId = await getCurrentCartId()
  if (!cartId) return { success: false, error: 'Cart not found.' }

  if (quantity < 1) {
    await prisma.cartItem.deleteMany({ where: { id: itemId, cartId } })
  } else {
    await prisma.cartItem.updateMany({ where: { id: itemId, cartId }, data: { quantity } })
  }

  revalidatePath('/', 'layout') // also refreshes the cart count in the nav
  return { success: true }
}

export async function removeCartItemAction(itemId: string): Promise<ActionResult> {
  const cartId = await getCurrentCartId()
  if (!cartId) return { success: false, error: 'Cart not found.' }

  await prisma.cartItem.deleteMany({ where: { id: itemId, cartId } })
  revalidatePath('/', 'layout') // also refreshes the cart count in the nav
  return { success: true }
}

export async function saveCartEmailAction(email: string): Promise<ActionResult> {
  const parsed = z.email().safeParse(email)
  if (!parsed.success) {
    return { success: false, error: 'Enter a valid email address.' }
  }

  const cartId = await getCurrentCartId()
  if (!cartId) return { success: false, error: 'Cart not found.' }

  await prisma.cart.update({ where: { id: cartId }, data: { email: parsed.data } })
  return { success: true }
}
