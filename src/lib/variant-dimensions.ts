import { prisma } from '@/lib/prisma'

/**
 * Explains why the given sizes/colors can't be added to a product, or returns
 * null when they can.
 *
 * Adding a Color to a product whose variants are size-only (or a Size to a
 * colour-only one) creates a second option the old variants don't use. The old
 * variants keep their stock and the new ones start empty, so the storefront
 * shows a size as in stock that can't be resolved to a buyable variant.
 */
export async function newDimensionConflict(
  productId: string,
  sizes: string[],
  colors: string[],
): Promise<string | null> {
  const variants = await prisma.productVariant.findMany({
    where: { productId },
    select: { optionValues: { select: { optionValue: { select: { option: { select: { name: true } } } } } } },
  })
  if (variants.length === 0) return null

  const lacks = (optionName: string) =>
    variants.some((v) => !v.optionValues.some((ov) => ov.optionValue.option.name === optionName))

  if (colors.length > 0 && lacks('Color')) {
    return 'Colors were not added: this product already has sizes without a color. Remove the existing sizes first, then add sizes and colors together.'
  }
  if (sizes.length > 0 && lacks('Size')) {
    return 'Sizes were not added: this product already has colors without a size. Remove the existing colors first, then add sizes and colors together.'
  }
  return null
}
