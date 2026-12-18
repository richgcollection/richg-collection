import { prisma } from '@/lib/prisma'
import { VISIBLE_PRODUCT } from '@/lib/hidden-products'
import { BUNDLES, colourOf, pieceTypeOf, type Bundle, type PieceType } from '@/lib/bundles'
import { compareSizes, isSizeOption } from '@/lib/sizes'
import { usableOptions } from '@/lib/variants'

/** One product a bundle slot can be filled with, shaped for the builder UI. */
export type BundlePiece = {
  id: string
  slug: string
  name: string
  colour: string
  priceKes: number
  imageUrl: string | null
  inStock: boolean
  options: { id: string; name: string; values: { id: string; value: string }[] }[]
  variants: { id: string; priceKes: number; stockQty: number; optionValueIds: string[] }[]
}

export type PiecesByType = Partial<Record<PieceType, BundlePiece[]>>

/** Published products for every piece type the given bundles use, in stock first. */
export async function getBundlePieces(bundles: Bundle[] = BUNDLES): Promise<PiecesByType> {
  const types = new Set(bundles.flatMap((b) => b.slots.map((s) => s.type)))

  const products = await prisma.product.findMany({
    where: { status: 'published' },
    orderBy: { createdAt: 'desc' },
    include: {
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
      options: { include: { values: true } },
      variants: { include: { optionValues: { select: { optionValueId: true } } } },
    },
  })

  const result: PiecesByType = {}
  for (const product of products) {
    const type = pieceTypeOf(product.name)
    if (!type || !types.has(type)) continue

    const basePriceKes = product.salePriceKes ?? product.basePriceKes
    const variants = product.variants.map((v) => ({
      id: v.id,
      priceKes: v.priceKes != null ? (v.salePriceKes ?? v.priceKes) : basePriceKes,
      stockQty: v.stockQty,
      optionValueIds: v.optionValues.map((ov) => ov.optionValueId),
    }))
    const inStock = !product.manageStock
      ? true
      : variants.length > 0
        ? variants.some((v) => v.stockQty > 0)
        : product.stockQty > 0

    ;(result[type] ??= []).push({
      id: product.id,
      slug: product.slug,
      name: product.name,
      colour: colourOf(product.name, type),
      priceKes: basePriceKes,
      imageUrl: product.images[0]?.url ?? null,
      inStock,
      options: usableOptions(
        product.options.map((option) => ({
          id: option.id,
          name: option.name,
          values: option.values
            .map((v) => ({ id: v.id, value: v.value }))
            .sort((a, b) => (isSizeOption(option.name) ? compareSizes(a.value, b.value) : 0)),
        })),
        variants,
      ),
      variants,
    })
  }

  for (const list of Object.values(result)) {
    list.sort((a, b) => Number(b.inStock) - Number(a.inStock))
  }
  return result
}

/**
 * Fallback photos for every bundle (product shots of its first slot's type),
 * keyed by bundle slug. Light query for listing pages that don't need variants.
 */
export async function getBundleFallbackImages(): Promise<Record<string, { src: string; alt: string }[]>> {
  const products = await prisma.product.findMany({
    where: { status: 'published', images: { some: {} } },
    orderBy: { createdAt: 'desc' },
    select: { name: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } },
  })
  return Object.fromEntries(
    BUNDLES.map((bundle) => [
      bundle.slug,
      products
        .filter((p) => pieceTypeOf(p.name) === bundle.slots[0].type)
        .slice(0, 3)
        .map((p) => ({ src: p.images[0].url, alt: p.name })),
    ]),
  )
}

/** Up to `count` product photos of a piece type, one per colour, for bundles without campaign photos. */
export function pieceImages(pieces: PiecesByType, type: PieceType, count: number): { src: string; alt: string }[] {
  return (pieces[type] ?? [])
    .filter((p) => p.imageUrl)
    .slice(0, count)
    .map((p) => ({ src: p.imageUrl!, alt: p.name }))
}

export type PieceSlide = { src: string; alt: string; href: string; label: string }

/**
 * Product photos of every piece each bundle can be built from, keyed by
 * bundle slug: all colours of the first slot's type, then the next type, and so on.
 */
export async function getBundlePieceSlides(): Promise<Record<string, PieceSlide[]>> {
  const products = await prisma.product.findMany({
    where: { AND: [{ status: 'published', images: { some: {} } }, VISIBLE_PRODUCT] },
    orderBy: { createdAt: 'desc' },
    select: { name: true, slug: true, images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } } },
  })
  const byType: PiecesSlidesByType = {}
  for (const p of products) {
    const type = pieceTypeOf(p.name)
    if (!type) continue
    ;(byType[type] ??= []).push({
      src: p.images[0].url,
      alt: p.name,
      href: `/product/${p.slug}`,
      label: p.name,
    })
  }
  return Object.fromEntries(
    BUNDLES.map((bundle) => {
      const types = [...new Set(bundle.slots.map((s) => s.type))]
      return [bundle.slug, types.flatMap((t) => byType[t] ?? [])]
    }),
  )
}

type PiecesSlidesByType = Partial<Record<PieceType, PieceSlide[]>>
