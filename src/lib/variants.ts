/**
 * Shared rules for picking a product variant from its options, used by the
 * product page and the bundle builder.
 *
 * Products can carry options the customer can never satisfy: an option with no
 * values, or a Color option added after size-only variants already existed (the
 * admin never removes old variants, so those keep their stock while the new
 * Size × Color ones start at 0). Requiring a choice for such an option leaves the
 * picker stuck even though the size has stock.
 */

type OptionLike = { id: string; values: { id: string }[] }
type VariantLike = { stockQty: number; optionValueIds: string[] }

/**
 * The options a customer must choose: only those every variant uses, and only
 * the values some variant uses. An option left with a single value is implied
 * (e.g. Color "Navy Blue" on the Navy Blue T-Shirt), so it isn't asked for:
 * findVariant still matches, since every variant carries that value. A product
 * without variants needs no choice.
 */
export function usableOptions<O extends OptionLike>(options: O[], variants: VariantLike[]): O[] {
  if (variants.length === 0) return []
  const used = new Set(variants.flatMap((v) => v.optionValueIds))
  return options
    .map((option) => ({ ...option, values: option.values.filter((value) => used.has(value.id)) }))
    .filter((option) => {
      const ids = new Set(option.values.map((v) => v.id))
      return ids.size > 1 && variants.every((v) => v.optionValueIds.some((id) => ids.has(id)))
    })
}

/** The variant matching every chosen value, preferring one with stock. */
export function findVariant<V extends VariantLike>(variants: V[], chosenValueIds: string[]): V | undefined {
  const matches = variants.filter((v) => chosenValueIds.every((id) => v.optionValueIds.includes(id)))
  return matches.find((v) => v.stockQty > 0) ?? matches[0]
}
